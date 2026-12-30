// Actual Chromium + HTTP, verified generated source and exported JS.
// Separate temporary storage; upstream core transport is a controlled fixture.
import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {createServer} from 'node:http';
import {chromium} from 'playwright-core';import pack from '@sparticuz/chromium';
import {generateFromPrompt} from '../intelligence.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {createAdmission} from '../admission.mjs';import {importArchive} from '../archive-import.mjs';import {programState} from '../program-source.mjs';
import {cases,prompt,transport} from './fixtures/v14-natural-handoff-fixtures.mjs';
const dir=await mkdtemp(join(tmpdir(),'xs-v144-')),exports=new Map(),runtime=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport)}),{server}=createPersistentGateway({runtime,admission:createAdmission({maxRssBytes:1024*1024*1024})});
const exportServer=createServer((req,res)=>{const [,id,...parts]=req.url.split('/'),path=parts.join('/'),files=exports.get(id);if(!files||!Object.hasOwn(files,path)){res.writeHead(404);res.end();return}const mime=path.endsWith('.html')?'text/html; charset=utf-8':path.endsWith('.css')?'text/css; charset=utf-8':path.endsWith('.js')?'application/javascript; charset=utf-8':'application/octet-stream';res.writeHead(200,{'Content-Type':mime});res.end(files[path])});
await Promise.all([new Promise(r=>server.listen(0,'127.0.0.1',r)),new Promise(r=>exportServer.listen(0,'127.0.0.1',r))]);
const origin='http://127.0.0.1:'+server.address().port,exportOrigin='http://127.0.0.1:'+exportServer.address().port,browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true}),ctx=await browser.newContext({reducedMotion:'reduce'}),page=await ctx.newPage(),errors=[];
await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(origin+'/sites/')||r.request().url().startsWith(exportOrigin+'/')?r.continue():r.abort());page.on('pageerror',e=>errors.push(String(e.message)));
let views=0,calculations=0,transfers=0,refusals=0,withdrawn=0;
const close=s=>new Promise(r=>{s.close(r);s.closeAllConnections()});
try{
 for(const [language,c] of Object.entries(cases)){
  const id=(await runtime.generate('owner',{name:'QA V14.4 '+language,language,prompt:prompt(c)})).job.id,files=importArchive((await runtime.download('owner',id)).archive).files;
  const src=programState(files,'index.html').records[0].graph,dst=programState(files,c.path).records[0].graph;assert.equal(src.link.binding,dst.link.binding);
  exports.set(id,files);await runtime.saveVersion('owner',id,files,0);
  const options={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},proof=await runtime.checkPublication('owner',id,options);assert(proof.ready,JSON.stringify(proof.issues));
  const pubBase=origin+'/sites/'+id+'/';assert.equal((await fetch(pubBase+c.path)).status,404);
  const release=await runtime.mutatePublication('owner',id,{...options,action:'publish',approved:true});
  for(const [type,base] of [['runtime',pubBase],['export',exportOrigin+'/'+id+'/']])for(const width of [390,768,1280]){
   await page.setViewportSize({width,height:900});
   const nav=async path=>{assert.equal((await page.goto(base+path))?.status(),200);assert.equal(await page.locator('html').getAttribute('lang'),language);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2));views++};
   const field=k=>page.locator('[data-xs-program-input='+k+']'),result=k=>page.locator('[data-xs-program-output='+k+']'),go=page.locator('.xs-program-transfer-go');
   let lastHash;
   for(const v of c.vectors){
    await nav('index.html');assert(!(await go.isVisible()));refusals++;
    for(const [j,key] of c.sourceFields.entries())await field(key).fill(String(v.source[j]));
    for(const [j,o] of src.outputs.entries()){assert.equal(Number(await result(o.key).textContent()),v.outputs[j]);calculations++}
    assert(await go.isVisible());const href=await go.getAttribute('href'),u=new URL(href,base+'index.html');assert.equal(u.href.split('#')[0],base+c.path);
    const params=new URLSearchParams(u.hash.slice(1));assert.equal(params.size,3);assert.equal(params.get('xsus-transfer'),src.link.binding);
    for(const [j,key] of c.destFields.slice(0,2).entries())assert.equal(Number(params.get(key)),v.copied[j]);
    await Promise.all([page.waitForURL(u.href),go.click()]);views++;transfers++;lastHash=u.hash;
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2));
    for(const [j,key] of c.destFields.slice(0,2).entries()){assert.equal(Number(await field(key).inputValue()),v.copied[j]);calculations++}
    await field(c.destFields[2]).fill(String(v.manual));
    for(const [j,o] of dst.outputs.entries()){assert.equal(Number(await result(o.key).textContent()),v.final[j]);calculations++}
   }
   await nav('index.html');for(const [j,key] of c.sourceFields.entries())await field(key).fill(String(c.vectors[0].source[j]));
   await field(c.invalid[0]).fill(c.invalid[1]);assert(!(await go.isVisible()));refusals++;
   const broken=new URLSearchParams(lastHash.slice(1));broken.set(c.destFields[1],'999999');
   await nav(c.path+'#'+broken.toString());for(const k of c.destFields.slice(0,2))assert.equal(await field(k).inputValue(),'');refusals++;
   broken.set(c.destFields[1],'1');broken.set('xsus-transfer','00000000-0000-0000-0000-000000000000');
   await page.goto(base+'index.html');await nav(c.path+'#'+broken.toString());for(const k of c.destFields.slice(0,2))assert.equal(await field(k).inputValue(),'');refusals++;

  }
  await runtime.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});
  for(const p of ['index.html',c.path]){assert.equal((await fetch(pubBase+p)).status,404);withdrawn++}
  assert.deepEqual((await runtime.getVersion('owner',id,1)).files,files);console.log('PASS',language,views,calculations,withdrawn);
 }
 assert.equal(views,162);assert.equal(calculations,414);assert.equal(transfers,54);assert.equal(refusals,108);assert.equal(withdrawn,6);assert.deepEqual(errors,[]);console.log(JSON.stringify({views,calculations,transfers,refusals,withdrawn,errors:errors.length}));
}finally{await ctx.close();await browser.close();await Promise.all([close(server),close(exportServer)]);await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})}
