import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {chromium} from 'playwright-core';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {createAdmission} from '../admission.mjs';import {generateFromPrompt} from '../intelligence.mjs';import {createCoreRegeneration} from '../core-regeneration.mjs';import {importArchive} from '../archive-import.mjs';import {componentState} from '../component-synthesis.mjs';
import {cases,brief,commands,damaged,transport} from './fixtures/v15-component-repair-fixtures.mjs';
const directory=await mkdtemp(join(tmpdir(),'xs-v159-real-')),rt=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:r=>createCoreRegeneration({transport,name:r.name,language:r.language})({...r,revision:r.expectedRevision})});
const {server}=createPersistentGateway({runtime:rt,admission:createAdmission({maxRssBytes:1024*1024*1024})});await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const spec={executablePath:process.env.CHROMIUM_PATH??await(await import('@sparticuz/chromium')).default.executablePath(),args:['--no-sandbox','--disable-dev-shm-usage']};const browser=await chromium.launch({...spec,headless:true});
const counts={projects:0,repairs:0,privateViews:0,privateBehavior:0,publicViews:0,wizardSummaries:0,configTotals:0,blockedExtras:0,withdrawn:0};
try{
 for(const [language,c] of Object.entries(cases)){
  const input={name:'QA V15.9 '+language,language,prompt:brief(language)},id=(await rt.generate('owner',input)).job.id,good=importArchive((await rt.download('owner',id)).archive).files;
  await rt.saveVersion('owner',id,good,0);const bad=damaged(good,language);await rt.saveVersion('owner',id,bad,1);
  const oldOpts={sourceRevision:2,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};assert(!(await rt.checkPublication('owner',id,oldOpts)).ready);
  const proposal=await rt.proposeVersion('owner',id,{...input,files:bad,prompt:commands[language],executionAllowed:false,expectedRevision:2,verifyProposal:true});
  assert.equal(proposal.repairReport.fixes.length,6);assert(proposal.qualityVerification.staticPassed);assert.equal(proposal.repairCycle.after.findingCount,0);counts.repairs+=6;
  await assert.rejects(rt.saveVersion('owner',id,proposal.files,2,proposal.proposalId),/verification|receipt|quality/i);
  const qa=await rt.previewProposalQuality('owner',id,{proposalId:proposal.proposalId,sourceRevision:2,files:proposal.files,paths:proposal.qualityVerification.pages});
  const ctx=await browser.newContext({reducedMotion:'reduce'}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e.message)));
  const root=origin+'/sites/'+id+'/';await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(root)?r.continue():r.abort());
  for(const width of [390,768,1280]){
   await page.setViewportSize({width,height:900});
   for(const q of qa.pages){
    await page.goto('about:blank');const measured=await page.evaluate(({html,expected})=>new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('private behavior timeout')),10000);const f=document.createElement('iframe');f.sandbox='allow-scripts';f.style.width='100%';f.style.height='800px';addEventListener('message',e=>{if(e.source===f.contentWindow&&e.data?.type==='xsus-behavior-v3'){clearTimeout(timeout);resolve({passed:e.data.passed,failed:e.data.failed,caseCount:e.data.caseCount,expected})}});f.srcdoc=html;document.body.append(f)}),{html:q.html,expected:q.behavior.caseCount});
    assert.equal(measured.failed,0,JSON.stringify(measured));assert.equal(measured.passed,measured.expected);counts.privateBehavior+=measured.passed;counts.privateViews++;
   }
  }
  await rt.saveVersion('owner',id,proposal.files,2,proposal.proposalId,qa.qualityReceipt);
  const files=(await rt.getVersion('owner',id,3)).files;assert.deepEqual(files,proposal.files);assert.deepEqual((await rt.getVersion('owner',id,1)).files,good);
  const opts={...oldOpts,sourceRevision:3},check=await rt.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check.issues));const release=await rt.mutatePublication('owner',id,{...opts,action:'publish',approved:true});
  for(const width of [390,768,1280]){
   await page.setViewportSize({width,height:900});
   assert.equal((await page.goto(root+'index.html')).status(),200);counts.publicViews++;
   const wizard=page.locator('[data-xs-component="wizard"]'),next=wizard.locator('[data-xs-wizard-nav="next"]');assert(await next.isDisabled());
   await wizard.locator('[data-xs-wizard-step="1"] input').nth(0).click();await next.click();await wizard.locator('[data-xs-wizard-step="2"] input').nth(1).click();await next.click();
   const w=componentState(good,'index.html').blocks.find(b=>b.kind==='wizard');assert.deepEqual(await wizard.locator('[data-xs-wizard-results] li').allTextContents(),[w.steps[0].label+': '+w.steps[0].options[0],w.steps[1].label+': '+w.steps[1].options[1]]);counts.wizardSummaries++;
   await wizard.locator('[data-xs-wizard-nav="reset"]').click();assert.equal(await wizard.locator('[data-xs-wizard-progress]').textContent(),'1');
   assert.equal((await page.goto(root+c.path)).status(),200);counts.publicViews++;
   const box=page.locator('.xs-config-panel'),fields=box.locator('input');await fields.nth(0).click();await fields.nth(1).click();
   assert.equal(await box.locator('[data-xs-config-total]').textContent(),((c.baseMinor+c.prices[0]+c.prices[1])/100).toFixed(2)+' '+c.currency);counts.configTotals++;
   if(c.max===2){assert(await fields.nth(2).isDisabled());counts.blockedExtras++}
   await box.locator('[data-xs-config-reset]').click();assert.equal(await box.locator('[data-xs-config-count]').textContent(),'0');
  }
  assert.deepEqual(errors,[]);await ctx.close();await rt.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});
  for(const path of ['index.html',c.path]){assert.equal((await fetch(root+path)).status,404);counts.withdrawn++}
  counts.projects++;console.log('PASS',language,JSON.stringify(counts));
 }
 assert.equal(counts.projects,3);console.log('XSUS_V159_BROWSER '+JSON.stringify(counts));
}finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})}
