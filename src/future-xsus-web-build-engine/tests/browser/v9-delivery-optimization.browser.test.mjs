import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';import {randomUUID} from 'node:crypto';import {request} from 'node:http';import {brotliDecompressSync} from 'node:zlib';
import {createPersistentRuntime} from '../../persistent-runtime.mjs';import {createPersistentGateway} from '../../persistent-gateway.mjs';import {generateUnifiedProject} from '../../pipeline.mjs';import {orderScript} from '../../order-form.mjs';
test('authenticated optimization report, real private preview and negotiated HTTP public delivery',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'qa-v910-'));
 const pages=['index','menu','contact'].map(p=>({path:p+'.html',title:p,sections:[{kind:'hero',title:p},...(p==='menu'?[{kind:'features',title:'Items',items:[{title:'One',body:'First'},{title:'Two',body:'Second'}]}]:[])]}));
 const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:async()=>({status:'draft',publicationAuthorized:false,result:{project:generateUnifiedProject({name:'QA Restaurant',pages,language:'sq',design:{visualProfile:'restaurant'}})}})});const {server}=createPersistentGateway({runtime});await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{recursive:true,force:true})});
 const id=(await runtime.generate('owner',{name:'QA restaurant',prompt:'Krijo restorant'})).job.id;
 await runtime.mutateOperations('owner',id,{action:'catalog.create',payload:{name:'QA Pizza',description:'QA',priceMinor:550,currency:'EUR',stock:4},sourceRevision:0,expectedRevision:0,requestId:randomUUID()});
 const options={sourceRevision:0,operationsRevision:1,expectedRelease:null,includeCatalog:true,includeOrders:true,indexable:false},url=origin+'/projects/'+id+'/publication',post=(path,body,token='owner')=>fetch(url+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)});
 assert.equal((await post('/check',options,'other')).status,404);const check=await post('/check',options);assert.equal(check.status,200);const j=await check.json();assert(j.ready);assert(j.deliveryOptimization.savedBytes>10000);assert.equal(j.deliveryOptimization.afterBytes,j.publicHtmlBytes);
 assert.equal((await fetch(origin+'/sites/'+id+'/index.html')).status,404);
 const preview=await (await post('/preview',{...options,path:'index.html'})).json();assert(!preview.html.includes(orderScript));assert.equal(preview.publicAccess,false);
 const p=await post('',{...options,action:'publish',approved:true});assert.equal(p.status,200,await p.clone().text());const release=await p.json();
 for(const path of pages.map(p=>p.path)){
  const result=await new Promise((resolve,reject)=>{const req=request(origin+'/sites/'+id+'/'+path,{headers:{'Accept-Encoding':'br'}},res=>{const chunks=[];res.on('data',x=>chunks.push(x));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks)}))});req.on('error',reject);req.end()});
  assert.equal(result.status,200);assert.equal(result.headers['content-encoding'],'br');const html=brotliDecompressSync(result.body).toString();assert.equal(html.includes(orderScript),path==='menu.html');assert.equal(result.headers['x-xsus-release'],release.release);assert.equal(Number(result.headers['content-length']),result.body.length);
  assert.equal(Buffer.byteLength(html),j.deliveryOptimization.pages.find(p=>p.path===path).afterBytes);
 }
 await post('',{action:'unpublish',expectedRelease:release.release});assert.equal((await fetch(origin+'/sites/'+id+'/index.html')).status,404);
});
