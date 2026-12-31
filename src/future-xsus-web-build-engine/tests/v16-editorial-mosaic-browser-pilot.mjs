import assert from 'node:assert/strict';import {mkdtemp,rm,mkdir,writeFile} from 'node:fs/promises';import {join,dirname} from 'node:path';import {tmpdir} from 'node:os';import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {createAdmission} from '../admission.mjs';import {generateFromPrompt} from '../intelligence.mjs';import {importArchive} from '../archive-import.mjs';import {cases,prompt,transport} from './fixtures/v16-editorial-mosaic-fixtures.mjs';
const directory=await mkdtemp(join(tmpdir(),'xs-v167-browser-')),runtime=await createPersistentRuntime({directory:join(directory,'db'),verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt({...input,selectVisualVariant:undefined,colorSeed:'same-color',typographySeed:'same-type',imageSeed:'same-image',componentSeed:'same-component',animationSeed:'same-motion',depthSeed:'same-depth',brandSeed:'same-brand'},transport)});
const {server}=createPersistentGateway({runtime,admission:createAdmission({maxRssBytes:1024*1024*1024})});await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const spec=process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}:{executablePath:await (await import('@sparticuz/chromium')).default.executablePath(),args:(await import('@sparticuz/chromium')).default.args};const browser=await chromium.launch({...spec,headless:true});
const counts={projects:0,publicViews:0,offlineViews:0,geometries:0,functions:0,privateBehavior:0,withdrawn:0};
try{
 for(const [language,c] of Object.entries(cases)){
  const large=[];
  for(const shortLead of [false,true]){
   const p=prompt(language,{shortLead}),id=(await runtime.generate('owner',{name:'QA Creative '+language,prompt:p,language})).job.id,files=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,files,0);
   const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},check=await runtime.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check.issues));const release=await runtime.mutatePublication('owner',id,{...opts,action:'publish',approved:true}),root=origin+'/sites/'+id+'/';
   const exportDir=join(directory,language+'-'+shortLead);for(const [path,source] of Object.entries(files)){const target=join(exportDir,path);await mkdir(dirname(target),{recursive:true});await writeFile(target,source)}
   const ctx=await browser.newContext({reducedMotion:'reduce'}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e.message)));await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(root)?r.continue():r.abort());
   const other=Object.keys(files).find(p=>p.endsWith('.html')&&p!=='index.html');
   for(const width of [390,768,1280]){
    await page.setViewportSize({width,height:900});
    for(const mode of ['public','offline']){
     if(mode==='public')assert.equal((await page.goto(root+'index.html')).status(),200);else await page.goto(pathToFileURL(join(exportDir,'index.html')).href);
     assert.equal(await page.locator('html').getAttribute('lang'),language);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2),'page horizontal overflow');counts[mode+'Views']++;
     const geom=await page.locator('main>section:is(.xs-v167-lead,.xs-v167-note-a,.xs-v167-note-b)').evaluateAll(els=>els.map(e=>{const b=e.getBoundingClientRect(),h=e.querySelector('h2'),hb=h.getBoundingClientRect(),s=getComputedStyle(e);return {title:h.textContent,x:b.x,y:b.y,w:b.width,h:b.height,right:b.right,bottom:b.bottom,main:e.parentElement.clientWidth,span:s.gridRow,cols:s.gridColumn,size:parseFloat(getComputedStyle(h).fontSize),overflow:e.scrollWidth>e.clientWidth+2||hb.right>b.right+2||hb.left<b.left-2}}));
     assert.equal(geom.length,3);assert.deepEqual(geom.map(x=>x.title),c.titles);assert(!geom.some(x=>x.overflow),JSON.stringify(geom));const [lead,a,b]=geom;
     if(width>=1100){assert(Math.abs(lead.y-a.y)<=2&&lead.right<a.x&&Math.abs(a.x-b.x)<=2&&a.bottom<b.y&&Math.abs(lead.bottom-b.bottom)<=2,JSON.stringify(geom));assert(lead.size>a.size,JSON.stringify(geom));if(mode==='public'){large.push(lead.w/lead.main);if(language==='en'&&process.env.QA_SCREENSHOT_DIR)await page.screenshot({path:join(process.env.QA_SCREENSHOT_DIR,'mosaic-'+shortLead+'.png'),fullPage:true})}}
     else assert(lead.bottom<=a.y+2&&a.bottom<=b.y+2,JSON.stringify(geom));
     counts.geometries+=3;
     const inputs=page.locator('[data-xs-program-input]');await inputs.nth(0).fill('4');await inputs.nth(1).fill('5');assert.deepEqual((await page.locator('[data-xs-program-output]').allTextContents()).map(Number),[20,25]);counts.functions+=2;
     if(mode==='public')assert.equal((await page.goto(root+other)).status(),200);else await page.goto(pathToFileURL(join(exportDir,other)).href);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2));assert.equal(await page.locator('.xs-v167-lead').count(),0);counts[mode+'Views']++;
    }
    const privatePage=(await runtime.previewPublication('owner',id,{...opts,expectedRelease:release.release,paths:['index.html']})).pages[0];await page.goto('about:blank');const behavior=await page.evaluate(html=>new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('private behavior timeout')),8000);addEventListener('message',e=>{if(/^xsus-behavior-v[123]$/.test(e.data?.type??'')){clearTimeout(timeout);resolve(e.data)}},{once:false});const f=document.createElement('iframe');f.sandbox='allow-scripts';f.srcdoc=html;document.body.appendChild(f)}),privatePage.html);assert.equal(behavior.failed,0);assert.equal(behavior.passed,behavior.caseCount);counts.privateBehavior+=behavior.passed;
   }
   assert.deepEqual(errors,[]);await ctx.close();await runtime.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});for(const path of Object.keys(files).filter(p=>p.endsWith('.html'))){assert.equal((await fetch(root+path)).status,404);counts.withdrawn++}
   counts.projects++;console.log('PASS',language,shortLead,JSON.stringify(counts));
  }
  assert(large[0]>large[1]+.09,JSON.stringify(large));console.log('GEOMETRY',language,JSON.stringify(large));
 }
 console.log('XSUS_V167_BROWSER '+JSON.stringify(counts));
}finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})}
