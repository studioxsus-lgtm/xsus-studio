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
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
import {scoreDesignView} from '../design-quality-score.mjs';
import {compareDesignRepair,suggestDesignRepairs} from '../design-repair-verification.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {measureVisualQuality} from '../visual-quality.mjs';
const dir=await mkdtemp(join(tmpdir(),'xs-v127-')),browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true}),widths={mobile:390,tablet:768,desktop:1280};
let views=0,backend=0,functions=0,blocked=0,restored=0;
const probeFailure='\n/* local licensed QA fixture: deliberately broken viewer */\nbody.xs-v12-immersive figure.xs-ai-stock figcaption button.xs-v12-view-image{pointer-events:none!important}\n';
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
 // Actual occlusion separate from pointer-events CSS. Offscreen ordinary
 // targets are honestly unmeasured, and are not proposed for auto repair.
 const context=await browser.newContext({viewport:{width:390,height:850}}),p=await context.newPage();
 await p.setContent('<main><button style="display:block;width:100px;height:60px">Occluded</button><div style="position:absolute;background:blue;left:8px;top:8px;width:100px;height:60px"></div><button style="margin-top:1100px;width:100px;height:60px">Offscreen</button></main>');
 const actual=await p.evaluate(measureVisualQuality);assert(actual.hitBlocked===1&&actual.hitUncertain===1&&actual.repairableHits===0,JSON.stringify(actual));// Native disclosures may retain geometry for intentionally hidden links.
 await p.setContent('<main><details><summary style="display:block;width:180px;height:44px">Explore</summary><a href="#target" style="display:block;width:180px;height:44px;pointer-events:none">Hidden link</a></details><div id="target" style="height:100px"></div></main>');
 const hidden=await p.evaluate(measureVisualQuality);assert.equal(hidden.hitBlocked,0,JSON.stringify(hidden));assert.equal(hidden.hitChecked,1,JSON.stringify(hidden));
 await p.locator('summary').click();const open=await p.evaluate(measureVisualQuality);assert.equal(open.hitBlocked,1,JSON.stringify(open));
 // Offscreen probe misses remain uncertain, while explicit pointer-events
 // failure and visible independent occlusion are still definite.
 await p.setContent('<body class="xs-v12-immersive"><main><figure class="xs-ai-stock" style="margin-top:1100px"><figcaption style="position:relative"><button class="xs-v12-view-image" style="width:100px;height:60px">View</button><div style="position:absolute;background:blue;inset:0;width:100px;height:60px"></div></figcaption></figure></main></body>');
 const offscreen=await p.evaluate(measureVisualQuality);assert.equal(offscreen.hitBlocked,0,JSON.stringify(offscreen));assert.equal(offscreen.hitUncertain,1,JSON.stringify(offscreen));
 await context.close();
 for(let i=0;i<3;i++){
  const c=visualCases[i],name='V12.7 pointer QA '+i,prompt=c.prompt.replace(/\n(?:Data collection|Koleksion të dhënash|Collection de données):/,'\nImages: pizza\nInteractive experience: immersive\nDESIGN STYLE: warm and editorial$&');
  const config={directory:join(dir,c.language),verifyIdentity:async token=>({id:token==='second-session'?'owner':token}),generate:x=>generateFromPrompt(x,visualTransport),regenerate:x=>createCoreRegeneration({transport:visualTransport,name:x.name,language:x.language})({...x,revision:x.expectedRevision})};
  let runtime=await createPersistentRuntime(config);const id=(await runtime.generate('owner',{name,language:c.language,prompt})).job.id,original=importArchive((await runtime.download('owner',id)).archive).files,files={...original,'design.css':original['design.css']+probeFailure};
  await runtime.saveVersion('owner',id,files,0);
  const paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort(),detected=[],opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
  for(const path of paths){
   const preview=await runtime.previewPublication('owner',id,{...opts,paths:[path]});
   for(const [device,width] of Object.entries(widths))detected.push({path,device,width,...await receipt(preview.pages[0].html,width,preview.pages[0].behavior)})
  }
  for(const row of detected.filter(r=>r.path==='index.html')){assert(row.evidence.visual.hitBlocked===1&&row.evidence.visual.repairableHits===1,JSON.stringify(row));assert.equal(row.score.score,69);blocked++}
  const plan=suggestDesignRepairs(detected);assert(plan.some(t=>t.path==='index.html'&&t.kinds.includes('pointer')),JSON.stringify(plan));
  const command=['Improve design quality on page "index.html": pointer.','Përmirëso cilësinë e dizajnit në faqen "index.html": pointer.','Améliorez la qualité du design sur la page "index.html": pointer.'][i];
  const proposal=await runtime.proposeVersion('owner',id,{name,language:c.language,files,expectedRevision:1,prompt:command,executionAllowed:false});
  assert(proposal.qualityVerification.staticPassed&&proposal.qualityVerification.comparison==='saved-source');
  assert.equal(proposal.functionalImpact.changedCount,0);assert.deepEqual(collectionSourceState(proposal.files).records,collectionSourceState(files).records);
  await assert.rejects(runtime.saveVersion('owner',id,proposal.files,1,proposal.proposalId),/verification required/i);
  const rows=[];let receiptId;
  for(const path of paths){
   const batch=await runtime.previewProposalQuality('owner',id,{proposalId:proposal.proposalId,files:proposal.files,sourceRevision:1,paths:[path]});
   if(batch.qualityReceipt)receiptId=batch.qualityReceipt;
   for(const [device,width] of Object.entries(widths)){
    const before=await receipt(batch.baseline[0].html,width,batch.baseline[0].behavior),after=await receipt(batch.pages[0].html,width,batch.pages[0].behavior);
    if(path==='index.html'){assert.equal(after.evidence.visual.hitBlocked,0,JSON.stringify(after));restored++}
    rows.push({path,device,width,...after,baseline:before});
   }
  }
  const comparison=compareDesignRepair({status:'complete',total:paths.length*3,rows},proposal.visualRepair.targets);
  console.log(c.language,JSON.stringify(comparison));if(!comparison?.verified)console.log(JSON.stringify(rows.map(r=>({path:r.path,device:r.device,after:r.evidence.visual,before:r.baseline.evidence.visual,score:r.score.score,baselineScore:r.baseline.score.score,status:r.status}))));
  assert(comparison?.verified);assert(receiptId);
  await runtime.saveVersion('owner',id,proposal.files,1,proposal.proposalId,receiptId);runtime=await createPersistentRuntime(config);
  assert.deepEqual((await runtime.getVersion('second-session',id,2)).files,proposal.files);
  const qa=await runtime.checkPublication('owner',id,{...opts,sourceRevision:2});assert(qa.ready&&qa.backendVerification.status==='passed');backend+=qa.backendVerification.counts.passed;
  assert.equal((await runtime.getPublication('owner',id)).published,false);
  // Real click after correction: sandboxed iframe has exact trusted candidate
  // srcdoc, visitor submissions stay disabled.
  const final=await runtime.previewPublication('owner',id,{...opts,sourceRevision:2,paths:['index.html']});const context=await browser.newContext({viewport:{width:390,height:850}}),p=await context.newPage();await context.route(/^https?:\/\//,r=>r.abort());
  await p.setContent('<iframe sandbox="allow-scripts" style="border:0;width:390px;height:850px"></iframe>');await p.evaluate(html=>{document.querySelector('iframe').srcdoc=html},final.pages[0].html);
  const frame=p.frameLocator('iframe'),button=frame.locator('.xs-v12-view-image');await button.click({timeout:10000});assert.equal(await frame.locator('dialog[open]').count(),1);await frame.locator('dialog[open] button').first().click();await context.close();
 }
 assert.equal(blocked,9);assert.equal(restored,9);console.log(JSON.stringify({views,blocked,restored,backend,functions})); 
}finally{await browser.close();await rm(dir,{recursive:true,force:true})}
