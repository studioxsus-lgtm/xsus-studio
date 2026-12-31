import assert from 'node:assert/strict';import {mkdtemp,rm,mkdir,writeFile} from 'node:fs/promises';import {join,dirname} from 'node:path';import {tmpdir} from 'node:os';import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {createAdmission} from '../admission.mjs';import {generateFromPrompt} from '../intelligence.mjs';import {importArchive} from '../archive-import.mjs';import {cases,prompt,transport} from './fixtures/v17-adaptive-workbench-fixtures.mjs';
const directory=await mkdtemp(join(tmpdir(),'xs-v177-browser-')),runtime=await createPersistentRuntime({directory:join(directory,'db'),verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt({...input,selectVisualVariant:undefined,colorSeed:'same-color',typographySeed:'same-type',imageSeed:'same-image',componentSeed:'same-component',animationSeed:'same-motion',depthSeed:'same-depth',brandSeed:'same-brand'},transport)});
const {server}=createPersistentGateway({runtime,admission:createAdmission({maxRssBytes:1024*1024*1024})});await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const spec=process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}:{executablePath:await (await import('@sparticuz/chromium')).default.executablePath(),args:(await import('@sparticuz/chromium')).default.args};const browser=await chromium.launch({...spec,headless:true});
const counts={projects:0,publicViews:0,offlineViews:0,geometries:0,functions:0,invalid:0,privateBehavior:0,withdrawn:0};
try{
 for(const language of Object.keys(cases)){
  const id=(await runtime.generate('owner',{name:'QA Creative Workbench '+language,prompt:prompt(language),language})).job.id,files=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,files,0);
  const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},check=await runtime.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check.issues));const release=await runtime.mutatePublication('owner',id,{...opts,action:'publish',approved:true}),root=origin+'/sites/'+id+'/';
  const exportDir=join(directory,language);for(const [path,source] of Object.entries(files)){const target=join(exportDir,path);await mkdir(dirname(target),{recursive:true});await writeFile(target,source)}
  const ctx=await browser.newContext({reducedMotion:'reduce'}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e.message)));await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(root)?r.continue():r.abort());
  const paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort((a,b)=>a==='index.html'?-1:b==='index.html'?1:a.localeCompare(b));assert.equal(paths.length,2);
  for(const width of [320,390,768,1280]){
   await page.setViewportSize({width,height:900});
   for(const mode of ['public','offline'])for(const [i,path] of paths.entries()){
    if(mode==='public')assert.equal((await page.goto(root+path)).status(),200);else await page.goto(pathToFileURL(join(exportDir,path)).href);
    assert.equal(await page.locator('html').getAttribute('lang'),language);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2),'page horizontal overflow');counts[mode+'Views']++;
    const geom=await page.locator('.xs-program').evaluate(e=>{const box=x=>{const b=x.getBoundingClientRect();return {x:b.x,y:b.y,w:b.width,h:b.height,right:b.right,bottom:b.bottom,overflow:x.scrollWidth>x.clientWidth+2}},a=e.querySelector('.xs-program-inputs'),b=e.querySelector('.xs-program-results');return {parent:box(e),inputs:box(a),results:box(b),columns:getComputedStyle(a).gridTemplateColumns,outputSize:parseFloat(getComputedStyle(b.querySelector('output')).fontSize),targetHeights:[...a.querySelectorAll('input,select')].map(e=>e.getBoundingClientRect().height),bodyClass:document.body.className}});
    assert(geom.bodyClass.includes('xs-v177-workbench'));assert(![geom.parent,geom.inputs,geom.results].some(x=>x.overflow),JSON.stringify(geom));assert(geom.targetHeights.every(v=>v>=44));
    if(width>=1024){assert(Math.abs(geom.inputs.y-geom.results.y)<=2&&geom.inputs.right<geom.results.x,JSON.stringify(geom));assert.equal(geom.columns.split(' ').length,i===0?1:2);if(i===0)assert(Math.abs(geom.inputs.w-geom.results.w)<3);else assert(geom.inputs.w>geom.results.w*1.4)}
    else assert(geom.inputs.bottom<=geom.results.y+2,JSON.stringify(geom));
    counts.geometries++;
    const focusOrder=await page.locator('[data-xs-program-input]').evaluateAll(els=>els.map(x=>x.getAttribute('data-xs-program-input')));await page.locator('[data-xs-program-input]').first().focus();for(const key of focusOrder.slice(1)){await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement.getAttribute('data-xs-program-input')),key)}
    const inputs=page.locator('[data-xs-program-input]');await inputs.nth(0).fill('4');await inputs.nth(1).fill('5');if(i)await inputs.nth(2).fill('3');
    assert.deepEqual((await page.locator('[data-xs-program-output]').allTextContents()).map(Number),i?[20,3,23]:[20,25]);counts.functions+=i?3:2;
    if(width===1280&&mode==='public'&&process.env.QA_SCREENSHOT_DIR&&language==='en')await page.locator('.xs-program').screenshot({path:join(process.env.QA_SCREENSHOT_DIR,'workbench-'+i+'.png')});
    await inputs.nth(0).fill('101');assert((await page.locator('[data-xs-program-output]').allTextContents()).every(x=>!Number.isFinite(Number(x))));counts.invalid++;

   }
  }
  for(const path of paths){
   const privatePage=(await runtime.previewPublication('owner',id,{...opts,expectedRelease:release.release,paths:[path]})).pages[0];await page.goto('about:blank');const behavior=await page.evaluate(html=>new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('private behavior timeout')),8000);addEventListener('message',e=>{if(/^xsus-behavior-v[123]$/.test(e.data?.type??'')){clearTimeout(timeout);resolve(e.data)}},{once:false});const f=document.createElement('iframe');f.sandbox='allow-scripts';f.srcdoc=html;document.body.appendChild(f)}),privatePage.html);assert.equal(behavior.failed,0);assert.equal(behavior.passed,behavior.caseCount);counts.privateBehavior+=behavior.passed;
  }
  assert.deepEqual(errors,[]);await ctx.close();await runtime.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});for(const path of paths){assert.equal((await fetch(root+path)).status,404);counts.withdrawn++}
  counts.projects++;console.log('PASS',language,JSON.stringify(counts));
 }
 console.log('XSUS_V177_BROWSER '+JSON.stringify(counts));
}finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})}
