import assert from 'node:assert/strict';import {mkdtemp,rm,mkdir,writeFile} from 'node:fs/promises';import {join,dirname} from 'node:path';import {tmpdir} from 'node:os';import {pathToFileURL} from 'node:url';import {chromium} from 'playwright-core';
import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {createAdmission} from '../admission.mjs';import {createCoreRegeneration} from '../core-regeneration.mjs';import {generateFromPrompt} from '../intelligence.mjs';import {importArchive} from '../archive-import.mjs';import {filterSourceState,filterScript} from '../filter-synthesis.mjs';import {commands,compound,examples,brief,transport} from './fixtures/v16-filter-conversation-fixtures.mjs';
const directory=await mkdtemp(join(tmpdir(),'xs-v168-real-')),rt=await createPersistentRuntime({directory:join(directory,'db'),verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:r=>createCoreRegeneration({transport,name:r.name,language:r.language})({...r,revision:r.expectedRevision})});
const {server}=createPersistentGateway({runtime:rt,admission:createAdmission({maxRssBytes:1024*1024*1024})});await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const spec=process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}:{executablePath:await (await import('@sparticuz/chromium')).default.executablePath(),args:(await import('@sparticuz/chromium')).default.args};const browser=await chromium.launch({...spec,headless:true});
const counts={projects:0,proposals:0,privateViews:0,privateBehavior:0,publicViews:0,offlineViews:0,states:0,restored:0,withdrawn:0};
try{
 for(const language of Object.keys(commands)){
  const id=(await rt.generate('owner',{name:'QA V16.8 '+language,language,prompt:brief(language,null)})).job.id,original=importArchive((await rt.download('owner',id)).archive).files;
  const path=Object.keys(original).find(p=>p.endsWith('.html')&&original[p].includes('data-xs-filter="1"'));assert(path);await rt.saveVersion('owner',id,original,0);
  const ctx=await browser.newContext({reducedMotion:'reduce'}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e.message)));
  const c=commands[language],titles=examples[language][5].map(r=>r.split('|')[0]),ordered=[titles[1],titles[0],...titles.slice(2)];
  const state=async(frame,size,visible,pageNumber,total)=>{const box=frame.locator('[data-xs-filter="1"]'),cards=box.locator('[data-xs-filter-key]');assert.deepEqual(await cards.evaluateAll(els=>els.filter(e=>!e.hidden&&getComputedStyle(e).display!=='none').map(e=>e.querySelector('h3').textContent)),visible);assert.equal(await box.locator('[data-xs-filter-count]').textContent(),total+' / 6');if(size!==null){const pages=Math.ceil(total/size),nav=box.locator('[data-xs-filter-page-size]');assert.equal(await nav.getAttribute('data-xs-filter-page-size'),String(size));assert.equal(await nav.locator('[data-xs-filter-page-status]').textContent(),pageNumber+' / '+pages);assert.equal(await nav.locator('[data-xs-filter-page-action="next"]').isDisabled(),pageNumber>=pages)}else assert.equal(await box.locator('[data-xs-filter-page-size]').count(),0);counts.states++};
  let files=original,revision=1;
  for(const [request,size] of [[compound(language),2],[c.resize,3],[c.disable,null]]){
   const proposal=await rt.proposeVersion('owner',id,{name:'QA V16.8 '+language,language,executionAllowed:false,files,expectedRevision:revision,prompt:request,verifyProposal:true});assert(proposal.qualityVerification.staticPassed);assert(proposal.developmentCycle.readyForBrowser);
   assert.deepEqual((await rt.getVersion('owner',id,revision)).files,files);await assert.rejects(rt.saveVersion('owner',id,proposal.files,revision,proposal.proposalId),/verification/i);
   const preview=await rt.previewProposalQuality('owner',id,{proposalId:proposal.proposalId,sourceRevision:revision,files:proposal.files,paths:proposal.qualityVerification.pages});assert(preview.qualityReceipt);
   for(const width of [390,768,1280]){
    await page.setViewportSize({width,height:900});
    for(const entry of preview.pages){
     await page.goto('about:blank');
     const behavior=await page.evaluate(({html,width,expected})=>new Promise((resolve,reject)=>{let layout=null,behavior=null;const timeout=setTimeout(()=>reject(Error('private behavior or geometry timeout')),9000);const f=document.createElement('iframe');f.sandbox='allow-scripts';f.style.cssText='width:'+width+'px;height:850px;border:0';addEventListener('message',e=>{if(e.source!==f.contentWindow)return;if(e.data?.type==='xsus-layout-v1'&&e.data.ready===true)layout=e.data;if(/^xsus-behavior-v[123]$/.test(e.data?.type??'')&&e.data.ready===true)behavior=e.data;if(layout&&(expected===0||behavior)){clearTimeout(timeout);resolve({layout,behavior})}});f.srcdoc=html;document.body.style.margin='0';document.body.appendChild(f)}),{html:entry.html,width,expected:entry.behavior.caseCount});
     assert(behavior.layout.scrollWidth<=behavior.layout.width+2,JSON.stringify(behavior.layout));counts.privateViews++;
     if(entry.path===path){
      assert.equal(behavior.behavior.failed,0);assert.equal(behavior.behavior.passed,size===null?7:14);counts.privateBehavior+=behavior.behavior.passed;
      const frame=page.frameLocator('iframe'),box=frame.locator('[data-xs-filter="1"]');
      await state(frame,size,size===null?ordered:ordered.slice(0,size),1,6);
      if(size!==null){await box.locator('[data-xs-filter-page-action="next"]').click();await state(frame,size,ordered.slice(size,2*size),2,6);await box.locator('[data-xs-filter-page-action="reset"]').click();await state(frame,size,ordered.slice(0,size),1,6)}
      await box.locator('[data-xs-filter-query]').fill(ordered[0]);await state(frame,size,[ordered[0]],1,1);
     }
    }
   }
   await rt.saveVersion('owner',id,proposal.files,revision,proposal.proposalId,preview.qualityReceipt);files=proposal.files;revision++;counts.proposals++;
   assert.equal(filterSourceState((await rt.getVersion('owner',id,revision)).files,path).blocks[0].pageSize,size??undefined);assert.deepEqual((await rt.getVersion('owner',id,1)).files,original);
  }
  assert.equal(files['xs-filter.js'],filterScript);
  await rt.restoreVersion('owner',id,2,revision);revision++;files=(await rt.getVersion('owner',id,revision)).files;assert.equal(filterSourceState(files,path).blocks[0].pageSize,2);assert.deepEqual(files,(await rt.getVersion('owner',id,2)).files);counts.restored++;
  const opts={sourceRevision:revision,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},check=await rt.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check.issues));const release=await rt.mutatePublication('owner',id,{...opts,action:'publish',approved:true}),root=origin+'/sites/'+id+'/';
  const exportDir=join(directory,language);for(const [p,source] of Object.entries(files)){const target=join(exportDir,p);await mkdir(dirname(target),{recursive:true});await writeFile(target,source)}
  for(const width of [390,768,1280]){await page.setViewportSize({width,height:900});for(const mode of ['public','offline']){if(mode==='public')assert.equal((await page.goto(root+path)).status(),200);else await page.goto(pathToFileURL(join(exportDir,path)).href);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2));counts[mode+'Views']++;await state(page,2,ordered.slice(0,2),1,6);await page.locator('[data-xs-filter-page-action="next"]').click();await state(page,2,ordered.slice(2,4),2,6)}}
  await ctx.close();await rt.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});for(const p of Object.keys(files).filter(p=>p.endsWith('.html'))){assert.equal((await fetch(root+p)).status,404);counts.withdrawn++}counts.projects++;console.log('PASS',language,JSON.stringify(counts));
 }
 console.log('XSUS_V168_BROWSER '+JSON.stringify(counts));
}finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})}
