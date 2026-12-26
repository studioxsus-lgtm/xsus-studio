import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseCollectionRequests,collectionSourceState,validateCollectionValues,validCollectionSchema} from '../collection-source.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {cases} from './fixtures/v6-dynamic-database-fixtures.mjs';
const transport={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
for(const [language,c] of Object.entries(cases))test('multilingual relational lookup and composite unique schema '+language,async()=>{
 const r=await generateFromPrompt({name:'QA V6 Database',prompt:c.prompt,language},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));const files=r.result.project.files,s=collectionSourceState(files);assert(s.ok);assert.equal(s.total,3);
 const order=s.records.find(r=>r.schema.title===c.order),product=s.records.find(r=>r.schema.title===c.product);assert.equal(order.schema.version,4);assert.deepEqual(order.schema.uniqueGroups,[[c.clientKey,c.productKey]]);assert.equal(order.schema.fields.find(f=>f.key===c.lookupKey).type,'lookup');assert.equal(order.schema.fields.find(f=>f.key===c.productKey).target,product.id);assert(inspectPublicationSource(files,order.path).ok);
 const values={[c.clientKey]:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',[c.productKey]:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',[c.quantityKey]:4,[c.budgetKey]:4*c.rate};
 const result=validateCollectionValues(order.schema,values,{lookup:(f,input)=>{assert.equal(f.via,c.productKey);assert.equal(input[c.productKey],values[c.productKey]);return c.rate}});
 assert.equal(result[c.lookupKey],c.rate);assert.equal(result[c.totalKey],4*c.rate);
 assert.throws(()=>validateCollectionValues(order.schema,{...values,[c.lookupKey]:1},{lookup:()=>c.rate}),/Invalid collection data/);
 assert.throws(()=>validateCollectionValues(order.schema,values),/Related record unavailable/);
 assert.throws(()=>validateCollectionValues(order.schema,{...values,[c.budgetKey]:4*c.rate-1},{lookup:()=>c.rate}),/Business rule rejected/);
});
test('reject invalid lookup relationships, public lookup, optional source/reference and bad combined uniqueness',()=>{
 const p=cases.sq.prompt;
 for(const bad of [
  p.replace('Merr nga Produkti sipas Çmimi','Merr nga Produkti sipas Kodi'),
  p.replace('Merr nga Produkti sipas Çmimi','Merr nga Mungon sipas Çmimi'),
  p.replace('Merr nga Produkti sipas Çmimi','Merr nga Produkti sipas Mungon'),
  p.replace('Produkti =','Produkti? ='),
  p.replace('Çmimi = dhjetor','Çmimi? = dhjetor'),
  p.replace('Aksesi: privat','Aksesi: kërkesa publike'),
  p.replace('unik së bashku Klienti, Produkti','unik së bashku Klienti, Klienti'),
  p.replace('unik së bashku Klienti, Produkti','unik së bashku Klienti, Çmimi njësi'),
  p.replace('unik së bashku Klienti, Produkti','unik së bashku Klienti, Produkti; unik së bashku Produkti, Klienti')
 ]) assert(parseCollectionRequests(bad,'sq').questions,bad);
});
test('version four supports a tuple constraint without a computed or lookup field, old schemas unchanged',()=>{
 const prompt='Create a website.\nData collection: Bookings\nFields: Room = text; Date = date\nAccess: public requests\nRules: unique together Room, Date; maximum 20';
 const {schema}=parseCollectionRequests(prompt,'en').plans[0];assert(validCollectionSchema(schema));assert.equal(schema.version,4);assert.deepEqual(validateCollectionValues(schema,{room:'A',date:'2031-02-03'}),{room:'A',date:'2031-02-03'});
 const old=parseCollectionRequests(prompt.replace('unique together Room, Date; ',''),'en').plans[0].schema;assert.equal(old.version,1);assert(!Object.hasOwn(old,'uniqueGroups'));
});
