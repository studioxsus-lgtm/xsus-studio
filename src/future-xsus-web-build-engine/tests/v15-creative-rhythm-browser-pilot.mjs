import assert from 'node:assert/strict';import {mkdtemp,rm,mkdir,writeFile} from 'node:fs/promises';import {join,dirname} from 'node:path';import {tmpdir} from 'node:os';import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {createAdmission} from '../admission.mjs';import {generateFromPrompt} from '../intelligence.mjs';import {importArchive} from '../archive-import.mjs';import {cases,prompt,interactivePrompt,transport} from './fixtures/v15-creative-rhythm-fixtures.mjs';
const directory=await mkdtemp(join(tmpdir(),'xs-v156-browser-')),runtime=await createPersistentRuntime({directory:join(directory,'db'),verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt({...input,selectVisualVariant:undefined,colorSeed:'same-color',typographySeed:'same-type',imageSeed:'same-image',componentSeed:'same-component',animationSeed:'same-motion',depthSeed:'same-depth',brandSeed:'same-brand'},transport)});
const {server}=createPersistentGateway({runtime,admission:createAdmission({maxRssBytes:1024*1024*1024})});await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const spec=process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}:{executablePath:await (await import('@sparticuz/chromium')).default.executablePath(),args:(await import('@sparticuz/chromium')).default.args};const browser=await chromium.launch({...spec,headless:true});
const counts={projects:0,publicViews:0,offlineViews:0,geometries:0,functions:0,privateBehavior:0,withdrawn:0};
try{
 for(const [language,c] of Object.entries(cases)){
  const large={};
  for(const kind of ['hero','feature','interactive']){
   const p=kind==='interactive'?interactivePrompt(language):prompt(language,{focus:kind}),id=(await runtime.generate('owner',{name:'QA Creative '+language,prompt:p,language})).job.id,files=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,files,0);
   const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},check=await runtime.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check.issues));const release=await runtime.mutatePublication('owner',id,{...opts,action:'publish',approved:true}),root=origin+'/sites/'+id+'/';
   const exportDir=join(directory,language+'-'+kind);for(const [path,source] of Object.entries(files)){const target=join(exportDir,path);await mkdir(dirname(target),{recursive:true});await writeFile(target,source)}
   const ctx=await browser.newContext({reducedMotion:'reduce'}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e.message)));await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(root)?r.continue():r.abort());
   const target=kind==='interactive'?c.interactive.path:'index.html';
   for(const width of [390,768,1280]){
    await page.setViewportSize({width,height:900});
    for(const mode of ['public','offline']){
     if(mode==='public')assert.equal((await page.goto(root+'index.html')).status(),200);else await page.goto(pathToFileURL(join(exportDir,'index.html')).href);
     assert.equal(await page.locator('html').getAttribute('lang'),language);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2),'page horizontal overflow');
     counts[mode+'Views']++;
     const geometry=await page.locator('main>section.xs-v156-rhythm').evaluateAll(nodes=>nodes.map(e=>{const s=getComputedStyle(e),b=e.getBoundingClientRect(),h=e.querySelector('h2'),hb=h.getBoundingClientRect();return {width:b.width,height:b.height,main:e.parentElement.clientWidth,title:h.textContent,size:parseFloat(getComputedStyle(h).fontSize),cols:s.gridTemplateColumns.split(' ').map(parseFloat),focus:e.classList.contains('xs-v156-focus'),overflow:e.scrollWidth>e.clientWidth+2||hb.right>b.right+2||hb.left<b.left-2}}));
     assert(geometry.length);assert.equal(geometry.filter(x=>x.focus).length,1);assert(!geometry.some(x=>x.overflow),JSON.stringify(geometry));counts.geometries+=geometry.length;
     if(kind!=='interactive'&&width===1280&&mode==='public'){
      large[kind]=geometry;assert.equal(geometry.find(x=>x.focus).title,kind==='hero'?c.heading:c.section);
      if(kind==='hero'&&language==='en'&&process.env.QA_SCREENSHOT_DIR)await page.screenshot({path:join(process.env.QA_SCREENSHOT_DIR,'hero.png'),fullPage:true});
      if(kind==='feature'&&language==='en'&&process.env.QA_SCREENSHOT_DIR)await page.screenshot({path:join(process.env.QA_SCREENSHOT_DIR,'feature.png'),fullPage:true});
     }
     if(kind!=='interactive'){
      const input=page.locator('[data-xs-program-input]');await input.nth(0).fill('4');await input.nth(1).fill('5');const actual=await page.locator('[data-xs-program-output]').allTextContents();assert.deepEqual(actual.map(Number),[20,25]);counts.functions+=2;
     }else{
      const faq=page.locator('[data-xs-component="faq"] details').first();await faq.locator('summary').click();assert.equal(await faq.getAttribute('open'),'');await faq.locator('summary').click();assert.equal(await faq.getAttribute('open'),null);counts.functions+=2;
      if(mode==='public')await page.goto(root+target);else await page.goto(pathToFileURL(join(exportDir,target)).href);counts[mode+'Views']++;
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2));const box=page.locator('.xs-config-panel'),f=box.locator('input'),out=box.locator('output');await f.nth(0).click();await f.nth(1).click();assert.equal(await out.textContent(),((c.interactive.baseMinor+c.interactive.prices[0]+c.interactive.prices[1])/100).toFixed(2)+' EUR');await box.locator('[data-xs-config-reset]').click();assert.equal(await box.locator('[data-xs-config-count]').textContent(),'0');counts.functions+=2;
     }
    }
    const privatePage=(await runtime.previewPublication('owner',id,{...opts,expectedRelease:release.release,paths:[target]})).pages[0];await page.goto('about:blank');
    const behavior=await page.evaluate(html=>new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('private behavior timeout')),8000);addEventListener('message',e=>{if(/^xsus-behavior-v[123]$/.test(e.data?.type??'')){clearTimeout(timeout);resolve(e.data)}},{once:false});const f=document.createElement('iframe');f.sandbox='allow-scripts';f.srcdoc=html;document.body.appendChild(f)}),privatePage.html);assert.equal(behavior.failed,0);assert.equal(behavior.passed,behavior.caseCount);counts.privateBehavior+=behavior.passed;
   }
   assert.deepEqual(errors,[]);await ctx.close();await runtime.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});for(const path of Object.keys(files).filter(p=>p.endsWith('.html'))){assert.equal((await fetch(root+path)).status,404);counts.withdrawn++}
   counts.projects++;console.log('PASS',language,kind,JSON.stringify(counts));
  }
  assert(large.hero[0].width/large.hero[0].main>large.feature[0].width/large.feature[0].main+.05,JSON.stringify(large));assert(large.feature[1].width/large.feature[1].main>large.hero[1].width/large.hero[1].main+.05,JSON.stringify(large));assert(large.hero[0].size>large.feature[0].size+1,JSON.stringify(large));assert(large.feature[1].size>large.hero[1].size+1,JSON.stringify(large));console.log('GEOMETRY',language,JSON.stringify(large));
 }
 console.log('XSUS_V156_BROWSER '+JSON.stringify(counts));
}finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})}
