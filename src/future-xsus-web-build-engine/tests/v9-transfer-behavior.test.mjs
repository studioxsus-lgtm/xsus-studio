import test from 'node:test';import assert from 'node:assert/strict';
import {createTransferBehaviorPlan,privateTransferScript} from '../transfer-behavior.mjs';
import {programAnalysis} from '../program-source.mjs';
import {cases,generate} from './fixtures/v9-typed-transfer-fixtures.mjs';
for(const [lang,c] of Object.entries(cases))test('canonical transfer QA includes acceptance, range rejection and empty source '+lang,async()=>{
 const p=await generate(c.prompt,lang),files=p.result.project.files,records=programAnalysis(files).programs,a=records.find(r=>r.link.direction==='send'),b=records.find(r=>r.link.direction==='receive');
 const source=createTransferBehaviorPlan(files,a.path),target=createTransferBehaviorPlan(files,b.path),edge=source.edges[0];
 assert.equal(edge.path,b.path);assert.equal(target.edges.length,0);assert.equal(edge.inconclusive,false);
 assert.equal(edge.scenarios.filter(c=>c.received!==null).length,2);assert.equal(edge.scenarios.filter(c=>c.hash&&c.received===null).length,1);assert.equal(edge.scenarios.filter(c=>c.hash===null).length,2);
 assert.equal(edge.scenarios[0].received[c.dest[0]],12);
 for(const c of edge.scenarios.filter(c=>c.received!==null)){assert.equal(Object.keys(c.outputs).length,2);assert.equal(c.extra[Object.keys(c.extra)[0]],0)}
 assert(privateTransferScript(source,true).includes('xsus-program-transfer-v1'));assert(privateTransferScript(target,true).includes('xsus-transfer-qa-result'));
 // A corrupt saved source cannot manufacture QA evidence.
 assert.equal(createTransferBehaviorPlan({...files,'xs-program.js':''},a.path),null);
});
