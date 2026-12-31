import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {generateFromPrompt} from '../intelligence.mjs';
import {analyzeDeepPromptOutline} from '../deep-prompt-outline.mjs';
import {parseGeneratedApis} from '../generated-apis.mjs';
import {compileBusinessRules} from '../collection-business-rules.mjs';
import {collectionSourceState,validateCollectionValues,validCollectionSchema} from '../collection-source.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {createAdmission} from '../admission.mjs';
import {importArchive} from '../archive-import.mjs';
import {cases,brief,data,expectedRow,transport,oracle} from './fixtures/v18-backend-fixtures.mjs';
import {apiBrief} from './fixtures/v17-generated-api-fixtures.mjs';
for(const [l,c] of Object.entries(cases)){
 test('prose APIs bind identical explicit permissions and projection '+l,async()=>{
  assert.deepEqual(parseGeneratedApis(brief(l),l).defs,parseGeneratedApis(apiBrief(l),l).defs);
  const x=await generateFromPrompt({name:'V18.4 server',language:l,prompt:brief(l)},transport);
  assert.equal(x.status,'draft',JSON.stringify(x.questions));assert.equal(x.generatedApis.length,2);assert.equal(x.generatedDashboards.length,1);assert.equal(x.publicationAuthorized,false);
  const schema=collectionSourceState(x.result.project.files).records[0].schema;
  assert(validCollectionSchema(schema));assert(schema.fields.find(f=>f.key===c.subtotalKey).program.includes('max'));assert(schema.fields.find(f=>f.key===c.total).program.includes('round'));
  for(const q of [1,5,9,10,11,29,30,31,100])for(const rate of [1,2.5,11,25,50])for(const fee of [0,2,5,10,50]){
   const [subtotal,total]=oracle(q,rate,fee,c.factor),values={...data(c,0),[c.fields[2]]:q,[c.fields[3]]:rate,[c.fields[4]]:fee,[c.fields[5]]:5000};
   const actual=validateCollectionValues(schema,values);assert.equal(actual[c.subtotalKey],subtotal);assert.equal(actual[c.total],total);
   assert.throws(()=>validateCollectionValues(schema,{...values,[c.total]:total}),/Invalid collection data/);
   if(total>1)assert.throws(()=>validateCollectionValues(schema,{...values,[c.fields[5]]:total-0.01}),/Business rule rejected/);
  }
  assert(!JSON.stringify(x.result.project.files).includes(c.apiKey));assert(!JSON.stringify(x.result.project.files).includes(c.dashboardKey));
 });
}
for(const [l,c] of Object.entries(cases))test('author-request alternatives and unsupported access '+l,()=>{
 const replacements={en:['Create','I need','private API','public API'],sq:['Krijo','Dua','API private','API publike'],fr:['Créez','Je souhaite','API privée','API publique']}[l];
 const [verb,alternative,priv,pub]=replacements;
 assert.deepEqual(parseGeneratedApis(c.apiProse.replace(verb,alternative),l).defs,parseGeneratedApis(c.apiProse,l).defs);
 assert.equal(parseGeneratedApis(c.apiProse.replace(verb,alternative).replace(priv,pub),l).status,'clarification_required');
});
test('structured backend uses compact macro composition and the same bound proof',()=>{
 const fields=[{key:'quantity',label:'Quantity',required:true,type:'integer',min:0,max:100},{key:'budget',label:'Budget',required:true,type:'decimal',min:0,max:1000}];
 const rules=compileBusinessRules(['Calculate Quote as roundto(progressive(Quantity, 10, 3, 30, 2, 1), 2)','Accept only if Quote <= Budget'],fields);
 assert.equal(rules.fields.at(-1).key,'quote');assert(rules.fields.at(-1).program.includes('min'));
 for(const invalid of ['progressive(Quantity, 30, 3, 10, 2, 1)','progressive(Quantity, 10, Budget, 30, 2, 1)','band(Quantity, 3, 3)','rescale(Quantity, 1, 0, 0, 100)','roundto(Quantity / Budget, 2)','rescale(Quantity * 1000000000000, 0, 1, 0, 1)','roundto(unknown, 2)']){
  assert.throws(()=>compileBusinessRules(['Calculate Quote as '+invalid],fields),invalid);
 }
});
const p=brief('en'),c=cases.en;
for(const [i,bad] of [
 p.replace(c.apiProse,c.apiProse.replace('private API','public API')),
 p.replace(c.apiProse,c.apiProse.replace('private API','write API')),
 p.replace(c.apiProse,c.apiProse.replace('returning fields','updating fields')),
 p.replace(c.apiProse,c.apiProse.replace('"Code" and "Total"','"Code" and "Code"')),
 p.replace(c.apiProse,c.apiProse.replace('"Code" and "Total"','"Code" and "Missing"')),
 p.replace(c.apiProse,c.apiProse.replace('sorted by "Total"','sorted by "Budget"')),
 p.replace(c.apiProse,c.apiProse.replace('2 records','26 records')),
 p.replace(c.apiProse,c.apiProse.replace('for approved records','for any records')),
 p.replace(c.apiProse,c.apiProse.replace('and "Total"','"Total"')),
 p.replace(c.apiProse,c.apiProse+' Send results externally.'),
 p.replace(c.apiProse,c.apiProse+'\n'+c.apiProse),
 p.replace('progressive(Quantity, 10, 3, 30, 2, 1)','progressive(Quantity, 10, Rate, 30, 2, 1)'),
 p.replace('progressive(Quantity, 10, 3, 30, 2, 1)','progressive(Quantity, 30, 3, 10, 2, 1)'),
 p.replace('band(Quantity, 10, 30)','band(Quantity, 10, 10)'),
 p.replace('rescale(Rate, 1, 50, 0, 49)','rescale(Rate, 1, 50, 0, 1000000001)'),
 p.replace('Subtotal * Factor','Subtotal / Fee * Factor'),
 p.replace('progressive(Quantity','progressive(Total'),
 p.replace('Quantity as a required whole number','Quantity as an optional whole number'),
 p.replace('roundto(Subtotal * Factor','roundto(fetch(Subtotal) * Factor')
].entries())test('invalid backend intent fails closed before upstream '+i,async()=>{
 let calls=0;const r=await generateFromPrompt({name:'V18.4 invalid',language:'en',prompt:bad},{interpret:async()=>{calls++;throw Error()},plan:async()=>{calls++;throw Error()}});
 assert.equal(r.status,'clarification_required',JSON.stringify(r.questions));assert.equal(calls,0);
});
for(const [l,c] of Object.entries(cases))test('authenticated HTTP persisted piecewise data, reports, generated API and dashboard '+l,async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v184-')),ids=Object.fromEntries(['owner','other','employee'].map(k=>[k,randomUUID()])),config={directory,verifyIdentity:async token=>ids[token]?{id:ids[token]}:null,generate:input=>generateFromPrompt(input,transport)};
 const rt=await createPersistentRuntime(config),{server}=createPersistentGateway({runtime:rt,admission:createAdmission({limit:500,maxActive:8}),allowedOrigins:['https://xsusstudio.com']});await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const request=(path,{token='owner',method='GET',body,headers={}}={})=>fetch(origin+path,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{}),...headers},body:body?JSON.stringify(body):undefined});
 const generated=await request('/projects',{method:'POST',body:{name:'Backend QA '+l,language:l,prompt:brief(l)}});assert.equal(generated.status,201,await generated.clone().text());const project=(await generated.json()).job.id,path='/projects/'+project,route=path+'/generated-apis/'+c.apiKey+'/pages/',pending=path+'/generated-apis/'+c.pendingKey+'/pages/1',dash=path+'/generated-dashboards/'+c.dashboardKey;
 const files=importArchive((await rt.download('owner',project)).archive).files;await rt.saveVersion('owner',project,files,0);
 const get=async()=>await (await request(path+'/collections')).json();let state=await get(),col=state.collections[0];
 const mutate=async(action,payload,old=state)=>request(path+'/collections',{method:'POST',body:{action,payload,collectionId:col.id,requestId:randomUUID(),sourceRevision:1,expectedRevision:old.revision}});
 for(const url of [route+1,pending,dash]){
  assert.equal((await request(url,{token:null})).status,401);assert.equal((await request(url,{token:'other'})).status,404);assert.equal((await request(url,{method:'POST',body:{}})).status,405);assert.equal((await request(url+'?fields=budget')).status,404);
 }
 assert.equal((await mutate('create',{values:{...data(c,0),[c.fields[5]]:c.rows[0].total-0.01}})).status,422);assert.deepEqual(await get(),state);
 assert.equal((await mutate('create',{values:{...data(c,0),[c.total]:0}})).status,400);assert.deepEqual(await get(),state);
 for(let i=0;i<3;i++){const res=await mutate('create',{values:data(c,i)});assert.equal(res.status,200,await res.clone().text());state=await res.json();assert.equal(state.collections[0].records[i].values[c.total],c.rows[i].total);assert.equal(state.collections[0].records[i].values[c.subtotalKey],c.rows[i].subtotal)}
 assert.deepEqual((await (await request(pending)).json()).rows,[{[c.fields[0]]:c.rows[0].input[0]}]);
 for(let i=0;i<3;i++){const res=await mutate('review',{id:state.collections[0].records[i].id,status:'approved'});assert.equal(res.status,200,await res.clone().text());state=await res.json()}
 const r=await request(route+1);assert.equal(r.status,200);assert.equal(r.headers.get('cache-control'),'no-store');const result=await r.json();assert.deepEqual(result.rows,[expectedRow(c,0),expectedRow(c,1)]);assert.equal(result.total,3);assert.equal(result.publicAccess,false);assert.equal(result.revision,state.revision);
 assert.deepEqual((await (await request(route+2)).json()).rows,[expectedRow(c,2)]);assert.deepEqual((await (await request(pending)).json()).rows,[]);
 const d=await (await request(dash)).json();assert.deepEqual(d.widgets[3].api,result);assert.equal(d.widgets[1].report.rows[0].value,0);assert.equal(d.widgets[0].report.rows[0].value,Number((c.rows.reduce((a,b)=>a+b.total,0)/3).toPrecision(12)));
 const access=await rt.getAccess('owner',project);await rt.mutateAccess('owner',project,{action:'grant',accountId:ids.employee,role:'employee',collectionIds:[col.id],expectedRevision:access.revision,sourceRevision:1,approved:true});assert.equal((await request(route+1,{token:'employee'})).status,404);assert.equal((await request(dash,{token:'employee'})).status,404);
 const reopened=await createPersistentRuntime(config);try{assert.deepEqual(await reopened.getGeneratedDashboard('owner',project,c.dashboardKey),d);assert.deepEqual((await reopened.getCollections('owner',project)).collections,state.collections)}finally{await reopened.flushTraffic()}
 const changed={...files,[c.path]:files[c.path].replace(/<section class="xs-data-collection"[\s\S]*?<\/section>/u,'')};await rt.saveVersion('owner',project,changed,1);assert.equal((await request(route+1)).status,404);assert.equal((await request(dash)).status,404);assert.equal((await get()).collections[0].records.length,3);
});
