import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseGenerationDeclarations} from '../natural-program-intent.mjs';
import {collectionSourceState,validateCollectionValues} from '../collection-source.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {importArchive} from '../archive-import.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {cases,prompt,transport,payload} from './fixtures/v14-natural-collection-fixtures.mjs';
const values=(c,v)=>({...payload(c,v.values),...Object.fromEntries(c.outputs.map((key,i)=>[key,v.computed[i]]))});
for(const [l,c] of Object.entries(cases))test('natural collection compiles real server schema '+l,async()=>{
 const p=prompt(c),d=parseGenerationDeclarations(p,l);assert(!d.questions,JSON.stringify(d));assert(d.hasNatural);assert.equal(d.collections.plans.length,1);const schema=d.collections.plans[0].schema;assert.equal(schema.access,'private');assert.equal(schema.version,3);assert.equal(schema.fields.length,8);assert.equal(schema.constraints.length,2);
 const r=await generateFromPrompt({name:'QA V14.5',prompt:p,language:l},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(!r.publicationAuthorized);const files=r.result.project.files;
 const record=collectionSourceState(files).records[0];assert.equal(record.path,c.path);assert.deepEqual(record.schema,schema);assert(inspectPublicationSource(files,c.path).ok);
 for(const v of c.valid)assert.deepEqual(validateCollectionValues(schema,payload(c,v.values)),values(c,v));
 for(const v of c.invalid)assert.throws(()=>validateCollectionValues(schema,payload(c,v)),/Business rule rejected/);
 assert.throws(()=>validateCollectionValues(schema,{...payload(c,c.valid[0].values),[c.outputs.at(-1)]:0}),/Invalid collection data/);
});
const p=prompt(cases.en);
for(const [i,bad] of [
 p.replace('private data collection','data collection'),
 p.replace('Record Rate as a required decimal number','Record Rate as an optional decimal number'),
 p.replace('Record Copies as a required whole number from one to one hundred','Record Copies as a required whole number from one to many'),
 p.replace('Record Copies as a required whole number','Record Budget as a required whole number'),
 p.replace('"Pickup" and "Delivery"','"Pickup" and "Pickup"'),
 p.replace('"Pickup" and "Delivery"','"Pickup" and Delivery'),
 p.replace('Limit the collection to thirty records.',''),
 p.replace('Limit the collection to thirty records.','Limit the collection to 251 records.'),
 p.replace('Copies by Rate','Copies by unknown'),
 p.replace('Copies by Rate','Total by Rate'),
 p.replace('10 percent of Base','10 percent of unknown'),
 p.replace('otherwise set it to zero',''),
 p.replace('Method equals "Delivery"','Method equals "Courier"'),
 p.replace('Total is at most Budget','Total is at most Unknown'),
 p.replace('Address is provided','Missing is provided'),
 p.replace('Require Copies is at most twenty','Send an email automatically'),
 p+'\nCalculate Total by adding Base to Rate.',
 p.replace(cases.en.page,''),
 p.replace('private data collection','public request data collection').replace('No online payments.','No online payments. No forms.')
].entries())test('invalid natural collection clarifies without upstream calls '+i,async()=>{
 let calls=0;const r=await generateFromPrompt({name:'QA',prompt:bad,language:'en'},{interpret:async()=>{calls++;throw Error()},plan:async()=>{calls++;throw Error()}});assert.equal(r.status,'clarification_required',JSON.stringify(r));assert.equal(calls,0);
});
test('public request collection is explicit, never inferred',()=>{
 const c=cases.fr,p=prompt(c).replace('collection de données privée','collection de données de demandes publiques');
 const d=parseGenerationDeclarations(p,'fr');assert(!d.questions,JSON.stringify(d));assert.equal(d.collections.plans[0].schema.access,'requests');
 assert.equal(parseGenerationDeclarations(prompt(c),'fr').collections.plans[0].schema.access,'private');
});
test('quoted literal is not a request, exact accented option and compound trigger retained',()=>{
 const c=cases.sq,copy='Krijo website për një muze.\nTekst: '+c.title;assert.equal(parseGenerationDeclarations(copy,'sq').collections.plans.length,0);
 const p=prompt(c).replaceAll('Terheqje','Tërheqje').replaceAll('Dergese','Dërgesë').replace('kur Menyra është "Dërgesë"','kur Menyra është "Dërgesë" dhe Sasia të paktën dhjetë');
 const d=parseGenerationDeclarations(p,'sq');assert(!d.questions,JSON.stringify(d));const s=d.collections.plans[0].schema;assert.deepEqual(s.fields[0].options,['Tërheqje','Dërgesë']);assert.equal(s.constraints[0].trigger.predicates.length,2);
 assert.throws(()=>validateCollectionValues(s,payload(c,['Dërgesë',null,10,12,96])),/Business rule rejected/);
 assert.equal(validateCollectionValues(s,payload(c,['Dërgesë',null,9,12,1])).totali,108);
});
test('natural rules are server checked through actual authenticated HTTP, failed updates are atomic and storage persists',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v145-')),config={directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt(input,transport)};
 let rt=await createPersistentRuntime(config);const {server}=createPersistentGateway({runtime:rt});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const post=(path,input,token='owner')=>fetch(origin+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(input)});
 for(const [l,c] of Object.entries(cases)){
  const res=await post('/projects',{name:'QA V14.5 '+l,language:l,prompt:prompt(c)});assert.equal(res.status,201,await res.clone().text());const id=(await res.json()).job.id;
  const files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
  const path='/projects/'+id+'/collections',get=async()=>await (await fetch(origin+path,{headers:{Authorization:'Bearer owner'}})).json();
  let state=await get(),collection=state.collections[0];const mutate=async(action,body,token='owner')=>post(path,{action,collectionId:collection.id,sourceRevision:1,expectedRevision:state.revision,requestId:randomUUID(),payload:body},token);
  for(const v of c.invalid){const prior=state;const rejected=await mutate('create',{values:payload(c,v)});assert(rejected.status>=400&&rejected.status<500,await rejected.text());assert.deepEqual(await get(),prior)}
  const forged=await mutate('create',{values:{...payload(c,c.valid[0].values),[c.outputs.at(-1)]:0}});assert(forged.status>=400&&forged.status<500);assert.deepEqual(await get(),state);
  const ok=await mutate('create',{values:payload(c,c.valid[0].values)});assert.equal(ok.status,200,await ok.clone().text());state=await get();const record=state.collections[0].records[0];assert.deepEqual(record.values,values(c,c.valid[0]));
  const wrongOwner=await mutate('create',{values:payload(c,c.valid[1].values)},'other');assert(wrongOwner.status>=400&&wrongOwner.status<500);assert.deepEqual(await get(),state);
  const failed=await mutate('update',{id:record.id,values:payload(c,c.invalid[0])});assert(failed.status>=400&&failed.status<500);assert.deepEqual(await get(),state);
  const updated=await mutate('update',{id:record.id,values:payload(c,c.valid[1].values)});assert.equal(updated.status,200,await updated.clone().text());state=await get();assert.deepEqual(state.collections[0].records[0].values,values(c,c.valid[1]));
  await rt.flushTraffic();const reopened=await createPersistentRuntime(config);assert.deepEqual((await reopened.getCollections('owner',id)).collections,state.collections);await reopened.flushTraffic();
  assert.equal((await fetch(origin+'/sites/'+id+'/'+c.path)).status,404);
 }
});
test('natural collection and natural calculator coexist with independent scope',async()=>{
 const c=cases.en,calculator='Add a multi-variable calculator called Estimate.\nVisitors enter Hours as a decimal number from one to ten.\nVisitors enter Cost as a decimal number from one to twenty.\nVisitors enter Shipping as a decimal number from zero to ten.\nCalculate Base by multiplying Hours by Cost.\nCalculate Total by adding Base to Shipping.\nShow the calculator on the Home page.';
 const p=prompt(c)+'\n'+calculator,d=parseGenerationDeclarations(p,'en');assert(!d.questions,JSON.stringify(d));assert.equal(d.collections.plans.length,1);assert.equal(d.programs.plans.length,1);const r=await generateFromPrompt({name:'QA mixed',language:'en',prompt:p},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));
});
test('guard-only natural collection with unique input and explicit bound',()=>{
 const p='Create a website for a museum. Two pages: Home, Requests. No online payments.\nCreate a private data collection called Requests.\nRecord Code as required text.\nRecord Guests as a required integer from one to ten.\nMake Code unique.\nLimit the collection to ten records.\nAccept only if Guests is at most five.\nManage the collection on the Requests page.';
 const d=parseGenerationDeclarations(p,'en');assert(!d.questions,JSON.stringify(d));const s=d.collections.plans[0].schema;assert.deepEqual(s.unique,['code']);assert.deepEqual(validateCollectionValues(s,{code:'A',guests:5}),{code:'A',guests:5});assert.throws(()=>validateCollectionValues(s,{code:'A',guests:6}),/Business rule rejected/);
});
