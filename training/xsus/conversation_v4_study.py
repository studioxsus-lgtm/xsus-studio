"""Cross-runtime checks using integrated graph decisions in temporary scopes."""
from tempfile import TemporaryDirectory
from pathlib import Path
from itertools import permutations
import json
import subprocess
from association_study import DAY
from conversation_v4 import ConversationMemory
from discovery_study import NAMES,LANGS,sentence
from knowledge_integration_study import fixture,decisions


def run():
    cases=[]
    with TemporaryDirectory() as tmp:
        for i,(a,b) in enumerate(permutations(NAMES,2)):
            with ConversationMemory(Path(tmp)/'trial.sqlite','owner','p'+str(i),'editor') as m:
                docs=fixture(m,a,b,'requires','supports',LANGS)
                plan=m.plan_knowledge(docs,day=DAY)
                m.apply_knowledge(docs,plan,decisions(plan),confirmed=True,day=DAY)
                graph=m.answer_graph(day=DAY)
                assert len(graph['edges'])==2
                cases.append(dict(a=a,b=b,edges=graph['edges'],
                                  premises=[sentence(a,b,'supports',lang) for lang in LANGS]))
    program="""
import {readFileSync} from 'node:fs';
import {converse} from './src/server/v4/conversation.js';
import v from './src/server/v4/vocabulary.js';
import assert from 'node:assert/strict';
const cases=JSON.parse(readFileSync(0,'utf8'));
let checks=0;
for(const {a,b,edges,premises} of cases){
  for(let i=0;i<3;i++){
    const x=v.labels[a][i],y=v.labels[b][i];
    const q=[`Si lidhet ${x} me ${y}?`,`How is ${x} linked to ${y}?`,`Quel lien entre ${x} et ${y} ?`][i];
    const result=converse(q,[],edges);
    assert.equal(result.source,'reviewed-graph');
    assert.deepEqual(result.metadata.references,['r6/Den','r6/Dfr','r6/Dsq']);
    assert.equal(converse(premises[i]+' '+q).source,'user-statements');
    assert.equal(converse(q),null);
    checks++;
  }
}
console.log(JSON.stringify({directedPairs:cases.length,verifiedAnswers:checks,inlineAnswers:checks,isolatedRequests:checks}));
"""
    subprocess.run(['node','--input-type=module','-e',program],input=json.dumps(cases),text=True,check=True)


if __name__=='__main__':
    run()
