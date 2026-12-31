import assert from 'node:assert/strict';import {mkdtemp,rm,mkdir,writeFile} from 'node:fs/promises';import {join,dirname} from 'node:path';import {pathToFileURL} from 'node:url';import {tmpdir} from 'node:os';
import {chromium} from 'playwright-core';import pack from '@sparticuz/chromium';import {generateFromPrompt} from '../intelligence.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {importArchive} from '../archive-import.mjs';import {programState,programScriptV3} from '../program-source.mjs';import {cases,prompt,expected,vectors,transport} from './fixtures/v18-piecewise-code-fixtures.mjs';
const main=process.env.XSUS_MAIN_DIR;if(!main)throw Error('Set XSUS_MAIN_DIR');
const ui=await import(pathToFileURL(join(main,'assets/js/xsus-web/workspace/program-preview-runtime.mjs')).href);assert.equal(ui.programScriptV3,programScriptV3);
const dir=await mkdtemp(join(tmpdir(),'xs-v183-browser-')),runtime=await createPersistentRuntime({directory:join(dir,'db'),verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport)});
const {server}=createPersistentGateway({runtime});await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:['--no-sandbox','--disable-dev-shm-usage'],headless:true});const counts={projects:0,publicViews:0,offlineViews:0,results:0,invalid:0,withdrawn:0,sourceParity:0};
try{for(const l of Object.keys(cases))for(const variant of [0,1]){
 const c=cases[l],id=(await runtime.generate('owner',{name:'QA piecewise code '+l,language:l,prompt:prompt(l,variant)})).job.id,files=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,files,0);
 const rec=programState(files,c.path).records[0];assert.equal(ui.compileProgramArtifact([rec]),files['xs-program.js']);counts.sourceParity++;
 const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};assert((await runtime.checkPublication('owner',id,opts)).ready);const release=await runtime.mutatePublication('owner',id,{...opts,action:'publish',approved:true}),root=origin+'/sites/'+id+'/';
 const exportDir=join(dir,l+'-'+variant);for(const [path,source] of Object.entries(files)){const target=join(exportDir,path);await mkdir(dirname(target),{recursive:true});await writeFile(target,source)}
 const ctx=await browser.newContext({reducedMotion:'reduce'}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e.message)));await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(root)?r.continue():r.abort());
 for(const width of [390,768,1280]){await page.setViewportSize({width,height:900});
  assert.equal((await page.goto(root+'index.html')).status(),200);counts.publicViews++;
  assert.equal((await page.goto(root+c.path)).status(),200);counts.publicViews++;
  for(const kind of ['public','offline']){if(kind==='offline'){await page.goto(pathToFileURL(join(exportDir,c.path)).href);counts.offlineViews++}
   assert.equal(await page.locator('html').getAttribute('lang'),l);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2));
   const field=k=>page.locator('[data-xs-program-input='+k+']'),out=k=>page.locator('[data-xs-program-output='+k+']');
   for(const [a,b] of vectors){await field(rec.graph.inputs[0].key).fill(String(a));await field(rec.graph.inputs[1].key).fill(String(b));for(const [i,n] of rec.graph.outputs.entries()){assert.equal(Number(await out(n.key).textContent()),expected(a,b,variant)[i]);counts.results++}}
   for(const bad of ['','101']){await field(rec.graph.inputs[0].key).fill(bad);for(const n of rec.graph.outputs)assert.equal(await out(n.key).textContent(),await page.locator('.xs-program').getAttribute('data-xs-program-empty'));counts.invalid++}
  }
 }
 assert(!errors.length,JSON.stringify(errors));await ctx.close();await runtime.mutatePublication('owner',id,{action:'unpublish',expectedRelease:release.release});for(const path of Object.keys(files).filter(p=>p.endsWith('.html'))){assert.equal((await fetch(root+path)).status,404);counts.withdrawn++}counts.projects++;console.log('PASS',l,variant,JSON.stringify(counts))
}console.log('V183_PIECEWISE_CODE_BROWSER',JSON.stringify(counts))}
finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(dir,{force:true,recursive:true})}
