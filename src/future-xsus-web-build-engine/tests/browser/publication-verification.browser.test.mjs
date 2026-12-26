import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../../intelligence.mjs';
import {createPersistentRuntime} from '../../persistent-runtime.mjs';
import {createPersistentGateway} from '../../persistent-gateway.mjs';
import {importArchive} from '../../archive-import.mjs';
import {collectionSourceState} from '../../collection-source.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
const transport={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
const prompt='Create a professional website with 2 pages: Home, Visits. No online payments.\nData collection: Visit requests\nFields: Name = text; Quantity = integer 1-10\nAccess: public requests\nRules: maximum 30\nBusiness rules: Accept only if Quantity <= 5\nCollection page: Visits\nData collection: Private tasks\nFields: Name = text\nAccess: private\nRules: maximum 30';
test('server gates publication on exact saved backend, preserves old release on failure, verifies real anonymous routes and private data',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-v6-publish-verification-')),accounts={owner:randomUUID(),other:randomUUID()},config={directory,verifyIdentity:async token=>accounts[token]?{id:accounts[token]}:null,generate:input=>generateFromPrompt(input,transport)};
 let runtime=await createPersistentRuntime(config);const {server}=createPersistentGateway({runtime,allowedOrigins:['https://studio.example'],maxBodyBytes:1048576});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true,maxRetries:3})});
 const base='http://127.0.0.1:'+server.address().port,{job}=await runtime.generate('owner',{name:'Publication QA',prompt,language:'en'}),id=job.id,good=importArchive((await runtime.download('owner',id)).archive).files;
 await runtime.saveVersion('owner',id,good,0);
 const privateRecord=collectionSourceState(good).records.find(c=>c.schema.access==='private');
 await runtime.mutateCollections('owner',id,{action:'create',collectionId:privateRecord.id,sourceRevision:1,expectedRevision:0,requestId:randomUUID(),payload:{values:{name:'PRIVATE OWN ACCOUNT'}}});
 const ep='/projects/'+id+'/publication',opts={expectedRelease:null,sourceRevision:1,operationsRevision:0,includeCatalog:false,includeOrders:false,indexable:false},call=(path,body,token='owner')=>fetch(base+path,{method:body?'POST':'GET',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const before=await runtime.getCollections('owner',id);
 assert.equal((await call(ep+'/check',opts,null)).status,401);assert.equal((await call(ep+'/check',opts,'other')).status,404);
 const pre=await(await call(ep+'/check',opts)).json();assert(pre.ready,JSON.stringify(pre));assert.equal(pre.backendVerification.status,'passed');assert.equal(pre.backendVerification.productionDataChanged,false);assert.equal((await fetch(base+'/sites/'+id+'/index.html')).status,404);
 assert.deepEqual(await runtime.getCollections('owner',id),before);assert.equal((await call(ep,{...opts,action:'publish',approved:false})).status,400);
 const publishedResponse=await call(ep,{...opts,action:'publish',approved:true});assert.equal(publishedResponse.status,200,await publishedResponse.clone().text());const published=await publishedResponse.json(),proof=published.verification;
 assert(proof);assert.equal(proof.release,published.release);assert.equal(proof.sourceRevision,1);assert.equal(proof.backend.status,'passed');assert.equal(proof.backend.collections,2);assert.equal(proof.backend.counts.failed,0);assert.deepEqual(proof.paths,['index.html','visits.html']);
 for(const path of proof.paths){
  const url=base+'/sites/'+id+'/'+path,head=await fetch(url,{method:'HEAD',headers:{Origin:'https://studio.example'}});
  assert.equal(head.status,200);assert.equal(head.headers.get('x-xsus-release'),published.release);assert.equal(head.headers.get('access-control-allow-origin'),'https://studio.example');assert.equal(head.headers.get('access-control-expose-headers'),'X-XSUS-Release');assert.equal(await head.text(),'');
  const get=await fetch(url),html=await get.text();assert.equal(get.status,200);assert.equal(get.headers.get('x-xsus-release'),published.release);assert.match(html,/noindex,follow/);assert(!html.includes('PRIVATE OWN ACCOUNT')&&!html.includes('xs-collection-'+privateRecord.id)&&!html.includes('/collect/'+privateRecord.id),'Private record or collection leaked');
 }
 assert.equal((await fetch(base+'/sites/'+id+'/index.html',{method:'HEAD',headers:{Origin:'https://evil.example'}})).headers.get('access-control-allow-origin'),null);
 assert.deepEqual(await runtime.getCollections('owner',id),before);
 // Submit a real synthetic visitor request through the public HTTP form.
 const visitor=collectionSourceState(good).records.find(c=>c.schema.access==='requests'),visitPage=await(await fetch(base+'/sites/'+id+'/'+visitor.path)).text();
 assert(visitPage.includes('/collect/'+visitor.id));const form=new URLSearchParams({release:published.release,requestId:randomUUID(),consent:'on',f_name:'Synthetic visitor',f_quantity:'2'});
 const submitted=await fetch(base+'/sites/'+id+'/collect/'+visitor.id,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:form});assert.equal(submitted.status,200);
 assert.equal((await runtime.getCollections('owner',id)).collections.find(c=>c.id===visitor.id).records[0].values.quantity,2);
 // A syntactically valid but impossible rule is not deployable even via API.
 const impossible=(await generateFromPrompt({name:'Publication QA',language:'en',prompt:prompt.replace('Quantity <= 5','Quantity > 100')},transport)).result.project.files;
 await runtime.saveVersion('owner',id,impossible,1);
 const bad={...opts,sourceRevision:2,expectedRelease:published.release};
 const failed=await(await call(ep+'/check',bad)).json();assert.equal(failed.ready,false);assert(failed.issues.includes('backend_verification_failed'));assert.equal(failed.backendVerification.status,'inconclusive');
 const rejected=await call(ep,{...bad,action:'publish',approved:true});assert.equal(rejected.status,422,await rejected.clone().text());
 assert.equal((await fetch(base+'/sites/'+id+'/index.html',{method:'HEAD'})).headers.get('x-xsus-release'),published.release);
 assert.deepEqual((await runtime.getPublication('owner',id)).verification,proof);
 assert.equal((await call(ep,{...opts,action:'publish',approved:true})).status,409);
 await runtime.restoreVersion('owner',id,1,2);
 const next=await call(ep,{...opts,sourceRevision:3,expectedRelease:published.release,action:'publish',approved:true});assert.equal(next.status,200,await next.clone().text());const replacement=await next.json();assert.notEqual(replacement.release,published.release);assert.equal(replacement.verification.sourceRevision,3);
 assert.equal((await fetch(base+'/sites/'+id+'/visits.html',{method:'HEAD'})).headers.get('x-xsus-release'),replacement.release);
 const fresh=await createPersistentRuntime(config);assert.deepEqual((await fresh.getPublication('owner',id)).verification,replacement.verification);await fresh.flushTraffic();
 const unpublished=await call(ep,{action:'unpublish',expectedRelease:replacement.release});assert.equal(unpublished.status,200);assert.equal((await unpublished.json()).verification,undefined);assert.equal((await fetch(base+'/sites/'+id+'/index.html',{method:'HEAD'})).status,404);
});
