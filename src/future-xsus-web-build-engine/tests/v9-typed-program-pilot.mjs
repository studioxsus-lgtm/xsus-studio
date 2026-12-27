// Real Chromium, isolated engine HTTP and private/public/exported source. The
// semantic/strategic transport is a controlled fixture; all source compilation,
// persistence, publication, CSP and calculations run through the real engine.
import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {chromium} from 'playwright-core';import chromiumBinary from '@sparticuz/chromium';
import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {importArchive} from '../archive-import.mjs';import {generateFromPrompt} from '../intelligence.mjs';import {cases,transport} from './fixtures/v9-typed-program-fixtures.mjs';
const dir=await mkdtemp(join(tmpdir(),'xsus-typed-v9-')),runtime=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport)}),{server}=createPersistentGateway({runtime});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({executablePath:await chromiumBinary.executablePath(),args:chromiumBinary.args,headless:true}),results=[];
try{
 for(const [language,c] of Object.entries(cases)){
  const id=(await runtime.generate('owner',{name:'QA typed '+language,language,prompt:c.prompt})).job.id,files=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,files,0);
  const memory=(await runtime.getVersion('owner',id,1)).memory;assert(memory.analysis.engineeringPlan.sourceMatches);assert(memory.analysis.programs.programs[0].inputs[1].domain.kind==='choice');
  const options={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};assert((await runtime.checkPublication('owner',id,options)).ready);
  const base=origin+'/sites/'+id+'/';assert.equal((await fetch(base+'index.html')).status,404);
  const release=await runtime.mutatePublication('owner',id,{...options,action:'publish',approved:true});
  const evidence=[];
  for(const width of [390,768,1280]){
   const page=await browser.newPage({viewport:{width,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
   const response=await page.goto(base+'index.html');assert.equal(response.status(),200);
   const fields=c.keys.map(k=>page.locator('[data-xs-program-input="'+k+'"]')),out=page.locator('[data-xs-program-output]'),empty=await page.locator('[data-xs-program]').getAttribute('data-xs-program-empty');
   const verify=async(expected)=>assert.deepEqual(await out.allTextContents(),expected);
   await verify([empty,empty]);await fields[0].fill('3');await fields[1].selectOption('20');await fields[2].fill('2.5');await verify(['60','62.5']);
   await fields[1].selectOption('10');await verify(['30','32.5']);await fields[0].fill('1.5');await verify([empty,empty]);await fields[0].fill('31');await verify([empty,empty]);await fields[0].fill('30');await verify(['300','302.5']);await fields[2].fill('51');await verify([empty,empty]);await fields[2].fill('50');await verify(['300','350']);
   const geometry=await page.evaluate(()=>({w:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,selectHeight:document.querySelector('select[data-xs-program-input]').getBoundingClientRect().height}));assert(geometry.scroll<=geometry.w+2,JSON.stringify(geometry));assert(geometry.selectHeight>=44);
   assert.equal(errors.length,0,errors.join(';'));evidence.push({width,tests:8,geometry});await page.close();
  }
  await runtime.mutatePublication('owner',id,{...options,expectedRelease:release.release,action:'unpublish'});assert.equal((await fetch(base+'index.html')).status,404);
  results.push({language,evidence,withdrawn:true});
 }
 console.log(JSON.stringify(results,null,2))
}finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})}
