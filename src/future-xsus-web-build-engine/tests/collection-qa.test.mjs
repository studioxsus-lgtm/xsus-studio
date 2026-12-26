import test from 'node:test';import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {runCollectionQA} from '../collection-qa.mjs';
import {cases as workflow} from './fixtures/v6-workflow-fixtures.mjs';import {cases as capacity} from './fixtures/v6-capacity-fixtures.mjs';
const transport={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
async function files(prompt,language='en'){return (await generateFromPrompt({name:'QA',language,prompt},transport)).result.project.files}
const run=files=>runCollectionQA({files,projectId:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',sourceRevision:1,createRuntime:createPersistentRuntime});
for(const [language,c] of Object.entries(workflow))test('automatic isolated saved workflow coverage '+language,async()=>{
 const r=await run(await files(c.prompt,language));assert.equal(r.status,'passed',JSON.stringify(r.tests.filter(t=>t.status==='failed'||t.status==='inconclusive')));assert.equal(r.collections,4);
 for(const code of ['workflow-stage','approve-and-transition','capacity-balance','workflow-oversell-denied','employee-ungranted-collection','employee-scope-and-revocation','public-data-isolation','persistent-reload'])assert(r.tests.some(t=>t.code===code&&t.status==='passed'),code);
 assert.equal(r.productionDataChanged,false);assert.equal(r.externalRequests,false);assert.equal(r.counts.failed,0)
});
test('automatic stock and reservation tests verify rejection, release and balance',async()=>{
 const r=await run(await files(capacity.en.prompt));assert.equal(r.status,'passed',JSON.stringify(r.tests.filter(t=>t.status==='failed'||t.status==='inconclusive')));
 for(const code of ['unknown-reference-denied','derived-field-denied','oversell-denied','cancel-releases-capacity','capacity-balance'])assert(r.tests.some(t=>t.code===code&&t.status==='passed'),code);
});
test('automatic public and client coverage is isolated; unreadable source and impossible rules do not pass',async()=>{
 const p='Create a website. No online payments.\nData collection: Requests\nFields: Name = text; Quantity = integer 1-10\nAccess: public requests\nRules: maximum 30\nData collection: Private tasks\nFields: Name = text\nAccess: private\nRules: maximum 30';
 const source=await files(p),r=await run(source);assert.equal(r.status,'passed',JSON.stringify(r.tests.filter(t=>t.status!=='passed')));for(const code of ['public-invalid-request','public-valid-request','client-isolation'])assert(r.tests.some(t=>t.code===code&&t.status==='passed'));
 const corrupted={...source,'index.html':source['index.html'].replace('data-xs-collection=','data-xs-collection-invalid=')};const bad=await run(corrupted);assert.equal(bad.status,'failed');assert.equal(bad.tests[0].reason,'schema_invalid');
 const impossible=await run(await files('Create a website. No online payments.\nData collection: Impossible\nFields: Quantity = integer 1-10\nAccess: private\nRules: maximum 30\nBusiness rules: Accept only if Quantity > 100'));assert.equal(impossible.status,'inconclusive');assert(impossible.tests.some(t=>t.code==='valid-create'&&t.status==='inconclusive'));
});
test('repair retest uses exact candidate in SQ, EN and FR and distinguishes pre-repair failure',async()=>{
 const {verifyCollectionRepair}=await import('../collection-repair-qa.mjs');
 for(const [language,c] of Object.entries(workflow)){
  const good=await files(c.prompt,language),bad={...good,'index.html':good['index.html'].replace(/data-xs-collection="[^"]*"/,'data-xs-collection="broken"')};
  const proof=await verifyCollectionRepair({original:bad,candidate:good,projectId:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',sourceRevision:2,language,createRuntime:createPersistentRuntime});
  assert.equal(proof.before.status,'failed');assert.equal(proof.after.status,'passed');assert.equal(proof.after.mode,'isolated-repair-candidate');assert.equal(proof.after.collections,4);
 }
});
