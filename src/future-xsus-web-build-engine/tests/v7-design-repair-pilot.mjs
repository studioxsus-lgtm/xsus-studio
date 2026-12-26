import assert from 'node:assert/strict';import {mkdtemp,writeFile,mkdir,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';
import {generateFromPrompt} from '../intelligence.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createCoreRegeneration} from '../core-regeneration.mjs';import {importArchive} from '../archive-import.mjs';import {scoreDesignView} from '../design-quality-score.mjs';import {compareDesignRepair,suggestDesignRepairs} from '../design-repair-verification.mjs';import {collectionSourceState} from '../collection-source.mjs';import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
const dir=await mkdtemp(join(tmpdir(),'xs-v716-')),root=resolve(process.argv[2]||'/tmp/xsus-v716-pilot');await mkdir(root,{recursive:true});
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),pack=(await import(process.env.CHROMIUM_MODULE||'@sparticuz/chromium')).default;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true}),widths={mobile:390,tablet:768,desktop:1280},reports=[];
const inputRows=[
 ['reservations.html','Improve design quality on page "reservations.html": heading, contrast.'],
 ['rezervimet.html','Përmirëso cilësinë e dizajnit në faqen "rezervimet.html": titulli, kontrast.'],
 ['reservations.html','Améliorez la qualité du design sur la page "reservations.html": titre, contraste.']
];
async function receipt(html,width,behavior){
 const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'}),page=await context.newPage();await context.route(/^https?:\/\//,r=>r.abort());
 try{
  await page.setContent('<iframe sandbox="allow-scripts" style="border:0;width:'+width+'px;height:850px;transform:scale(.85);transform-origin:top left"></iframe>');
  const evidence=await page.evaluate(({html,need})=>new Promise((resolve,reject)=>{
   const f=document.querySelector('iframe');let layout=null,fn=null;const timer=setTimeout(()=>reject(Error('missing measurements: '+JSON.stringify({layout,fn}))),15000);
   const listener=e=>{if(e.source!==f.contentWindow||e.origin!=='null')return;const d=e.data;if(d?.type==='xsus-layout-v1'&&d.ready&&d.design)layout=d;if(/^xsus-behavior-v[123]$/.test(d?.type??'')&&d.ready)fn=d;if(layout&&(!need||fn)){window.removeEventListener('message',listener);clearTimeout(timer);resolve({layout,fn})}};
   window.addEventListener('message',listener);f.srcdoc=html;
  }),{html,need:!!behavior});
  assert(evidence.layout.width<=width&&evidence.layout.width>=width-40);if(behavior){assert(evidence.fn);assert.equal(evidence.fn.failed,0);assert.equal(evidence.fn.passed,behavior.caseCount)}
  const score=scoreDesignView(evidence.layout);assert(score,JSON.stringify(evidence.layout));const e=evidence.layout;
  const failed=e.scrollWidth>e.width+1||e.errors||e.brokenImages||e.unlabelledFields||e.mainCount!==1||e.headingCount!==1||e.visual.clippedText||e.visual.navigationFailures;
  return {evidence:e,status:failed?'failed':'passed',score,...(behavior?{behavior:{...behavior,...evidence.fn}}:{})}
 }finally{await context.close()}
}
try{
 for(let i=0;i<3;i++){
  const input=visualCases[i],config={directory:join(dir,input.language),verifyIdentity:async token=>({id:token==='second-session'?'owner':token}),generate:x=>generateFromPrompt(x,visualTransport),regenerate:x=>createCoreRegeneration({transport:visualTransport,name:x.name,language:x.language})({...x,revision:x.expectedRevision})};
  let runtime=await createPersistentRuntime(config);const g=await runtime.generate('owner',input),id=g.job.id,original=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,original,0);
  const paths=Object.keys(original).filter(p=>p.endsWith('.html')).sort(),target=paths.find(p=>p!=='index.html'&&/reserv|rezerv/i.test(p));assert(target);
  const detectedRows=[],pubOpts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
  for(const path of paths){
   const preview=await runtime.previewPublication('owner',id,{...pubOpts,paths:[path]});const page=preview.pages[0];
   for(const [device,width] of Object.entries(widths))detectedRows.push({path,device,width,...await receipt(page.html,width,page.behavior)});
  }
  const plan=suggestDesignRepairs(detectedRows);assert(plan.some(x=>x.path===target&&x.kinds.includes('heading')&&x.kinds.includes('contrast')));
  const action=['Improve design quality','Përmirëso cilësinë e dizajnit','Améliorez la qualité du design'][i];
  const cmd=plan.length===1?action+[' on page ',' në faqen ',' sur la page '][i]+'"'+plan[0].path+'": '+plan[0].kinds.join(', ')+'.':action+': '+plan.map(t=>'"'+t.path+'": '+t.kinds.join(', ')).join('; ')+'.';
  console.log('measured plan',input.language,cmd);
  const proposal=await runtime.proposeVersion('owner',id,{name:input.name,language:input.language,files:original,expectedRevision:1,prompt:cmd,executionAllowed:false});
  assert.equal(proposal.visualRepair.version,2);assert.equal(proposal.qualityVerification.comparison,'saved-source');assert.equal(proposal.qualityVerification.staticPassed,true);
  const strip=html=>html.replace(/<body\b[^>]*>/i,t=>t.replace(/\sclass="[^"]*"/i,''));
  for(const {path} of plan)assert.equal(strip(original[path]),strip(proposal.files[path]));
  assert(proposal.files['design.css'].startsWith(original['design.css']));
  for(const path of Object.keys(original))if(!plan.some(t=>t.path===path)&&path!=='design.css')assert.equal(original[path],proposal.files[path]);
  const schema=f=>collectionSourceState(f).records.map(({id,schema,path,block})=>({id,schema,path,block}));assert.deepEqual(schema(original),schema(proposal.files));
  const rows=[];let receiptId;
  await assert.rejects(runtime.saveVersion('owner',id,proposal.files,1,proposal.proposalId),/verification required/i);
  await assert.rejects(runtime.previewProposalQuality('other',id,{proposalId:proposal.proposalId,files:proposal.files,sourceRevision:1,paths:[target]}),/not found/i);
  for(const path of paths){
   const p=await runtime.previewProposalQuality('owner',id,{proposalId:proposal.proposalId,files:proposal.files,sourceRevision:1,paths:[path]});assert.equal(p.comparison,'saved-source');assert(!p.publicAccess&&!p.submissionsEnabled);assert(p.baseline.length===1&&p.baseline[0].path===path);if(p.qualityReceipt)receiptId=p.qualityReceipt;
   for(const [device,width] of Object.entries(widths)){
    const before=await receipt(p.baseline[0].html,width,p.baseline[0].behavior),after=await receipt(p.pages[0].html,width,p.pages[0].behavior);
    rows.push({path,device,width,...after,baseline:before});
   }
  }
  assert(receiptId);const comparison=compareDesignRepair({status:'complete',rows,total:paths.length*3},proposal.visualRepair.targets);console.log(input.language,JSON.stringify(comparison));if(!comparison?.verified){await writeFile(join(root,'failed-'+input.language+'.json'),JSON.stringify({comparison,rows},null,2));throw Error('comparison did not pass')}
  await runtime.saveVersion('owner',id,proposal.files,1,proposal.proposalId,receiptId);
  runtime=await createPersistentRuntime(config);const reopened=await runtime.getVersion('second-session',id,2);assert.deepEqual(reopened.files,proposal.files);
  const qa=await runtime.checkPublication('owner',id,{sourceRevision:2,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false});assert(qa.ready&&qa.backendVerification.status==='passed');assert.equal((await runtime.getPublication('owner',id)).published,false);
  reports.push({locale:input.language,comparison,rows,detectedRows,backend:qa.backendVerification.counts.passed});
 }
 const result={projects:reports.length,views:reports.reduce((n,r)=>n+2*r.rows.length+r.detectedRows.length,0),functions:reports.reduce((n,r)=>n+r.rows.reduce((s,v)=>s+(v.behavior?.passed??0)+(v.baseline.behavior?.passed??0),0)+r.detectedRows.reduce((s,v)=>s+(v.behavior?.passed??0),0),0),backend:reports.reduce((n,r)=>n+r.backend,0),scores:reports.map(r=>({locale:r.locale,before:r.comparison.before,after:r.comparison.after,target:r.comparison.targetMet,improved:r.comparison.improvedViews,regressed:r.comparison.regressedViews}))};
 await writeFile(join(root,'report.json'),JSON.stringify({result,reports},null,2));console.log(JSON.stringify(result))
}finally{await browser.close();await rm(dir,{recursive:true,force:true})}
