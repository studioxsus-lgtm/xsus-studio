import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseCollectionRequests,collectionSourceState,validateCollectionValues,validCollectionSchema} from '../collection-source.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {businessCases} from './fixtures/v6-business-rules-fixtures.mjs';
const transport={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
for(const [language,c] of Object.entries(businessCases))test('multilingual server compiled derived fields and business decisions '+language,async()=>{
 const r=await generateFromPrompt({name:'QA V6',prompt:c.prompt,language},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));const files=r.result.project.files;
 const record=collectionSourceState(files).records[0];assert.equal(record.schema.version,3);assert.equal(record.path,c.path);assert(inspectPublicationSource(files,c.path).ok);
 assert.deepEqual(validateCollectionValues(record.schema,c.input),{...c.input,...c.computed});
 assert.throws(()=>validateCollectionValues(record.schema,c.bad),/Business rule rejected/);
 assert.deepEqual(validateCollectionValues(record.schema,c.updated),{...c.updated,...c.updatedComputed});
 assert.throws(()=>validateCollectionValues(record.schema,{...c.input,...c.computed}),/Invalid collection data/);
 assert.deepEqual(validateCollectionValues(record.schema,{...c.input,...c.computed},{stored:true}),{...c.input,...c.computed});
});
test('reject unknown or optional numeric dependencies, cycles, forged code and ambiguous business clauses before generation',()=>{
 const p=businessCases.sq.prompt;
 for(const bad of [p.replace('Sasia shumëzuar me Çmimi','fetch(Sasia)'),p.replace('Sasia shumëzuar me Çmimi','Totali plus Sasia'),p.replace('Sasia =','Sasia? ='),p.replace('Totali nuk kalon Buxheti','Totali <= FushaTjetër'),p.replace('Llogarit Totali si Nëntotali minus Zbritja','Llogarit Sasia si Nëntotali'),p.replace('kur Sasia të paktën dhjetë','kur Sasia >= Buxheti'),p.replace('Prano vetëm nëse Totali nuk kalon Buxheti','Dërgo email automatikisht'),p.replace('Rregulla biznesi: Llogarit','Rregulla biznesi: Shkatërro')]){
  assert.equal(!!parseCollectionRequests(bad,'sq').questions,true,bad);
 }
});
test('conditional branches lazy, guard-only rules, non-finite calculation rejection and exact old schema',()=>{
 const create=(fields,logic)=>parseCollectionRequests('Create a website.\nData collection: QA\nFields: '+fields+'\nAccess: private\nRules: maximum 10\nBusiness rules: '+logic,'en').plans[0].schema;
 const schema=create('Units = integer 0-9; Amount = decimal 0-100','Calculate Ratio as Amount divided by Units when Units >= 1, otherwise Amount times 0; Accept only if Ratio <= 20');
 assert.deepEqual(validateCollectionValues(schema,{units:0,amount:50}),{units:0,amount:50,ratio:0});
 assert.throws(()=>validateCollectionValues(schema,{units:1,amount:50}),/Business rule rejected/);
 const bad=create('Units = integer 0-9; Amount = decimal 0-100','Calculate Ratio as Amount divided by Units');
 assert.throws(()=>validateCollectionValues(bad,{units:0,amount:50}),/Business rule rejected/);
 const guard=create('Units = integer 0-9; Amount = decimal 0-100','Accept only if Units >= 3 and Amount <= 50');
 assert.deepEqual(validateCollectionValues(guard,{units:3,amount:50}),{units:3,amount:50});assert.throws(()=>validateCollectionValues(guard,{units:2,amount:50}),/Business rule rejected/);
 const raw=structuredClone(schema);raw.fields.at(-1).program=['$ratio',1,'+'];assert(!validCollectionSchema(raw));
 const old=parseCollectionRequests('Create a website.\nData collection: QA\nFields: Units = integer 0-9\nAccess: private\nRules: maximum 10','en').plans[0].schema;assert.equal(old.version,1);assert(!Object.hasOwn(old,'constraints'));
});
