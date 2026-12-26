import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';import {join} from 'node:path';import {createHash,randomUUID} from 'node:crypto';
import {JSDOM,VirtualConsole} from 'jsdom';
import {generateFromPrompt} from '../../intelligence.mjs';
import {createPersistentRuntime} from '../../persistent-runtime.mjs';
import {createPersistentGateway} from '../../persistent-gateway.mjs';
import {createCoreRegeneration} from '../../core-regeneration.mjs';
import {importArchive} from '../../archive-import.mjs';
const frozen=await readFile(new URL('../fixtures/v5-independent-evaluation.json',import.meta.url));
assert.equal(createHash('sha256').update(frozen).digest('hex'),'b97582fa91fb5e1c4fcbf052a8a24dcf86f869e5f3e37127fac947d8d0faf3f7');
const fixtures=JSON.parse(frozen);
const negative={
 sq:f=>f.prompt.replace('Çdo orë kushton 40 euro. ',''),
 en:f=>f.prompt.replace('Quote = Estimate','Missing = Estimate'),
 fr:f=>f.prompt.replace('Référence(Clients|Email)','Référence(Inconnus|Email)')
};
for(const [language,f] of Object.entries(fixtures))test('V5 independent new business lifecycle '+language,async t=>{
 // Expected numbers frozen before baseline. Cores are stubbed only here;
 // this measures local engine, persistent server, real HTTP and DOM behavior.
 const transport={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:f.name,sections:[{kind:'hero',title:f.name}]}]}})};
 const directory=await mkdtemp(join(tmpdir(),'xsus-v56-')),config={directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:input=>createCoreRegeneration({transport,name:f.name,language})({...input,revision:input.expectedRevision})},runtime=await createPersistentRuntime(config),{server}=createPersistentGateway({runtime,maxBodyBytes:1048576});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const base='http://127.0.0.1:'+server.address().port,headers={Authorization:'Bearer owner','Content-Type':'application/json'};
 const bad=await fetch(base+'/projects',{method:'POST',headers,body:JSON.stringify({name:f.name,prompt:negative[language](f),language})});assert.equal(bad.status,422,await bad.clone().text());
 const created=await fetch(base+'/projects',{method:'POST',headers,body:JSON.stringify({name:f.name,prompt:f.prompt,language})});assert.equal(created.status,201,await created.clone().text());const {job}=await created.json(),id=job.id,files=importArchive((await runtime.download('owner',id)).archive).files;
 assert.deepEqual(Object.keys(files).filter(p=>p.endsWith('.html')).sort(),[...f.pages].sort());await runtime.saveVersion('owner',id,files,0);
 const project=base+'/projects/'+id,site=base+'/sites/'+id+'/',call=(path,body,token='owner')=>fetch(project+path,{headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})});
 let privateSnapshot=null;
 if(language==='fr'){
  assert.equal((await call('/collections',null,'other')).status,404);let data=await(await call('/collections')).json();
  const c=title=>data.collections.find(x=>x.schema.title===title);
  const request=(title,action,payload)=>({action,collectionId:c(title).id,payload,sourceRevision:1,expectedRevision:data.revision,requestId:randomUUID()});
  async function mutate(title,action,payload){const r=await call('/collections',request(title,action,payload));assert.equal(r.status,200,await r.clone().text());data=await r.json();return c(title).records.at(-1)?.id}
  const client=await mutate('Clients','create',{values:{nom:'QA Atelier',email:'qa-v56@example.invalid'}});
  const intervention={values:{client,date:'2031-02-03'}};
  assert.equal((await call('/collections',request('Interventions','create',intervention))).status,409);
  await mutate('Clients','review',{id:client,status:'approved'});await mutate('Interventions','create',intervention);
  assert.equal((await call('/collections',request('Clients','delete',{id:client,approved:true}))).status,409);assert.equal((await call('/collections',request('Interventions','create',{values:{client:randomUUID(),date:'2031-02-03'}}))).status,409);
  privateSnapshot=data.collections.map(c=>({id:c.id,records:c.records}));
 }
 const opts={expectedRelease:null,sourceRevision:1,operationsRevision:0,includeCatalog:false,includeOrders:false,indexable:false};
 function dom(html,url,beforeParse){const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e));const d=new JSDOM(html,{url,runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc,beforeParse});t.after(()=>d.window.close());return {d,errors}}
 function prove(page,vectors){const {d,errors}=page,box=d.window.document.querySelector('section[data-xs-program]');assert(box);const inputs=box.querySelectorAll('input'),outputs=box.querySelectorAll('output');
  for(const [values,expected] of vectors){assert.equal(inputs.length,values.length);values.forEach((v,i)=>{inputs[i].value=String(v);inputs[i].dispatchEvent(new d.window.Event('input',{bubbles:true}))});assert.deepEqual([...outputs].map(o=>o.textContent),expected)}
  assert.deepEqual(errors,[]);return box;
 }
 const source=(p,archive=files)=>archive[p].replace('<script src="xs-program.js" defer></script>',()=>'<script>'+archive['xs-program.js']+'</script>');
 prove(dom(source(f.path),site+f.path),f.vectors);prove(dom((await runtime.previewPublication('owner',id,{...opts,path:f.path})).html,site+f.path),f.vectors);
 if(f.transfer){
  const [values,mapped,distance,expected]=f.transfer,sourceDom=dom(source(f.path),site+f.path),row=f.vectors.find(([v])=>JSON.stringify(v)===JSON.stringify(values)),box=prove(sourceDom,[row]);
  const link=box.querySelector('.xs-program-transfer-go').href;assert.equal(new URL(link).pathname,'/sites/'+id+'/'+f.target);
  const targetDom=dom(source(f.target),link),inputs=targetDom.d.window.document.querySelectorAll('section[data-xs-program] input');
  assert.equal(inputs[0].value,mapped);inputs[1].value=distance;inputs[1].dispatchEvent(new targetDom.d.window.Event('input',{bubbles:true}));assert.deepEqual([...targetDom.d.window.document.querySelectorAll('section[data-xs-program] output')].map(e=>e.textContent),expected);
 }

 const q=await call('/regenerate',{prompt:f.edit,language,expectedRevision:1,files,executionAllowed:false});assert.equal(q.status,200,await q.clone().text());const proposal=await q.json();assert(proposal.qualityVerification.staticPassed);
 for(const p of f.pages.filter(p=>p!==(f.target??f.path)))assert.equal(proposal.files[p],files[p]);
 assert.equal((await call('/versions',{expectedRevision:1,files:proposal.files,proposalId:proposal.proposalId})).status,409);
 const receiptResponse=await call('/regenerate/quality',{proposalId:proposal.proposalId,sourceRevision:1,paths:proposal.qualityVerification.pages,files:proposal.files});assert.equal(receiptResponse.status,200);const receipt=await receiptResponse.json();assert(receipt.qualityReceipt);
 for(const page of receipt.pages){let resolve;const report=new Promise(r=>resolve=r);dom(page.html,site+page.path,w=>{w.postMessage=data=>{if(data?.type==='xsus-behavior-v1'||data?.type==='xsus-behavior-v3')resolve(data)}});let timer;const result=await Promise.race([report,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Missing QA receipt')),3000)})]).finally(()=>clearTimeout(timer));assert.equal(result.failed,0,JSON.stringify(result));assert.equal(result.passed,result.caseCount)}
 assert.equal((await call('/versions',{expectedRevision:1,files:proposal.files,proposalId:proposal.proposalId,qualityReceipt:receipt.qualityReceipt})).status,201);
 const saved=await runtime.getVersion('owner',id,2);assert.deepEqual(saved.files,proposal.files);
 const activeOpts={...opts,sourceRevision:2};assert.equal((await fetch(site+f.path)).status,404);
 assert((await runtime.checkPublication('owner',id,activeOpts)).ready);const release=await runtime.mutatePublication('owner',id,{...activeOpts,action:'publish',approved:true});
 const sourceResponse=await fetch(site+f.path);assert.equal(sourceResponse.status,200);const html=await sourceResponse.text();assert(!html.includes('qa-v56@example.invalid'));assert(!html.includes('QA Atelier'));
 if(f.edited)prove(dom(html,site+f.path),[f.edited]);
 if(f.target){
  const [values,mapped,distance,expected]=f.editedTransfer;
  const sourceDom=dom(html,site+f.path),row=f.vectors.find(([v])=>JSON.stringify(v)===JSON.stringify(values));const box=prove(sourceDom,[row]);const link=box.querySelector('.xs-program-transfer-go').href;assert.equal(new URL(link).pathname,'/sites/'+id+'/'+f.target);
  const targetResponse=await fetch(link);assert.equal(targetResponse.status,200);const targetHtml=await targetResponse.text(),targetDom=dom(targetHtml,link),inputs=targetDom.d.window.document.querySelectorAll('section[data-xs-program] input');
  assert.equal(inputs[0].value,mapped);inputs[1].value=distance;inputs[1].dispatchEvent(new targetDom.d.window.Event('input',{bubbles:true}));assert.deepEqual([...targetDom.d.window.document.querySelectorAll('section[data-xs-program] output')].map(e=>e.textContent),expected);
  // A malformed or duplicate value cannot be accepted by the receiver.
  const malformed=dom(targetHtml,link+'&estimate=77');assert.equal(malformed.d.window.document.querySelector('section[data-xs-program] input').value,'');
 }
 if(privateSnapshot)for(const path of f.pages){const r=await fetch(site+path);assert.equal(r.status,200);const publicHtml=await r.text();assert(!publicHtml.includes('qa-v56@example.invalid')&&!publicHtml.includes('data-xs-collection='));for(const c of privateSnapshot)for(const record of c.records)assert(!publicHtml.includes(record.id))}
 await runtime.mutatePublication('owner',id,{...activeOpts,action:'unpublish',expectedRelease:release.release});assert.equal((await fetch(site+f.path)).status,404);
 const restarted=await createPersistentRuntime(config);assert.deepEqual((await restarted.getVersion('owner',id,2)).files,proposal.files);
 if(privateSnapshot)assert.deepEqual((await restarted.getCollections('owner',id)).collections.map(c=>({id:c.id,records:c.records})),privateSnapshot);
 await restarted.flushTraffic();
});
