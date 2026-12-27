import {administrationDashboard} from '../administration-dashboard.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateUnifiedProject} from '../pipeline.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {privateLayoutScript} from '../publication-quality.mjs';
import {createHash} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
const pages=['index','contact','gallery','about','visits'].map(p=>({path:p+'.html',title:p,sections:[{kind:'hero',title:p}]}));
const generation=async()=>({status:'draft',publicationAuthorized:false,result:{project:generateUnifiedProject({name:'Quality QA',pages,language:'en',design:{visualProfile:'museum'}})}});
const owner=async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-quality-'));
 const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'||token==='other'?{id:token}:null,generate:generation}),{server}=createPersistentGateway({runtime});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{recursive:true,force:true})});
 const id=(await runtime.generate('owner',{name:'Quality QA',prompt:'Build a museum',language:'en'})).job.id,base='http://127.0.0.1:'+server.address().port;
 const call=async(path,data,token='owner')=>{const response=await fetch(base+path,{signal:AbortSignal.timeout(10000),method:data?'POST':'GET',headers:{Authorization:'Bearer '+token,Connection:'close',...(data?{'Content-Type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{})});const body=await response.arrayBuffer();return new Response(body,{status:response.status,headers:response.headers})};
 const input={sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
 return {id,call,input,runtime}
};
test('real HTTP batch preview verifies owner, exact saved revision, ordered page list, non-public behavior and trusted CSP',{timeout:30000},async t=>{
 const {id,call,input,runtime}=await owner(t),endpoint='/projects/'+id+'/publication/preview',paths=['index.html','contact.html','gallery.html','about.html'];
 assert.equal((await call(endpoint,{...input,paths},'other')).status,404);
 for(const body of [{...input,sourceRevision:1,paths},{...input,operationsRevision:1,paths},{...input,expectedRelease:'wrong',paths}])assert.equal((await call(endpoint,body)).status,409);
 for(const body of [{...input,paths:[]},{...input,paths:['index.html','index.html']},{...input,paths:[...paths,'visits.html']},{...input,paths,path:'index.html'}])assert.equal((await call(endpoint,body)).status,400);
 assert.equal((await call(endpoint,{...input,paths:['missing.html']})).status,404);
 const response=await call(endpoint,{...input,paths});assert.equal(response.status,200,await response.clone().text());const r=await response.json();
 assert.deepEqual(r.pages.map(x=>x.path),paths);assert.equal(r.publicAccess,false);assert.equal(r.submissionsEnabled,false);assert.equal(r.sourceRevision,0);assert.equal(r.operationsRevision,0);assert.equal(r.expectedRelease,null);
 const hash=createHash('sha256').update(privateLayoutScript).digest('base64');
 for(const page of r.pages){assert(page.html.includes("'sha256-"+hash+"'"));assert(page.html.includes('qualityVersion:1'));assert(page.html.includes("form-action 'none'"));assert(page.html.includes('XSUS publication usability'));assert(!page.html.includes('name="release"'));}
 assert.match(r.pages[1].html,/button type="submit" disabled/);assert.equal((await call('/sites/'+id+'/index.html')).status,404);assert.equal((await runtime.getPublication('owner',id)).published,false);
 assert.equal((await runtime.listVersions('owner',id)).revision,0);const single=await(await call(endpoint,{...input,path:'index.html'})).json();assert.equal(single.path,'index.html');assert.equal(single.pages,undefined);
 const second=await(await call(endpoint,{...input,paths:['visits.html']})).json();assert.deepEqual(second.pages.map(x=>x.path),['visits.html']);
});
test('successful private batches do not alter owner data; existing publication remains separately approved and does not receive private probe',{timeout:30000},async t=>{
 const {id,call,input,runtime}=await owner(t),prior=await runtime.getOperations('owner',id);
 const response=await call('/projects/'+id+'/publication/preview',{...input,paths:['index.html','contact.html']});assert.equal(response.status,200);
 const post=await runtime.getOperations('owner',id);assert(post.administration.asOf>=prior.administration.asOf);assert.deepEqual(post,{...prior,administration:administrationDashboard(prior,post.administration.asOf)});
 const published=await call('/projects/'+id+'/publication',{...input,action:'publish',approved:true});assert.equal(published.status,200,await published.clone().text());
 const html=await(await call('/sites/'+id+'/contact.html')).text();assert(!html.includes('qualityVersion:1'));assert(html.includes('XSUS publication usability'));assert.match(html,/button type="submit">/);
});
