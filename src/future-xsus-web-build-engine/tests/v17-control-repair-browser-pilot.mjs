import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {pathToFileURL} from 'node:url';import {randomUUID} from 'node:crypto';
import {chromium} from 'playwright-core';import pack from '@sparticuz/chromium';
import {generateFromPrompt} from '../intelligence.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {createCoreRegeneration} from '../core-regeneration.mjs';import {createAdmission} from '../admission.mjs';import {importArchive} from '../archive-import.mjs';import {cases,brief,command,configProof,damaged,repairs,transport} from './fixtures/v17-control-repair-fixtures.mjs';
if(!process.env.XSUS_MAIN_CHECKOUT)throw Error('Provide XSUS_MAIN_CHECKOUT with the current main checkout');
const main=join(process.env.XSUS_MAIN_CHECKOUT,'assets/js/xsus-web/workspace'),{createRegeneration}=await import(pathToFileURL(join(main,'regeneration.mjs'))),{createSourceEditor}=await import(pathToFileURL(join(main,'source-editor.mjs')));
const directory=await mkdtemp(join(tmpdir(),'xs-v179-browser-')),runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:input=>createCoreRegeneration({transport,name:'QA V17.9',language:input.language??'en'})({...input,revision:input.expectedRevision})});
const {server}=createPersistentGateway({runtime,admission:createAdmission({maxRssBytes:1024*1024*1024})});await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true}),ctx=await browser.newContext({reducedMotion:'reduce'}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e.message)));await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(origin+'/sites/')?r.continue():r.abort());
const count={projects:0,publicViews:0,proposalViews:0,calculations:0,wizardTransitions:0,configurations:0,configResets:0,privateRecords:0,blocked:0,withdrawn:0,clientVerified:0};
async function inspect(target,path,c,language){
 if(path==='index.html'){const input=target.locator('[data-xs-program-input]');await input.nth(0).fill('4');await input.nth(1).fill('5');assert.deepEqual((await target.locator('[data-xs-program-output]').allTextContents()).map(Number),[20,32]);count.calculations+=2;
 const wiz=target.locator('[data-xs-component="wizard"]'),steps=wiz.locator('[data-xs-wizard-step]'),next=wiz.locator('[data-xs-wizard-nav="next"]');assert(await next.isDisabled());
 await steps.nth(0).locator('input').nth(1).click();await next.click();assert(await steps.nth(1).isVisible());count.wizardTransitions++;
 await steps.nth(1).locator('input').first().click();await next.click();assert(await wiz.locator('[data-xs-wizard-summary]').isVisible());assert.equal(await wiz.locator('[data-xs-wizard-results] li').count(),2);count.wizardTransitions++;
 await wiz.locator('[data-xs-wizard-nav="reset"]').click();assert(await steps.nth(0).isVisible());assert(await next.isDisabled());count.wizardTransitions++;
 }else if(path===c.path){const input=target.locator('[data-xs-program-input]');await input.nth(0).fill('4');await input.nth(1).fill('5');await input.nth(2).fill('3');assert.deepEqual((await target.locator('[data-xs-program-output]').allTextContents()).map(Number),[20,3,23]);count.calculations+=3;assert((await target.locator('body').textContent()).includes(c.copy));
 const cfg=configProof[language],box=target.locator('.xs-config-panel'),fields=box.locator('input'),selected=Math.max(1,cfg.min);assert.equal(Number(await box.getAttribute('data-xs-config-base')),cfg.newBase);for(let n=0;n<selected;n++)await fields.nth(n).click();assert.equal(await box.locator('[data-xs-config-total]').textContent(),((cfg.newBase+cfg.prices.slice(0,selected).reduce((a,b)=>a+b,0))/100).toFixed(2)+' EUR');count.configurations++;await box.locator('[data-xs-config-reset]').click();assert.equal(await fields.evaluateAll(a=>a.filter(e=>e.checked).length),0);count.configResets++;
 }
 assert(!(await target.locator('body').textContent()).includes(c.record.email));
}
try{
 for(const [language,c] of Object.entries(cases)){
  const id=(await runtime.generate('owner',{name:'QA V17.9 '+language,language,prompt:brief(language)})).job.id,original=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,original,0);
  const col=(await runtime.getCollections('owner',id)).collections[0];await runtime.mutateCollections('owner',id,{action:'create',collectionId:col.id,sourceRevision:1,expectedRevision:0,requestId:randomUUID(),payload:{values:c.record}});const initial=await runtime.getCollections('owner',id);
  const edit=await runtime.proposeVersion('owner',id,{files:original,prompt:command(language),language,expectedRevision:1,verifyProposal:true,executionAllowed:false}),editPreview=await runtime.previewProposalQuality('owner',id,{proposalId:edit.proposalId,sourceRevision:1,paths:edit.qualityVerification.pages,files:edit.files});await runtime.saveVersion('owner',id,edit.files,1,edit.proposalId,editPreview.qualityReceipt);
  const good=edit.files,bad=damaged(good,language);await runtime.saveVersion('owner',id,bad,2);
  const damagedCheck=await runtime.checkPublication('owner',id,{sourceRevision:3,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false});assert(!damagedCheck.ready);count.blocked++;
  const editor=createSourceEditor(bad),reg=createRegeneration({editor,propose:input=>runtime.proposeVersion('owner',id,{...input,language,expectedRevision:3,verifyProposal:true})});
  const pending=await reg.prepare(repairs[language]);assert(pending.repairReport.generatedRecovery&&pending.repairCycle.after.findingCount===0&&pending.developmentCycle.readyForBrowser);assert.deepEqual(pending.files,good);assert.deepEqual(editor.snapshot().files,bad);count.clientVerified++;
  const quality=await runtime.previewProposalQuality('owner',id,{proposalId:pending.proposalId,sourceRevision:3,paths:pending.qualityVerification.pages,files:pending.files});
  for(const width of [390,768,1280])for(const entry of quality.pages){
   await page.goto('about:blank');await page.setViewportSize({width,height:900});await page.evaluate(html=>{const f=document.createElement('iframe');f.sandbox='allow-scripts';f.style.cssText='width:100%;height:800px;border:0';f.srcdoc=html;document.body.style.margin='0';document.body.appendChild(f)},entry.html);
   const target=page.frameLocator('iframe');await target.locator('main').waitFor({state:'visible'});await inspect(target,entry.path,c,language);count.proposalViews++;
  }
  await runtime.saveVersion('owner',id,pending.files,3,pending.proposalId,quality.qualityReceipt);assert.deepEqual((await runtime.getCollections('owner',id)).collections,initial.collections);count.privateRecords++;assert.deepEqual((await runtime.getVersion('owner',id,1)).files,original);assert.deepEqual((await runtime.getVersion('owner',id,2)).files,good);assert.deepEqual((await runtime.getVersion('owner',id,3)).files,bad);assert.deepEqual((await runtime.getVersion('owner',id,4)).files,good);
  const opts={sourceRevision:4,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},check=await runtime.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check.issues));const release=await runtime.mutatePublication('owner',id,{...opts,action:'publish',approved:true}),root=origin+'/sites/'+id+'/';
  for(const width of [390,768,1280])for(const path of ['index.html',c.path,c.recordPath]){
   await page.setViewportSize({width,height:900});assert.equal((await page.goto(root+path)).status(),200);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2));await inspect(page,path,c,language);count.publicViews++;
  }
  await runtime.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});for(const path of ['index.html',c.path,c.recordPath]){assert.equal((await fetch(root+path)).status,404);count.withdrawn++}
  count.projects++;console.log('PASS',language,JSON.stringify(count));
 }
 assert.deepEqual(errors,[]);console.log('XSUS_V179_BROWSER '+JSON.stringify(count));
}finally{await ctx.close();await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})}
