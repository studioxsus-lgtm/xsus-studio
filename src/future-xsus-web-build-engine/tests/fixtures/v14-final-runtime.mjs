// Isolated real HTTP owner operations and persistence; no live customer data.
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
import {createPersistentRuntime} from '../../persistent-runtime.mjs';
import {createPersistentGateway} from '../../persistent-gateway.mjs';
import {createAdmission} from '../../admission.mjs';
import {generateFromPrompt} from '../../intelligence.mjs';
import {createCoreRegeneration} from '../../core-regeneration.mjs';
import {importArchive} from '../../archive-import.mjs';
import {transport} from './v14-final-verification-fixtures.mjs';
export const configFor=directory=>({directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:input=>createCoreRegeneration({transport,name:'QA final',language:input.language})({...input,revision:input.expectedRevision})});
export async function createSandbox(){
 const directory=await mkdtemp(join(tmpdir(),'xs-v1410-'));
 const config=configFor(directory),rt=await createPersistentRuntime(config);
 const {server}=createPersistentGateway({runtime:rt,admission:createAdmission({maxRssBytes:1024*1024*1024})});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const close=async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})};
 return {rt,origin,config,close};
}
export async function exercise(c,box){
 const {rt,origin,config}=box;let checks=0;const eq=(a,b)=>{assert.deepEqual(a,b);checks++};
 const id=(await rt.generate('owner',{name:'QA '+c.id,language:c.language,prompt:c.prompt})).job.id;
 const files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
 const path='/projects/'+id+'/collections',headers={Authorization:'Bearer owner','Content-Type':'application/json'},read=async()=>{const r=await fetch(origin+path,{headers});eq(r.status,200);return r.json()};
 let state=await read();const collection=title=>state.collections.find(x=>x.schema.title===title);
 const send=async(title,action,payload,{status=200,token='owner',extra={}}={})=>{
  const before=state;const res=await fetch(origin+path,{method:'POST',headers:{...headers,Authorization:'Bearer '+token},body:JSON.stringify({action,collectionId:collection(title).id,payload,sourceRevision:state.sourceRevision,expectedRevision:state.revision,requestId:randomUUID(),...extra})});
  eq(res.status,status);const body=await res.json();
  if(status===200&&body.collections){state=await read();}else{eq(await read(),before)}
  return body;
 };
 const find=(title,code)=>collection(title).records.find(x=>x.values[c.code]===code);
 const add=async(title,v)=>{await send(title,'create',{values:v});return collection(title).records.at(-1)};
 const approve=async(title,id,opts)=>send(title,'review',{id,status:'approved'},opts);
 let currentFiles=files,sourceRevision=1;
 if(c.kind==='collection'){
  for(const v of c.valid){const saved=await add(c.collection,Object.fromEntries(c.keys.map((k,i)=>[k,v.values[i]])));eq(c.outputs.map(k=>Number(saved.values[k].toFixed(6))),v.computed)}
  for(const v of c.invalid)await send(c.collection,'create',{values:Object.fromEntries(c.keys.map((k,i)=>[k,v[i]]))},{status:422});
  eq(collection(c.collection).records.length,c.valid.length);
 }
 if(c.kind==='workflow'){
  const product=await add(c.product,{[c.code]:'FINAL-stock',[c.stock]:14,[c.price]:15});
  await approve(c.product,product.id);
  const req=async(code,n)=>add(c.request,{[c.code]:code,[c.p]:product.id,[c.q]:n});
  const old=await req('FINAL-history',5);await approve(c.request,old.id);await approve(c.order,find(c.order,'FINAL-history').id);
  eq(find(c.order,'FINAL-history').values[c.total],75);eq(collection(c.dispatch).records[0].values[c.amount],75);
  const before=structuredClone(state.collections.map(x=>[x.id,x.records,x.schema]));
  const range=await send(c.order,'rule.propose',{prompt:c.range,policyVersion:2});eq(range.status,'review');eq(range.change.outside,1);
  // A stale proposal cannot apply. A different owner cannot read the collection.
  const denied=await fetch(origin+path,{headers:{Authorization:'Bearer other'}});eq(denied.status,404);
  await send(c.order,'rule.apply',{proposalId:range.proposalId,approved:true},{status:409,extra:{sourceRevision:2}});
  await send(c.order,'rule.apply',{proposalId:range.proposalId,approved:true});
  const condition=await send(c.order,'rule.propose',{prompt:c.condition,policyVersion:2});eq(condition.status,'review');eq(condition.change.outside,1);
  await send(c.order,'rule.apply',{proposalId:condition.proposalId,approved:true});
  eq(state.collections.map(x=>[x.id,x.records,x.schema]),before);
  for(const [code,n] of [['FINAL-limit',5],['FINAL-condition',3]]){
    const row=await req(code,n);await approve(c.request,row.id,{status:422});eq(collection(c.product).records[0].availability[c.stock].available,9);eq(collection(c.order).records.length,1);
  }
  const ok=await req('FINAL-ok',2);await approve(c.request,ok.id);const order=find(c.order,'FINAL-ok');eq(order.values[c.total],30);await approve(c.order,order.id);
  eq(collection(c.product).records[0].availability[c.stock].available,7);eq(collection(c.dispatch).records.map(r=>r.values[c.amount]),[75,30]);
  eq(collection(c.order).admissionRules.length,1);eq(collection(c.order).admissionConditions.length,1);eq(find(c.order,'FINAL-history').values[c.total],75);
  const snapshot=await rt.mutateBackups('owner',id,{action:'create',expectedRevision:0,expectedSourceRevision:1});
  const entry=snapshot.backups[0];assert.match(entry.sha256,/^[a-f0-9]{64}$/);checks++;
  const recovered=await rt.mutateBackups('owner',id,{action:'recover',expectedRevision:snapshot.revision,backupId:entry.id,sha256:entry.sha256,approved:true});
  assert.notEqual(recovered.project.id,id);checks++;
  const copy=await rt.getCollections('owner',recovered.project.id);eq(copy.collections,state.collections);eq((await rt.getPublication('owner',recovered.project.id)).published,false);
  eq(await read(),state);
 }
 if(c.edit){
  const before=structuredClone(state);
  const p=await rt.proposeVersion('owner',id,{prompt:c.edit,language:c.language,expectedRevision:1,files,executionAllowed:false});
  assert(p.qualityVerification?.staticPassed,JSON.stringify(p));checks++;
  const quality=await rt.previewProposalQuality('owner',id,{proposalId:p.proposalId,sourceRevision:1,paths:p.qualityVerification.pages,files:p.files});
  await rt.saveVersion('owner',id,p.files,1,p.proposalId,quality.qualityReceipt);sourceRevision=2;currentFiles=p.files;
  eq(await read(),{...before,sourceRevision:2});state=await read();
 }
 const reopened=await createPersistentRuntime(config);try{eq(await reopened.getCollections('owner',id),state);eq((await reopened.getVersion('owner',id,1)).files,files);eq((await reopened.getPublication('owner',id)).published,false)}finally{await reopened.flushTraffic()}
 return {id,files,currentFiles,sourceRevision,state,checks};
}
export async function runBackendCase(c){const box=await createSandbox();try{return await exercise(c,box)}finally{await box.close()}}
