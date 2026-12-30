import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseCollectionRequests,validCollectionSchema,validateCollectionValues,collectionSourceState,schemaFingerprint} from '../collection-source.mjs';
import {cases,transport,payload} from './fixtures/v13-business-logic-fixtures.mjs';
for(const [language,c] of Object.entries(cases)){
 const prompt=c.base+'\n'+c.heading;
 test('V13.5 multilingual obligation synthesis and source integrity '+language,async()=>{
  const parsed=parseCollectionRequests(prompt,language);assert(parsed.plans,JSON.stringify(parsed.questions));const {schema}=parsed.plans[0];
  assert.equal(schema.version,3);assert.equal(schema.constraints.length,2);
  assert.equal(schema.constraints[0].mode,'when');
  const generated=await generateFromPrompt({name:'QA V13.5',prompt,language},transport);assert.equal(generated.status,'draft',JSON.stringify(generated.questions));
  const records=collectionSourceState(generated.result.project.files);assert(records.ok);assert.deepEqual(records.records[0].schema,schema);assert.equal(records.records[0].path,c.path);
  assert.equal(records.records[0].id,schemaFingerprint(schema));
 });
 test('V13.5 exhaustively verify choice dependent obligations and normalized data '+language,()=>{
  const {schema}=parseCollectionRequests(prompt,language).plans[0];let checked=0;
  for(const mode of [0,1])for(const address of [null,'','  ','QA address'])for(const units of [1,5,10,11,30])for(const budget of [12,60,120,360]){
   const input=payload(c,mode,address,units,12,budget),valid=mode===0?units<=10:!!address?.trim()&&units*12<=budget;
   if(valid){const output=validateCollectionValues(schema,input);assert.equal(output[c.keys[5]],units*12);assert.equal(output[c.keys[1]],address?.trim()||null)}
   else assert.throws(()=>validateCollectionValues(schema,input),/Business rule rejected/);
   checked++;
  }
  assert.equal(checked,160);
  assert.throws(()=>validateCollectionValues(schema,{...payload(c,1,'QA',5),[c.keys[5]]:1}),/Invalid collection data/);
 });
 test('V13.5 reject forged rule structure, undeclared choices, fields and optional triggers '+language,()=>{
  const {schema}=parseCollectionRequests(prompt,language).plans[0];
  for(const mutate of [
   s=>s.constraints[0].trigger.predicates[0].value='Unsupported',
   s=>s.constraints[0].trigger.predicates[0].compare='>',
   s=>s.constraints[0].trigger.predicates[0].field='missing',
   s=>s.constraints[0].require.predicates[0].field=c.keys[0],
   s=>s.constraints[0].require.predicates[0].script='random',
   s=>s.fields[0].required=false,
   s=>s.constraints[0].require.predicates.push(...s.constraints[0].require.predicates),
   s=>s.constraints[0].mode='unknown'
  ]){const copy=structuredClone(schema);mutate(copy);assert.equal(validCollectionSchema(copy),false)}
  for(const altered of [prompt.replace('"'+c.options[1]+'"','"Unknown"'),prompt.replace('<= 10','<= Missing'),prompt.replace(c.keys[0]==='method'?'Method =':c.keys[0]==='menyra'?'Mënyra =':'Mode =',c.keys[0]+'? =')])assert(parseCollectionRequests(altered,language).questions,altered)
 });
}
test('V13.5 independent AND/OR groups, optional zero and conditional activation',()=>{
 const prompt='Create a website.\nData collection: QA\nFields: Mode = choice(A|B); Quantity = integer 1-9; Code? = text; Amount? = integer 0-5\nAccess: private\nRules: maximum 10; Require Code is provided or Amount is provided when Mode == "A" and Quantity >= 5';
 const {schema}=parseCollectionRequests(prompt,'en').plans[0];
 for(const input of [{mode:'A',quantity:4},{mode:'B',quantity:9},{mode:'A',quantity:5,amount:0},{mode:'A',quantity:9,code:'valid'}])assert(validateCollectionValues(schema,input));
 assert.throws(()=>validateCollectionValues(schema,{mode:'A',quantity:5}),/Business rule rejected/);
 assert(parseCollectionRequests(prompt.replace('Quantity >= 5','Quantity >= 5 or Quantity <= 2'),'en').questions);
});
