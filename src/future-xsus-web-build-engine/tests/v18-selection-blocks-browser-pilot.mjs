import assert from 'node:assert/strict';
import {mkdtemp,rm,mkdir,writeFile} from 'node:fs/promises';
import {join,dirname} from 'node:path';import {pathToFileURL} from 'node:url';import {tmpdir} from 'node:os';
import {chromium} from 'playwright-core';import pack from '@sparticuz/chromium';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {createAdmission} from '../admission.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {importArchive} from '../archive-import.mjs';
import {createInteractiveBehaviorPlan} from '../filter-behavior.mjs';
import {cases,brief,transport} from './fixtures/v18-selection-block-fixtures.mjs';
const directory=await mkdtemp(join(tmpdir(),'xs-v189-browser-'));
const rt=await createPersistentRuntime({directory:join(directory,'db'),verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport)});
const {server}=createPersistentGateway({runtime:rt,admission:createAdmission({maxRssBytes:1024*1024*1024})});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await pack.executablePath(),args:pack.args,headless:true});
const counts={projects:0,publicViews:0,offlineViews:0,privateBehavior:0,choices:0,wizard:0,quotes:0,withdrawn:0};
try{
 for(const [language,c] of Object.entries(cases)){
  const id=(await rt.generate('owner',{name:'QA V18.9 '+language,language,prompt:brief(language)})).job.id,files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
  const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},check=await rt.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check.issues));
  const root=origin+'/sites/'+id+'/',release=await rt.mutatePublication('owner',id,{...opts,action:'publish',approved:true});
  const exportDir=join(directory,language);for(const [path,source] of Object.entries(files)){const target=join(exportDir,path);await mkdir(dirname(target),{recursive:true});await writeFile(target,source)}
  const ctx=await browser.newContext({reducedMotion:'reduce'}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e.message)));await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(root)?r.continue():r.abort());
  const view=async kind=>{assert.equal(await page.locator('html').getAttribute('lang'),language);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2));counts[kind+'Views']++};
  for(const width of [390,768,1280]){
   await page.setViewportSize({width,height:900});assert.equal((await page.goto(root+'index.html')).status(),200);await view('public');
   assert.equal((await page.goto(root+c.path)).status(),200);await view('public');
   for(const kind of ['public','offline']){
    if(kind==='offline'){await page.goto(pathToFileURL(join(exportDir,c.path)).href);await view('offline')}
    const choice=page.locator('[data-xs-component="choice"]'),inputs=choice.locator('input'),details=choice.locator('.xs-choice-detail');
    assert.equal(await inputs.count(),c.choices.length);
    for(const i of [1,0]){await inputs.nth(i).check();assert(await details.nth(i).isVisible());assert(!(await details.nth(1-i).isVisible()));assert.equal(await details.nth(i).textContent(),c.choices[i][1]);counts.choices++}
    const wizard=page.locator('[data-xs-component="wizard"]'),steps=wizard.locator('[data-xs-wizard-step]'),next=wizard.locator('[data-xs-wizard-nav="next"]'),previous=wizard.locator('[data-xs-wizard-nav="previous"]'),reset=wizard.locator('[data-xs-wizard-nav="reset"]');
    assert(await next.isDisabled());assert(await previous.isDisabled());
    await steps.nth(0).locator('input').nth(1).check();await next.click();assert(await steps.nth(1).isVisible());assert(await next.isDisabled());counts.wizard++;
    await steps.nth(1).locator('input').nth(0).check();await next.click();assert(await wizard.locator('[data-xs-wizard-summary]').isVisible());assert.deepEqual(await wizard.locator('[data-xs-wizard-results] li').allTextContents(),[c.steps[0][0]+': '+c.steps[0][2],c.steps[1][0]+': '+c.steps[1][1]]);counts.wizard++;
    await previous.click();assert(await steps.nth(1).locator('input').nth(0).isChecked());await reset.click();assert(await steps.nth(0).isVisible());assert.equal(await steps.locator('input:checked').count(),0);assert(await next.isDisabled());counts.wizard++;
    const box=page.locator('.xs-config-panel'),fields=box.locator('input'),total=box.locator('output'),count=box.locator('[data-xs-config-count]'),incomplete=await box.getAttribute('data-xs-config-incomplete');const chosen=new Set();
    const checkTotal=async()=>{const expected=chosen.size<c.min?incomplete:((c.baseMinor+[...chosen].reduce((a,i)=>a+c.prices[i],0))/100).toFixed(2)+' '+c.currency;assert.equal(await total.textContent(),expected);assert.equal(Number(await count.textContent()),chosen.size);counts.quotes++};
    await checkTotal();for(let i=0;i<c.max;i++){await fields.nth(i).check();chosen.add(i);await checkTotal()}
    for(let i=c.max;i<c.options.length;i++)assert(await fields.nth(i).isDisabled());
    await box.locator('[data-xs-config-reset]').click();chosen.clear();await checkTotal();
   }
   const privatePage=(await rt.previewPublication('owner',id,{...opts,expectedRelease:release.release,paths:[c.path]})).pages[0];await page.goto('about:blank');
   const behavior=await page.evaluate(html=>new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('private behavior timeout')),8000);addEventListener('message',e=>{if(e.data?.type==='xsus-behavior-v3'){clearTimeout(timeout);resolve(e.data)}},{once:false});const f=document.createElement('iframe');f.sandbox='allow-scripts';f.srcdoc=html;document.body.appendChild(f)}),privatePage.html);assert.equal(behavior.passed,createInteractiveBehaviorPlan(files,c.path).summary.caseCount,JSON.stringify(behavior));assert.equal(behavior.failed,0);counts.privateBehavior+=behavior.passed;
  }
  assert.deepEqual(errors,[]);await ctx.close();await rt.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});
  for(const path of Object.keys(files).filter(p=>p.endsWith('.html'))){assert.equal((await fetch(root+path)).status,404);counts.withdrawn++}
  counts.projects++;console.log('PASS',language,JSON.stringify(counts));
 }
 console.log('XSUS_V189_BROWSER '+JSON.stringify(counts));
}finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})}
