from datetime import datetime,timezone
from pathlib import Path
from tempfile import TemporaryDirectory
import json,subprocess
import psycopg
import os
if os.getenv('PGHOST')!='127.0.0.1' or os.getenv('PGDATABASE')!='xsus_disposable_check':
    raise RuntimeError('Only run via the disposable local PostgreSQL check')
import knowledge_integration_study as study
import source_trust_study as sources
from conversation_v4 import ConversationMemory
from sync_conversation_v4 import sync_all
from test_sync_conversation_v4 import OWNER,PROJECT
day=datetime.now(timezone.utc).date().isoformat()
study.DAY=day
sources.DAY=day
check=study.check
study.check=lambda m,r,j,ok:check(m,r,j,ok,day=day)
with psycopg.connect() as db:
    db.execute("""create role authenticated; create role anon;
    create schema auth;
    create function auth.uid() returns uuid language sql stable as $$
    select current_setting('request.jwt.claim.sub')::uuid $$;
    grant usage on schema auth to authenticated;
    create table public.ai_conversations(id uuid primary key,user_id uuid,unique(id,user_id));""")
    db.execute(Path('supabase/migrations/20261221135000_xsus_ai_reviewed_graph.sql').read_text())
    db.execute('insert into ai_conversations values(%s,%s)',(PROJECT,OWNER))
def read(user):
    with psycopg.connect() as db:
        db.execute("select set_config('request.jwt.claim.sub',%s,true)",(user,))
        db.execute('set local role authenticated')
        return db.execute('select row_to_json(g) from public.xsus_ai_reviewed_graph g').fetchall()
with TemporaryDirectory() as d:
    p=Path(d)/'db'
    with ConversationMemory(p,OWNER,PROJECT,'test') as m:
        docs=study.fixture(m,'feature/orders','Storage','requires','supports',('sq','en'))
        plan=m.plan_knowledge(docs,day=day)
        m.apply_knowledge(docs,plan,study.decisions(plan),confirmed=True,day=day)
        assert sync_all(p,psycopg.connect)['published']==1
        assert sync_all(p,psycopg.connect)['unchanged']==1
        assert read(PROJECT)==[]
        data=read(OWNER)[0][0]
        assert len(data['edges'])==2
        js="""
import {validateGraph} from './src/server/v4/scoped-graph.js';
import {converse} from './src/server/v4/conversation.js';
import {readFileSync} from 'node:fs';
const r=JSON.parse(readFileSync(0,'utf8'));
console.log(JSON.stringify(converse('Çfarë mbështesin porositë?',[],validateGraph([r],r.user_id,r.conversation_id))));
"""
        result=json.loads(subprocess.check_output(['node','--input-type=module','-e',js],input=json.dumps(data).encode()))
        assert result['source']=='reviewed-graph'
        print(result['answer'])
        m.clear(6,confirmed=True)
        assert sync_all(p,psycopg.connect)['published']==1
        assert read(OWNER)[0][0]['edges']==[]
        print('PostgreSQL publish, duplicate suppression, owner filtering, cited response and clearing passed')
