import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';import {tmpdir} from 'node:os';
import {chromium} from 'playwright-core';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {createAdmission} from '../admission.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {importArchive} from '../archive-import.mjs';
import {filterPaginationCss} from '../filter-synthesis.mjs';
import {examples,brief,transport} from './fixtures/v16-paginated-filter-fixtures.mjs';
const commands={en:'Check and repair website errors',sq:'Kontrollo dhe riparo gabimet',fr:'Vérifiez et réparez les erreurs'};
const directory=await mkdtemp(join(tmpdir(),'xs-v169-browser-'));
const rt=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:r=>createCoreRegeneration({transport,name:r.name,language:r.language})({...r,revision:r.expectedRevision})});
const {server}=createPersistentGateway({runtime:rt,admission:createAdmission({maxRssBytes:1024*1024*1024})});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const spec=process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}:{executablePath:await (await import('@sparticuz/chromium')).default.executablePath(),args:(await import('@sparticuz/chromium')).default.args};
const browser=await chromium.launch({...spec,headless:true});
const counts={projects:0,defects:0,privateViews:0,behaviorChecks:0,manualChecks:0,publicViews:0,withdrawn:0};
try{
 for(const language of Object.keys(examples)){
  const name='QA V16.9 '+language,id=(await rt.generate('owner',{name,language,prompt:brief(language)})).job.id,good=importArchive((await rt.download('owner',id)).archive).files,path='exhibitions.html';
  await rt.saveVersion('owner',id,good,0);
  const bad={...good,'design.css':good['design.css'].replace(filterPaginationCss,''),[path]:good[path].replace('<script src="xs-filter.js" defer></script>','')};delete bad['xs-filter.js'];await rt.saveVersion('owner',id,bad,1);
  const opts={sourceRevision:2,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};assert(!(await rt.checkPublication('owner',id,opts)).ready);
  const p=await rt.proposeVersion('owner',id,{name,language,expectedRevision:2,executionAllowed:false,prompt:commands[language],files:bad});
  assert.equal(p.repairReport.fixes.length,3);counts.defects+=3;assert.equal(p.repairCycle.after.findingCount,0);assert(p.developmentCycle.readyForBrowser);assert.deepEqual(p.files,good);
  await assert.rejects(rt.saveVersion('owner',id,p.files,2,p.proposalId),/verification/i);
  const qa=await rt.previewProposalQuality('owner',id,{proposalId:p.proposalId,sourceRevision:2,files:p.files,paths:p.qualityVerification.pages});
  const ctx=await browser.newContext({reducedMotion:'reduce'}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e.message)));
  const root=origin+'/sites/'+id+'/';await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(root)?r.continue():r.abort());
  const check=async frame=>{
   const box=frame.locator('[data-xs-filter="1"]'),nav=box.locator('[data-xs-filter-page-size]'),next=nav.locator('[data-xs-filter-page-action="next"]'),reset=nav.locator('[data-xs-filter-page-action="reset"]');
   assert.equal(await nav.evaluate(x=>getComputedStyle(x).display),'flex');assert(await next.evaluate(x=>x.getBoundingClientRect().height>=44));counts.manualChecks+=2;
   const state=async(indices,status)=>{assert.deepEqual(await box.locator('[data-xs-filter-key]').evaluateAll(els=>els.flatMap((e,i)=>e.hidden||getComputedStyle(e).display==='none'?[]:[i])),indices);assert.equal(await nav.locator('[data-xs-filter-page-status]').textContent(),status);counts.manualChecks++};
   await state([0,1],'1 / 3');await next.click();await state([2,3],'2 / 3');await box.locator('[data-xs-filter-category]').selectOption('c1');await state([0,2],'1 / 2');await reset.click();await state([0,1],'1 / 3');
  };
  for(const width of [390,768,1280]){
   await page.setViewportSize({width,height:900});
   for(const entry of qa.pages){
    await page.goto('about:blank');
    const measured=await page.evaluate(({html,width,expected})=>new Promise((resolve,reject)=>{let layout=null,behavior=null;const timeout=setTimeout(()=>reject(Error('private QA timeout')),9000);const f=document.createElement('iframe');f.sandbox='allow-scripts';f.style.cssText='width:'+width+'px;height:850px;border:0';addEventListener('message',e=>{if(e.source!==f.contentWindow)return;if(e.data?.type==='xsus-layout-v1'&&e.data.ready===true)layout=e.data;if(/^xsus-behavior-v[123]$/.test(e.data?.type??'')&&e.data.ready===true)behavior=e.data;if(layout&&(expected===0||behavior)){clearTimeout(timeout);resolve({layout,behavior})}});f.srcdoc=html;document.body.style.margin='0';document.body.appendChild(f)}),{html:entry.html,width,expected:entry.behavior.caseCount});
    assert(measured.layout.scrollWidth<=measured.layout.width+2);counts.privateViews++;
    if(entry.path===path){assert.equal(measured.behavior.passed,14);assert.equal(measured.behavior.failed,0);counts.behaviorChecks+=14;await check(page.frameLocator('iframe'))}
   }
  }
  await rt.saveVersion('owner',id,p.files,2,p.proposalId,qa.qualityReceipt);
  assert.deepEqual((await rt.getVersion('owner',id,1)).files,good);assert.deepEqual((await rt.getVersion('owner',id,2)).files,bad);assert.deepEqual((await rt.getVersion('owner',id,3)).files,good);
  const publishOpts={...opts,sourceRevision:3};assert((await rt.checkPublication('owner',id,publishOpts)).ready);const release=await rt.mutatePublication('owner',id,{...publishOpts,action:'publish',approved:true});
  for(const width of [390,768,1280]){await page.setViewportSize({width,height:900});assert.equal((await page.goto(root+path)).status(),200);await check(page);counts.publicViews++}
  assert.deepEqual(errors,[]);await ctx.close();await rt.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});
  for(const p of ['index.html',path]){assert.equal((await fetch(root+p)).status,404);counts.withdrawn++}
  counts.projects++;console.log('PASS',language,JSON.stringify(counts));
 }
 console.log('XSUS_V169_BROWSER '+JSON.stringify(counts));
}finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})}
