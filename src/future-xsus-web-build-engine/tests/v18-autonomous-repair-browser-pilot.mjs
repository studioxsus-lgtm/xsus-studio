import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {pathToFileURL} from 'node:url';import {randomUUID} from 'node:crypto';
import {chromium} from 'playwright-core';import pack from '@sparticuz/chromium';
import {generateFromPrompt} from '../intelligence.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {createCoreRegeneration} from '../core-regeneration.mjs';import {createAdmission} from '../admission.mjs';import {importArchive} from '../archive-import.mjs';const v18=true;
const {cases,prompt,command,configProof,transport,damaged,repairs}=await import('./fixtures/v18-autonomous-repair-fixtures.mjs');
if(!process.env.XSUS_MAIN_CHECKOUT)throw Error('Provide XSUS_MAIN_CHECKOUT with the current main checkout');
const main=join(process.env.XSUS_MAIN_CHECKOUT,'assets/js/xsus-web/workspace'),{createRegeneration}=await import(pathToFileURL(join(main,'regeneration.mjs'))),{createSourceEditor}=await import(pathToFileURL(join(main,'source-editor.mjs')));
const directory=await mkdtemp(join(tmpdir(),'xs-v187-browser-')),runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:input=>createCoreRegeneration({transport,name:'QA V18.7',language:input.language??'en'})({...input,revision:input.expectedRevision})});
const {server}=createPersistentGateway({runtime,admission:createAdmission({maxRssBytes:1024*1024*1024})});await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true}),ctx=await browser.newContext({reducedMotion:'reduce'}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e.message)));await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(origin+'/sites/')?r.continue():r.abort());
const count={projects:0,publicViews:0,proposalViews:0,calculations:0,bounds:0,copy:0,withdrawn:0,privateRecords:0,clientVerified:0,blocked:0,repairViews:0,repairs:0,configurations:0,...(v18?{tableSorts:0,faqChecks:0,listChecks:0}:{})};
async function inspect(target,path,c,revision,language){
 if(path==='index.html'){const input=target.locator('[data-xs-program-input]');await input.nth(0).fill('4');await input.nth(1).fill('5');assert.deepEqual((await target.locator('[data-xs-program-output]').allTextContents()).map(Number),[20,revision===1?25:v18?22:32]);count.calculations+=2;
 await input.nth(0).fill('51');const values=await target.locator('[data-xs-program-output]').allTextContents();if(revision===1)assert.deepEqual(values.map(Number),[255,260]);else assert(values.every(x=>!Number.isFinite(Number(x))));count.bounds++;
 }else if(path===c.path){const input=target.locator('[data-xs-program-input]');await input.nth(0).fill('4');await input.nth(1).fill('5');await input.nth(2).fill('3');assert.deepEqual((await target.locator('[data-xs-program-output]').allTextContents()).map(Number),[20,3,23]);count.calculations+=3;if(!v18){assert.equal((await target.locator('body').textContent()).includes(c.copy),revision===2);count.copy++;}const cfg=configProof[language],box=target.locator('.xs-config-panel'),fields=box.locator('input'),selected=Math.max(1,cfg.min);assert.equal(Number(await box.getAttribute('data-xs-config-base')),revision===1?cfg.baseMinor:cfg.newBase);for(let n=0;n<selected;n++)await fields.nth(n).click();assert.equal(await box.locator('[data-xs-config-total]').textContent(),(((revision===1?cfg.baseMinor:cfg.newBase)+cfg.prices.slice(0,selected).reduce((a,b)=>a+b,0))/100).toFixed(2)+' EUR');count.configurations++;
 if(v18){
  const table=target.locator('[data-xs-component="table"] table'),first=()=>table.locator('tbody tr td:first-child').allTextContents();
  assert.equal(await table.locator('tbody tr').first().locator('td').nth(2).textContent(),revision===1?'100 EUR':'20 EUR');
  await table.locator('thead button').nth(2).click();const order=revision===1?[1,2,3,0]:[0,1,2,3];assert.deepEqual(await first(),order.map(i=>c.rich.rows[i][0]));count.tableSorts++;
  const faq=target.locator('[data-xs-component="faq"] details');await faq.nth(0).locator('summary').click();assert.equal(await faq.nth(0).locator('p').textContent(),revision===1?c.rich.questions[0][1]:c.newAnswer);await faq.nth(1).locator('summary').click();assert.equal(await target.locator('[data-xs-component="faq"] details[open]').count(),1);assert.equal(await faq.nth(0).getAttribute('open'),null);count.faqChecks+=2;
  const list=target.locator('[data-xs-filter="1"]'),cards=list.locator('[data-xs-filter-key]:not([hidden]) h3'),labels=c.rows.map(r=>r.split('|')[0]);
  assert.deepEqual(await cards.allTextContents(),(revision===1?[0,1]:[1,0]).map(i=>labels[i]));
  const body=list.locator('[data-xs-filter-key]').filter({hasText:labels[1]}).locator('p');
  const expected=revision===1?c.rows[1].split('|')[2]:c.filterAction.match(/"([^"]+)"$/u)[1];assert.equal(await body.textContent(),expected);
  await list.locator('[data-xs-filter-query]').fill(expected);assert.deepEqual(await cards.allTextContents(),[labels[1]]);count.listChecks+=3;
 }
 }
 assert(!(await target.locator('body').textContent()).includes('v178-record-proof@example.invalid'));
}
try{
 for(const [language,c] of Object.entries(cases)){
  const id=(await runtime.generate('owner',{name:'QA V18.7 '+language,language,prompt:prompt(language)})).job.id,original=importArchive((await runtime.download('owner',id)).archive).files;let files=original;await runtime.saveVersion('owner',id,files,0);
  const col=(await runtime.getCollections('owner',id)).collections[0];await runtime.mutateCollections('owner',id,{action:'create',collectionId:col.id,sourceRevision:1,expectedRevision:0,requestId:randomUUID(),payload:{values:c.record}});const initial=await runtime.getCollections('owner',id);
  for(let revision=1;revision<=2;revision++){
   if(revision===2){
    let raw;const editor=createSourceEditor(files),r=createRegeneration({editor,propose:async input=>{raw=await runtime.proposeVersion('owner',id,{...input,language,expectedRevision:1,verifyProposal:true});return raw}});
    const pending=await r.prepare(command(language));assert.equal(pending.programEdit.domainChanges[0].after,'1 … 50');assert.deepEqual(pending.coordinatedEdit.changedPages,['index.html',c.path].sort());assert.deepEqual(pending.coordinatedEdit.preservedPages,[c.recordPath]);assert.deepEqual(editor.snapshot().files,files);assert(pending.developmentCycle.readyForBrowser);count.clientVerified++;
    const quality=await runtime.previewProposalQuality('owner',id,{proposalId:pending.proposalId,sourceRevision:1,paths:pending.qualityVerification.pages,files:pending.files});
    for(const width of [390,768,1280])for(const entry of quality.pages){
     await page.goto('about:blank');await page.setViewportSize({width,height:900});await page.evaluate(html=>{const f=document.createElement('iframe');f.sandbox='allow-scripts';f.style.cssText='width:100%;height:800px;border:0';f.srcdoc=html;document.body.style.margin='0';document.body.appendChild(f)},entry.html);
     const target=page.frameLocator('iframe');await target.locator('main').waitFor({state:'visible'});await inspect(target,entry.path,c,2,language);count.proposalViews++;
    }
    await runtime.saveVersion('owner',id,pending.files,1,pending.proposalId,quality.qualityReceipt);files=pending.files;assert.deepEqual((await runtime.getCollections('owner',id)).collections,initial.collections);count.privateRecords++;assert.deepEqual((await runtime.getVersion('owner',id,1)).files,original);assert.equal(files[c.recordPath],original[c.recordPath]);
   }
   const opts={sourceRevision:revision,operationsRevision:0,expectedRelease:(await runtime.getPublication('owner',id)).release,includeCatalog:false,includeOrders:false,indexable:false},check=await runtime.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check.issues));const release=await runtime.mutatePublication('owner',id,{...opts,action:'publish',approved:true}),root=origin+'/sites/'+id+'/';
   for(const width of [390,768,1280])for(const path of ['index.html',c.path,c.recordPath]){
    await page.setViewportSize({width,height:900});assert.equal((await page.goto(root+path)).status(),200);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2));await inspect(page,path,c,revision,language);count.publicViews++;
   }
   await runtime.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});for(const path of ['index.html',c.path,c.recordPath]){assert.equal((await fetch(root+path)).status,404);count.withdrawn++}
  }
  const good=files,bad=damaged(good,language);await runtime.saveVersion('owner',id,bad,2);
  const blocked=await runtime.checkPublication('owner',id,{sourceRevision:3,operationsRevision:0,expectedRelease:(await runtime.getPublication('owner',id)).release,includeCatalog:false,includeOrders:false,indexable:false});assert(!blocked.ready);count.blocked++;
  const editor=createSourceEditor(bad),reg=createRegeneration({editor,propose:input=>runtime.proposeVersion('owner',id,{...input,language,expectedRevision:3,verifyProposal:true})});
  const pending=await reg.prepare(repairs[language]);assert(pending.repairReport.generatedRecovery&&pending.repairCycle.after.findingCount===0&&pending.developmentCycle.readyForBrowser);assert.deepEqual(pending.files,good);assert.deepEqual(editor.snapshot().files,bad);count.clientVerified++;count.repairs+=pending.repairReport.fixes.length;
  const qa=await runtime.previewProposalQuality('owner',id,{proposalId:pending.proposalId,sourceRevision:3,paths:pending.qualityVerification.pages,files:pending.files});
  for(const width of [390,768,1280])for(const entry of qa.pages){
   await page.goto('about:blank');await page.setViewportSize({width,height:900});await page.evaluate(html=>{const f=document.createElement('iframe');f.sandbox='allow-scripts';f.style.cssText='width:100%;height:800px;border:0';f.srcdoc=html;document.body.style.margin='0';document.body.appendChild(f)},entry.html);
   const target=page.frameLocator('iframe');await target.locator('main').waitFor({state:'visible'});await inspect(target,entry.path,c,2,language);count.repairViews++;
  }
  await runtime.saveVersion('owner',id,pending.files,3,pending.proposalId,qa.qualityReceipt);assert.deepEqual((await runtime.getCollections('owner',id)).collections,initial.collections);count.privateRecords++;assert.deepEqual((await runtime.getVersion('owner',id,1)).files,original);assert.deepEqual((await runtime.getVersion('owner',id,2)).files,good);assert.deepEqual((await runtime.getVersion('owner',id,3)).files,bad);assert.deepEqual((await runtime.getVersion('owner',id,4)).files,good);
  const opts={sourceRevision:4,operationsRevision:0,expectedRelease:(await runtime.getPublication('owner',id)).release,includeCatalog:false,includeOrders:false,indexable:false},check=await runtime.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check.issues));const release=await runtime.mutatePublication('owner',id,{...opts,action:'publish',approved:true}),root=origin+'/sites/'+id+'/';
  for(const width of [390,768,1280])for(const path of ['index.html',c.path,c.recordPath]){
   await page.setViewportSize({width,height:900});assert.equal((await page.goto(root+path)).status(),200);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2));await inspect(page,path,c,2,language);count.publicViews++;
  }
  await runtime.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});for(const path of ['index.html',c.path,c.recordPath]){assert.equal((await fetch(root+path)).status,404);count.withdrawn++}
  count.projects++;console.log('PASS',language,JSON.stringify(count));
 }
 assert.deepEqual(errors,[]);console.log('XSUS_V187_BROWSER '+JSON.stringify(count));
}finally{await ctx.close();await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})}
