// Actual Chromium + HTTP, verified generated source and exported JS.
// Separate temporary storage; upstream core transport is a controlled fixture.
import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {createServer} from 'node:http';
import {chromium} from 'playwright-core';import pack from '@sparticuz/chromium';
import {generateFromPrompt} from '../intelligence.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {createAdmission} from '../admission.mjs';import {importArchive} from '../archive-import.mjs';import {programState} from '../program-source.mjs';
import {cases,prompt,transport} from './fixtures/v14-natural-business-edit-fixtures.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {randomUUID} from 'node:crypto';
const dir=await mkdtemp(join(tmpdir(),'xs-v147-')),exports=new Map(),runtime=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:input=>createCoreRegeneration({transport,name:'QA V14.7',language:input.language})({...input,revision:input.expectedRevision})}),{server}=createPersistentGateway({runtime,admission:createAdmission({maxRssBytes:1024*1024*1024})});
const exportServer=createServer((req,res)=>{const [,id,...parts]=req.url.split('/'),path=parts.join('/'),files=exports.get(id);if(!files||!Object.hasOwn(files,path)){res.writeHead(404);res.end();return}const mime=path.endsWith('.html')?'text/html; charset=utf-8':path.endsWith('.css')?'text/css; charset=utf-8':path.endsWith('.js')?'application/javascript; charset=utf-8':'application/octet-stream';res.writeHead(200,{'Content-Type':mime});res.end(files[path])});
await Promise.all([new Promise(r=>server.listen(0,'127.0.0.1',r)),new Promise(r=>exportServer.listen(0,'127.0.0.1',r))]);
const origin='http://127.0.0.1:'+server.address().port,exportOrigin='http://127.0.0.1:'+exportServer.address().port,browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true}),ctx=await browser.newContext({reducedMotion:'reduce'}),page=await ctx.newPage(),errors=[];
await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(origin+'/sites/')||r.request().url().startsWith(exportOrigin+'/')?r.continue():r.abort());page.on('pageerror',e=>errors.push(String(e.message)));
let views=0,calculations=0,withdrawn=0;
const close=s=>new Promise(r=>{s.close(r);s.closeAllConnections()});
try{
 for(const [language,c] of Object.entries(cases)){
  const id=(await runtime.generate('owner',{name:'QA V14.7 '+language,language,prompt:prompt(c)})).job.id,files=importArchive((await runtime.download('owner',id)).archive).files;
  const graph=programState(files,c.path).records[0].graph;assert.equal(graph.inputs.length,4);assert.equal(graph.outputs.length,c.results.length);
  await runtime.saveVersion('owner',id,files,0);
  const collection=(await runtime.getCollections('owner',id)).collections[0];
  await runtime.mutateCollections('owner',id,{action:'create',collectionId:collection.id,sourceRevision:1,expectedRevision:0,requestId:randomUUID(),payload:{values:c.values}});
  const original=await runtime.getCollections('owner',id);
  const proposal=await runtime.proposeVersion('owner',id,{prompt:c.command,language,expectedRevision:1,files,executionAllowed:false});
  assert(proposal.qualityVerification.staticPassed);
  const quality=await runtime.previewProposalQuality('owner',id,{proposalId:proposal.proposalId,sourceRevision:1,paths:proposal.qualityVerification.pages,files:proposal.files});
  await runtime.saveVersion('owner',id,proposal.files,1,proposal.proposalId,quality.qualityReceipt);
  assert.deepEqual(await runtime.getCollections('owner',id),{...original,sourceRevision:2});
  exports.set(id,files);exports.set(id+'-new',proposal.files);
  const options={sourceRevision:2,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},proof=await runtime.checkPublication('owner',id,options);assert(proof.ready,JSON.stringify(proof.issues));
  const pubBase=origin+'/sites/'+id+'/';assert.equal((await fetch(pubBase+c.path)).status,404);
  const release=await runtime.mutatePublication('owner',id,{...options,action:'publish',approved:true});
  for(const [type,base] of [['runtime',pubBase],['new export',exportOrigin+'/'+id+'-new/'],['old export',exportOrigin+'/'+id+'/']])for(const width of [390,768,1280]){
   await page.setViewportSize({width,height:900});
   for(const path of ['index.html',c.path]){
    assert.equal((await page.goto(base+path))?.status(),200);assert.equal(await page.locator('html').getAttribute('lang'),language);assert(!(await page.content()).includes(c.values.email));assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2));views++;
   }
   const fields=graph.inputs.map(f=>page.locator('[data-xs-program-input='+f.key+']')),results=graph.outputs.map(o=>page.locator('[data-xs-program-output='+o.key+']')),empty=await page.locator('[data-xs-program]').getAttribute('data-xs-program-empty');
   for(const result of results){assert.equal(await result.textContent(),empty);calculations++}
   for(const [i,vector] of c.vectors.entries()){
    for(const [j,value] of vector.entries())await fields[j].fill(String(value));
    for(const [j,result] of results.entries()){assert.equal(Number(await result.textContent()),(type==='old export'?c.expected:c.edited)[i][j]);calculations++}
   }
   await page.locator('[data-xs-program-input='+c.invalid[0]+']').fill(c.invalid[1]);
   for(const result of results){assert.equal(await result.textContent(),empty);calculations++}

  }
  await runtime.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});
  for(const p of ['index.html',c.path]){assert.equal((await fetch(pubBase+p)).status,404);withdrawn++}
  assert.deepEqual((await runtime.getVersion('owner',id,1)).files,files);console.log('PASS',language,views,calculations,withdrawn);
 }
 assert.equal(views,54);assert.equal(calculations,1008);assert.equal(withdrawn,6);assert.deepEqual(errors,[]);console.log(JSON.stringify({views,calculations,withdrawn,errors:errors.length}));
}finally{await ctx.close();await browser.close();await Promise.all([close(server),close(exportServer)]);await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})}
