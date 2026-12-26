import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCollectionRequests,validCollectionSchema,schemaFingerprint,validCollectionRelations,validateCollectionValues} from '../collection-source.mjs';
import {cases} from './fixtures/v6-capacity-fixtures.mjs';
for(const [lang,c] of Object.entries(cases))test('compile explicit stock and slot allocation, '+lang,()=>{
 const result=parseCollectionRequests(c.prompt,lang);assert.equal(result.plans?.length,4,JSON.stringify(result.questions));const {schema}=result.plans.find(p=>p.schema.title===c.reservation);assert.equal(schema.version,5);assert.equal(schema.allocations.length,2);assert(validCollectionSchema(schema));assert(validCollectionRelations(result.plans.map(p=>({id:schemaFingerprint(p.schema),schema:p.schema}))));
 const order=result.plans.find(p=>p.schema.title===c.order).schema;
 assert.equal(validateCollectionValues(order,{[c.p]:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',[c.q]:4},{lookup:()=>12.5})[c.total],50);
});
test('reject ambiguous, unsafe, public, unavailable or negative capacity rules',()=>{
 const p=cases.en.prompt;
 for(const altered of [
 p.replace('Reserve Quantity from Product using Stock','Reserve Quantity from Product using Unknown'),
 p.replace('Reserve Quantity from Product using Stock','Reserve Price from Product using Stock'),
 p.replace('Quantity = integer 1-50','Quantity = integer 0-50'),
 p.replace('Stock = integer 0-100','Stock = decimal 0-100'),
 p.replace('Stock = integer 0-100','Stock = integer -10-100'),
 p.replace('Stock = integer 0-100','Stock? = integer 0-100'),
 p.replace('Product = Reference(Products|Code)','Product? = Reference(Products|Code)'),
 p.replace('Access: private','Access: public requests'),
 p.replace('Reserve Quantity from Product using Stock','Reserve Quantity from Product using Stock; Reserve Quantity from Product using Stock'),
 p.replace('Reserve People from Slot using Capacity','Reserve People from Slot using Capacity; Reserve People from Product using Stock')
 ])assert(parseCollectionRequests(altered,'en').questions,altered)
});
