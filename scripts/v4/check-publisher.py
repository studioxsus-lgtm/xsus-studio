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

# Exercise copy-on-write and rollback on a clean, disposable scope.
from supabase_store_v4 import transact, refresh
with psycopg.connect() as db:
    db.execute('create role service_role')
    db.execute(Path('supabase/migrations/20261221182336_xsus_ai_v4_private_sqlite_stores.sql').read_text())
    # Local PostgreSQL has no cron extension. Exercise the exact function directly.
    db.execute(Path('supabase/migrations/20261221182723_xsus_ai_v4_reviewed_refresh.sql').read_text().split('create extension if not exists pg_cron;')[0])
    db.execute('delete from ai_conversations where id=%s',(PROJECT,))
    db.execute('insert into ai_conversations values(%s,%s)',(PROJECT,OWNER))

def reviewed(memory):
    docs=study.fixture(memory,'feature/orders','Storage','requires','supports',('sq','en'))
    plan=memory.plan_knowledge(docs,day=day)
    memory.apply_knowledge(docs,plan,study.decisions(plan),confirmed=True,day=day)

with psycopg.connect() as db:
    assert transact(db,OWNER,PROJECT,'test')['revision']==0
    try:
        transact(db,PROJECT,PROJECT,'test',reviewed)
    except PermissionError:
        pass
    else:
        raise AssertionError('Cross-owner write')
    assert transact(db,OWNER,PROJECT,'test',reviewed)['links']==2
    assert len(read(OWNER)[0][0]['edges'])==2 and not read(PROJECT)
    with db.transaction():
        projections=db.execute('select edges from xsus_ai_v4.projections order by effective_on').fetchall()
        assert len(projections[0][0])==2 and projections[-1][0]==[]
        db.execute("update xsus_ai_v4.stores set checked_on=checked_on-1")
        db.execute("update public.xsus_ai_reviewed_graph set published_at=published_at-interval '1 day'")
        db.execute("update xsus_ai_v4.projections set generation=generation+1")
        assert db.execute('select xsus_ai_v4.refresh_reviewed()').fetchone()==(0,)
        db.execute("update xsus_ai_v4.projections set generation=generation-1")
        assert db.execute('select xsus_ai_v4.refresh_reviewed()').fetchone()==(1,)
        assert db.execute('select xsus_ai_v4.refresh_reviewed()').fetchone()==(0,)
    assert len(read(OWNER)[0][0]['edges'])==2 and not read(PROJECT)
    print('Scheduled refresh, stale generation guard, expiry and idempotence passed')
    def cancel(memory):
        memory.clear(6,confirmed=True)
        raise RuntimeError('cancel')
    try:
        transact(db,OWNER,PROJECT,'test',cancel)
    except RuntimeError as err:
        assert str(err)=='cancel'
    assert transact(db,OWNER,PROJECT,'test')['links']==2
    with db.transaction():
        db.execute('update xsus_ai_v4.stores set checked_on=checked_on-1')
    assert refresh(db)==0
    assert transact(db,OWNER,PROJECT,'test',lambda m:m.clear(6,confirmed=True))['links']==0
    assert read(OWNER)[0][0]['edges']==[]
    db.execute('delete from ai_conversations where id=%s',(PROJECT,))
    assert db.execute('select count(*) from xsus_ai_v4.stores').fetchone()==(0,)
    assert db.execute('select count(*) from xsus_ai_v4.projections').fetchone()==(0,)
    print('Private SQLite persistence, isolation, refresh and deletion passed')
