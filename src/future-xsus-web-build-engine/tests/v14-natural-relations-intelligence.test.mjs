import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseGenerationDeclarations} from '../natural-program-intent.mjs';
import {parseCollectionRequests,collectionSourceState,schemaFingerprint} from '../collection-source.mjs';
import {runCollectionQA} from '../collection-qa.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {cases} from './fixtures/v14-natural-relations-fixtures.mjs';
import {cases as structured} from './fixtures/v6-workflow-fixtures.mjs';
import {transport} from './fixtures/v14-natural-collection-fixtures.mjs';
for(const [l,c] of Object.entries(cases))test('natural relations compile exact existing workflow schema and automatic QA '+l,async()=>{
 const r=parseGenerationDeclarations(c.prompt,l),expected=parseCollectionRequests(structured[l].prompt,l);
 assert(!r.questions,JSON.stringify(r.questions));assert(r.hasNatural);
 assert.deepEqual(r.collections.plans.map(p=>p.schema),expected.plans.map(p=>p.schema));
 const result=await generateFromPrompt({name:'QA V14.6 '+l,prompt:c.prompt,language:l},transport);
 assert.equal(result.status,'draft',JSON.stringify(result.questions));assert(!result.publicationAuthorized);
 const files=result.result.project.files,state=collectionSourceState(files);
 assert(state.ok);assert.equal(state.records.length,4);assert.deepEqual(new Set(state.records.map(p=>p.id)),new Set(expected.plans.map(p=>schemaFingerprint(p.schema))));
 const qa=await runCollectionQA({files,projectId:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',sourceRevision:1,createRuntime:createPersistentRuntime});
 assert.equal(qa.status,'passed',JSON.stringify(qa.tests.filter(t=>t.status==='failed'||t.status==='inconclusive')));
 for(const code of ['workflow-stage','approve-and-transition','capacity-balance','workflow-oversell-denied','employee-ungranted-collection','employee-scope-and-revocation','public-data-isolation','persistent-reload'])assert(qa.tests.some(t=>t.code===code&&t.status==='passed'),code);
 assert.equal(qa.productionDataChanged,false);assert.equal(qa.externalRequests,false);
});
const p=cases.en.prompt;
for(const [i,bad] of [
 p.replace('reference to Products by Code','reference to Missing by Code'),
 p.replace('reference to Products by Code','reference to Products by Price'),
 p.replace('reference to Products by Code','reference to Requests by Code'),
 p.replace('Derive Unit price from Price through Product','Derive Unit price from Missing through Product'),
 p.replace('Derive Unit price from Price through Product','Derive Unit price from Code through Product'),
 p.replace('a required reference to Products by Code','an optional reference to Products by Code'),
 p.replace('Reserve Quantity from Product using Stock','Reserve Quantity from Product using Price'),
 p.replace('Reserve Quantity from Product using Stock','Reserve Quantity from Product using Missing'),
 p.replace('Reserve Quantity from Product using Stock.','Reserve Quantity from Product using Stock. Reserve Quantity from Product using Stock.'),
 p.replace('Copy Quantity from Quantity.',''),
 p.replace('Copy Product from Product.','Copy Product from Code.'),
 p.replace('Copy Code from Code.','Copy Code from Missing.'),
 p.replace('Copy Code from Code.','Copy Request from Code.'),
 p.replace('After approval of Request, create this record.','After approval of Missing, create this record.'),
 p.replace('After approval of Request, create this record.',''),
 p.replace('After approval of Request, create this record.','After approval of Request, create this record. After approval of Product, create this record.'),
 p.replace('Create a private data collection called Orders','Create a public request data collection called Orders'),
 p.replace('Copy Amount from Total','Copy Amount from Code'),
 p.replace('Manage the collection on the Dispatches page.',''),
 p.replace('Record Quantity as a required integer from one to ten.','Record Quantity as a required integer from zero to ten.'),
 p.replace('Record Price as a required decimal','Record Price as an optional decimal'),
 p.replace('Copy Quantity from Quantity.','Copy Quantity from Quantity. Send a payment automatically.'),
].entries())test('natural graph rejects unsupported or unsafe clause '+i,async()=>{
 let calls=0;const r=await generateFromPrompt({name:'QA',prompt:bad,language:'en'},{interpret:async()=>{calls++;throw Error()},plan:async()=>{calls++;throw Error()}});assert.equal(r.status,'clarification_required',JSON.stringify(r.questions));assert.equal(calls,0);
});
test('natural composite uniqueness preserves field keys without guessing',()=>{
 const s='Create a website. No online payments. Create a private data collection called Clients. Record Code as required text. Record Email as required email. Make Code, Email unique together. Limit the collection to ten records. Manage the collection on the Home page.';
 const r=parseGenerationDeclarations(s,'en');assert(!r.questions);assert.deepEqual(r.collections.plans[0].schema.uniqueGroups,[['code','email']]);
});
test('duplicate unreferenced collection names cannot create ambiguous owner UI',()=>{
 const block='Create a private data collection called Clients. Record Code as required text. Limit the collection to ten records. Manage the collection on the Home page.';
 const r=parseGenerationDeclarations('Create a website. '+block+' '+block.replace('Code','Name'),'en');assert(r.questions);
});
test('optional natural reference accepted, but no authoritative lookup from optional link',()=>{
 const base='Create a website. Create a private data collection called Products. Record Code as required text. Make Code unique. Record Price as a required decimal number from one to ten. Limit the collection to ten records. Manage the collection on the Home page. Create a private data collection called Requests. Record Product as an optional reference to Products by Code. Record Code as required text. Limit the collection to ten records. Manage the collection on the Home page.';
 const good=parseGenerationDeclarations(base,'en');assert(!good.questions);assert.equal(good.collections.plans[1].schema.fields[0].required,false);
 assert(parseGenerationDeclarations(base.replace('Record Product as an optional reference to Products by Code.','Record Product as an optional reference to Products by Code. Derive Price from Price through Product.'),'en').questions);
});
