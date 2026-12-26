import test from 'node:test';import assert from 'node:assert/strict';
import {parseCollectionRequests,schemaFingerprint,validCollectionSchema,validCollectionRelations} from '../collection-source.mjs';
import {workflowSource,workflowPayload} from '../collection-workflow.mjs';
import {cases} from './fixtures/v6-workflow-fixtures.mjs';
for(const [lang,c] of Object.entries(cases))test('compile three-page approval workflow with mapped fields and capacity '+lang,()=>{
 const r=parseCollectionRequests(c.prompt,lang);assert.equal(r.plans?.length,4,JSON.stringify(r.questions));const find=title=>r.plans.find(p=>p.schema.title===title);
 const order=find(c.order),request=find(c.request),dispatch=find(c.dispatch);assert.equal(order.schema.version,6);assert.equal(dispatch.schema.version,6);assert.equal(order.schema.allocations.length,1);assert.deepEqual(dispatch.schema.allocations,[]);
 assert.equal(workflowSource(order.schema),schemaFingerprint(request.schema));assert.equal(workflowSource(dispatch.schema),schemaFingerprint(order.schema));assert(order.schema.unique.includes(c.via1));assert(validCollectionSchema(order.schema));assert(validCollectionRelations(r.plans.map(p=>({id:schemaFingerprint(p.schema),schema:p.schema}))));
 const source={id:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',status:'approved',values:{[c.code]:'QA',[c.p]:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',[c.q]:3}};
 assert.deepEqual({...workflowPayload(order.schema,request.schema,source)},{[c.via1]:source.id,...source.values});
 assert.throws(()=>workflowPayload(order.schema,request.schema,{...source,status:'pending'}));
});
test('reject incomplete, dangerous or type-incompatible mappings and public successors',()=>{
 const p=cases.en.prompt;
 for(const altered of [
 p.replace('; Copy Quantity from Quantity',''),
 p.replace('Copy Code from Code','Copy Code from Unknown'),
 p.replace('Copy Product from Product','Copy Product from Code'),
 p.replace('Copy Quantity from Quantity','Copy Quantity from Code'),
 p.replace('Copy Quantity from Quantity','Copy Quantity from Quantity; Copy Quantity from Quantity'),
 p.replace('After approval of Request','After approval of Unknown'),
 p.replace('Request = Reference(Requests|Code)','Request? = Reference(Requests|Code)'),
 p.replace('Copy Code from Code','Copy Request from Code'),
 p.replace('Access: private\nRules: unique Code; Reserve','Access: public requests\nRules: unique Code; Reserve'),
 p.replace('After approval of Request','Execute command'),
 p.replace('Copy Amount from Total','Copy Amount from Code'),
 p.replace('Request = Reference(Requests|Code)','Request = Reference(Orders|Code)')
 ])assert(parseCollectionRequests(altered,'en').questions,altered)
});
