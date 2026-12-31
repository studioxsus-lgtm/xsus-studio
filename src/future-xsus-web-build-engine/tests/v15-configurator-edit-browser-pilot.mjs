import assert from 'node:assert/strict';
import {mkdtemp,rm,mkdir,writeFile} from 'node:fs/promises';
import {join,dirname} from 'node:path';import {pathToFileURL} from 'node:url';import {tmpdir} from 'node:os';
import {chromium} from 'playwright-core';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {createAdmission} from '../admission.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {edits} from './fixtures/v15-configurator-edits-fixtures.mjs';
import {componentState} from '../component-synthesis.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {importArchive} from '../archive-import.mjs';
import {cases,brief,transport} from './fixtures/v15-component-generation-fixtures.mjs';
const directory=await mkdtemp(join(tmpdir(),'xs-v157-real-'));
const rt=await createPersistentRuntime({directory:join(directory,'db'),verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:r=>createCoreRegeneration({transport,name:r.name,language:r.language})({...r,revision:r.expectedRevision})});
const {server}=createPersistentGateway({runtime:rt,admission:createAdmission({maxRssBytes:1024*1024*1024})});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const spec=process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}:{executablePath:await (await import('@sparticuz/chromium')).default.executablePath(),args:(await import('@sparticuz/chromium')).default.args};
const browser=await chromium.launch({...spec,headless:true});
const counts={projects:0,publicViews:0,offlineViews:0,privateBehavior:0,faq:0,totals:0,maxBlocks:0,resets:0,navigations:0,withdrawn:0};
try{
 for(const [language,fixture] of Object.entries(cases)){
  const c={...fixture};
  const id=(await rt.generate('owner',{name:'QA V15.7 '+language,language,prompt:brief(language)})).job.id,original=importArchive((await rt.download('owner',id)).archive).files;
  await rt.saveVersion('owner',id,original,0);
  const req={name:'QA V15.7 '+language,language,executionAllowed:false,files:original,expectedRevision:1,prompt:edits[language].join('; ')};
  const proposed=await rt.proposeVersion('owner',id,req);
  assert.deepEqual((await rt.getVersion('owner',id,1)).files,original);
  await rt.saveVersion('owner',id,proposed.files,1,proposed.proposalId);
  const files=(await rt.getVersion('owner',id,2)).files,config=componentState(files,c.path).blocks.find(b=>b.kind==='configurator').configuration;
  Object.assign(c,{baseMinor:config.base,min:config.min,max:config.max,options:config.options.map(o=>o.label),prices:config.options.map(o=>o.price)});
  assert.equal(c.baseMinor,{en:2000,sq:3000,fr:3500}[language]);
  assert.deepEqual(c.prices,{en:[225,635,125],sq:[1550,500,125],fr:[550,1435,125]}[language]);
  assert.deepEqual((await rt.getVersion('owner',id,1)).files,original);
  const opts={sourceRevision:2,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},check=await rt.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check.issues));
  const root=origin+'/sites/'+id+'/',release=await rt.mutatePublication('owner',id,{...opts,action:'publish',approved:true});
  const exportDir=join(directory,language);for(const [path,source] of Object.entries(files)){const target=join(exportDir,path);await mkdir(dirname(target),{recursive:true});await writeFile(target,source)}
  const ctx=await browser.newContext({reducedMotion:'reduce'}),page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e.message)));await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(root)?r.continue():r.abort());
  const view=async(kind)=>{assert.equal(await page.locator('html').getAttribute('lang'),language);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2));counts[kind+'Views']++};
  for(const width of [390,768,1280]){
   await page.setViewportSize({width,height:900});
   assert.equal((await page.goto(root+'index.html')).status(),200);await view('public');
   const faq=page.locator('[data-xs-component="faq"] details').first();assert.equal(await faq.count(),1);await faq.locator('summary').click();assert.equal(await faq.getAttribute('open'),'');await faq.locator('summary').click();assert.equal(await faq.getAttribute('open'),null);counts.faq+=2;
   await Promise.all([page.waitForURL(root+c.path),page.locator('.xs-named-journey-1').getByRole('link',{name:c.page,exact:true}).click()]);counts.navigations++;await view('public');
   for(const kind of ['public','offline']){
    if(kind==='offline'){await page.goto(pathToFileURL(join(exportDir,c.path)).href);await view('offline')}
    const box=page.locator('.xs-config-panel'),fields=box.locator('input'),total=box.locator('output'),count=box.locator('[data-xs-config-count]'),incomplete=await box.getAttribute('data-xs-config-incomplete');
    const chosen=new Set();const assertTotal=async()=>{const expected=chosen.size<c.min?incomplete:((c.baseMinor+[...chosen].reduce((a,i)=>a+c.prices[i],0))/100).toFixed(2)+' '+c.currency;assert.equal(await total.textContent(),expected);assert.equal(Number(await count.textContent()),chosen.size);counts.totals++};
    await assertTotal();
    for(let i=0;i<c.max;i++){await fields.nth(i).click();chosen.add(i);await assertTotal()}
    if(c.max<c.options.length){assert(await fields.nth(c.max).isDisabled());await fields.nth(c.max).evaluate(e=>e.click());assert(!await fields.nth(c.max).isChecked());counts.maxBlocks++;await fields.nth(0).click();chosen.delete(0);await fields.nth(c.max).click();chosen.add(c.max);await assertTotal()}
    await box.locator('[data-xs-config-reset]').click();chosen.clear();await assertTotal();assert(await fields.nth(0).evaluate(e=>e===document.activeElement));assert.equal(await fields.evaluateAll(a=>a.filter(e=>e.checked||e.disabled).length),0);counts.resets++;
   }
   const privatePage=(await rt.previewPublication('owner',id,{...opts,expectedRelease:release.release,paths:[c.path]})).pages[0];await page.goto('about:blank');
   const behavior=await page.evaluate(html=>new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('private behavior timeout')),8000);addEventListener('message',e=>{if(e.data?.type==='xsus-behavior-v3'){clearTimeout(timeout);resolve(e.data)}},{once:false});const f=document.createElement('iframe');f.sandbox='allow-scripts';f.srcdoc=html;document.body.appendChild(f)}),privatePage.html);
   assert.equal(behavior.passed,4,JSON.stringify(behavior));assert.equal(behavior.failed,0);counts.privateBehavior+=behavior.passed;
  }
  assert.deepEqual(errors,[]);await ctx.close();await rt.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});
  for(const path of Object.keys(files).filter(p=>p.endsWith('.html'))){assert.equal((await fetch(root+path)).status,404);counts.withdrawn++}
  counts.projects++;console.log('PASS',language,JSON.stringify(counts));
 }
 assert.equal(counts.projects,3);console.log('XSUS_V157_BROWSER '+JSON.stringify(counts));
}finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})}
