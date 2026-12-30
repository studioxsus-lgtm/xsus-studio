// Real sandboxed Chromium receipts, paired exact saved/candidate source.
// Test defects are injected only into disposable local projects.
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import pack from '@sparticuz/chromium';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {importArchive} from '../archive-import.mjs';
import {fixture,cases,transport} from './fixtures/v13-creative-canvas-fixtures.mjs';
import {adaptiveCardRepairCss} from '../visual-repair.mjs';
import {scoreDesignView} from '../design-quality-score.mjs';
import {compareDesignRepair,suggestDesignRepairs} from '../design-repair-verification.mjs';
import {measureVisualQuality} from '../visual-quality.mjs';
const dir=await mkdtemp(join(tmpdir(),'xs-v138-')),browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true}),widths={mobile:390,tablet:768,desktop:1280};
let views=0,backend=0,functions=0,blocked=0,restored=0;
const probeFailure='\n/* QA fixture: card height restricts real text */\nbody main .xs-v134-grid>article.item{height:55px!important;overflow:hidden!important}\n';
async function receipt(html,width,behavior){
 const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'}),page=await context.newPage();await context.route(/^https?:\/\//,r=>r.abort());
 try{
  await page.setContent('<iframe sandbox="allow-scripts" style="border:0;width:'+width+'px;height:850px;transform:scale(.85);transform-origin:top left"></iframe>');
  const evidence=await page.evaluate(({html,need})=>new Promise((resolve,reject)=>{
   const f=document.querySelector('iframe');let layout=null,fn=null;const timer=setTimeout(()=>reject(Error('missing measurements: '+JSON.stringify({layout,fn}))),15000);
   const listener=e=>{if(e.source!==f.contentWindow||e.origin!=='null')return;const d=e.data;if(d?.type==='xsus-layout-v1'&&d.ready&&d.design&&d.visual?.hitChecked!==undefined&&!d.pendingImages)layout=d;if(/^xsus-behavior-v[123]$/.test(d?.type??'')&&d.ready)fn=d;if(layout&&(!need||fn)){window.removeEventListener('message',listener);clearTimeout(timer);resolve({layout,fn})}};
   window.addEventListener('message',listener);f.srcdoc=html;
  }),{html,need:!!behavior});
  assert(evidence.layout.width<=width&&evidence.layout.width>=width-40);if(behavior){assert(evidence.fn);assert.equal(evidence.fn.failed,0);assert.equal(evidence.fn.passed,behavior.caseCount);functions+=evidence.fn.passed}
  const score=scoreDesignView(evidence.layout);assert(score,JSON.stringify(evidence.layout));const e=evidence.layout;
  const failed=e.scrollWidth>e.width+1||e.errors||e.brokenImages||e.unlabelledFields||e.mainCount!==1||e.headingCount!==1||e.visual.clippedText||e.visual.navigationFailures||e.visual.hitBlocked;
  views++;return {evidence:e,status:failed?'failed':'passed',score,...(behavior?{behavior:{...behavior,...evidence.fn}}:{})}
 }finally{await context.close()}
}
try{
 // Distinguish intentional cropping of decorative media and a normal scroll
 // container from a static editorial card hiding actual text.
 const context=await browser.newContext({viewport:{width:390,height:850}}),p=await context.newPage();
 const markup='<main><section class="xs-v134-canvas"><div class="xs-v134-grid"><article class="item"><h3>Heading</h3><p>'+('A long description of the exhibit. '.repeat(30))+'</p></article></div></section></main>';
 await p.setContent('<style>article{height:50px;overflow:hidden}</style>'+markup);
 assert((await p.evaluate(measureVisualQuality)).clippedText>0);
 await p.locator('article').evaluate(e=>e.style.overflow='auto');assert.equal((await p.evaluate(measureVisualQuality)).clippedText,0);
 await p.locator('article').evaluate(e=>{e.style.overflow='hidden';e.style.height='auto'});assert.equal((await p.evaluate(measureVisualQuality)).clippedText,0);
 await p.locator('article').evaluate(e=>{e.style.height='50px';e.classList.add('xs-ve-custom')});assert.equal((await p.evaluate(measureVisualQuality)).clippedText,0);
 await context.close();
 for(const language of Object.keys(cases)){
  const name='V13.8 Card QA '+language,prompt=fixture(language,{lead:1});
  const config={directory:join(dir,language),verifyIdentity:async token=>({id:token==='second-session'?'owner':token}),generate:x=>generateFromPrompt(x,transport),regenerate:x=>createCoreRegeneration({transport,name:x.name,language:x.language})({...x,revision:x.expectedRevision})};
  let runtime=await createPersistentRuntime(config);const id=(await runtime.generate('owner',{name,language,prompt})).job.id,original=importArchive((await runtime.download('owner',id)).archive).files,files={...original,'design.css':original['design.css']+probeFailure};
  await runtime.saveVersion('owner',id,files,0);
  const paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort(),detected=[],opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
  for(const path of paths){
   const preview=await runtime.previewPublication('owner',id,{...opts,paths:[path]});
   for(const [device,width] of Object.entries(widths))detected.push({path,device,width,...await receipt(preview.pages[0].html,width,preview.pages[0].behavior)})
  }
  for(const row of detected.filter(r=>r.path==='index.html')){assert(row.evidence.visual.clippedText>0,JSON.stringify(row));assert(row.score.score<=93);blocked++}
  const plan=suggestDesignRepairs(detected);assert(plan.some(t=>t.path==='index.html'&&t.kinds.includes('clipping')),JSON.stringify(plan));
  const command={en:'Improve design quality on page "index.html": clipping.',sq:'Përmirëso cilësinë e dizajnit në faqen "index.html": clipping.',fr:'Améliorez la qualité du design sur la page "index.html": clipping.'}[language];
  const proposal=await runtime.proposeVersion('owner',id,{name,language,files,expectedRevision:1,prompt:command,executionAllowed:false});
  assert(proposal.qualityVerification.staticPassed&&proposal.qualityVerification.comparison==='saved-source');
  assert.equal(proposal.functionalImpact.changedCount,0);assert(proposal.files['design.css'].includes(adaptiveCardRepairCss));assert.equal(proposal.files['xs-program.js'],files['xs-program.js']);assert.equal(proposal.files['contact.html'],files['contact.html']);
  await assert.rejects(runtime.saveVersion('owner',id,proposal.files,1,proposal.proposalId),/verification required/i);
  const rows=[];let receiptId;
  for(const path of paths){
   const batch=await runtime.previewProposalQuality('owner',id,{proposalId:proposal.proposalId,files:proposal.files,sourceRevision:1,paths:[path]});
   if(batch.qualityReceipt)receiptId=batch.qualityReceipt;
   for(const [device,width] of Object.entries(widths)){
    const before=await receipt(batch.baseline[0].html,width,batch.baseline[0].behavior),after=await receipt(batch.pages[0].html,width,batch.pages[0].behavior);
    if(path==='index.html'){assert.equal(after.evidence.visual.clippedText,0,JSON.stringify(after));restored++}
    rows.push({path,device,width,...after,baseline:before});
   }
  }
  const comparison=compareDesignRepair({status:'complete',total:paths.length*3,rows},proposal.visualRepair.targets);
  console.log(language,JSON.stringify(comparison));if(!comparison?.verified)console.log(JSON.stringify(rows.map(r=>({path:r.path,device:r.device,after:r.evidence.visual,before:r.baseline.evidence.visual,score:r.score.score,baselineScore:r.baseline.score.score,status:r.status}))));
  assert(comparison?.verified);assert(receiptId);
  await runtime.saveVersion('owner',id,proposal.files,1,proposal.proposalId,receiptId);runtime=await createPersistentRuntime(config);
  assert.deepEqual((await runtime.getVersion('second-session',id,2)).files,proposal.files);
  const qa=await runtime.checkPublication('owner',id,{...opts,sourceRevision:2});assert(qa.ready&&['passed','not_applicable'].includes(qa.backendVerification.status),JSON.stringify(qa));backend+=qa.backendVerification.counts.passed;
  assert.equal((await runtime.getPublication('owner',id)).published,false);
  assert.deepEqual((await runtime.getVersion('second-session',id,1)).files,files);
  // Calculate using unchanged source in the actual repaired preview.
  const final=await runtime.previewPublication('owner',id,{...opts,sourceRevision:2,paths:['index.html']});const context=await browser.newContext({viewport:{width:390,height:850}}),p=await context.newPage();await context.route(/^https?:\/\//,r=>r.abort());
  await p.setContent('<iframe sandbox="allow-scripts" style="border:0;width:390px;height:850px"></iframe>');await p.evaluate(html=>{document.querySelector('iframe').srcdoc=html},final.pages[0].html);
  const frame=p.frameLocator('iframe'),fields=frame.locator('[data-xs-program-input]'),result=frame.locator('[data-xs-program-output]').last();await fields.nth(1).fill('7');await fields.nth(0).fill('2');assert.equal(await result.textContent(),'19');await context.close();

 }
 assert.equal(blocked,9);assert.equal(restored,9);console.log(JSON.stringify({views,blocked,restored,backend,functions})); 
}finally{await browser.close();await rm(dir,{recursive:true,force:true})}
