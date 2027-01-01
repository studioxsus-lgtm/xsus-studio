// Final V19 release audit. Isolated real Chromium, actual authenticated local
// runtime + fixed core transport. No internet publication or personal data.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import pack from '@sparticuz/chromium';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {importArchive} from '../archive-import.mjs';
import {visualProfile,compareVisualProfiles,validVisualProfile} from '../similarity-metric.mjs';
import {scoreDesignView} from '../design-quality-score.mjs';
import {stockImageInfo,stockImagePlan} from '../image-intelligence.mjs';
import {premiumMediaPresentation} from '../premium-media.mjs';
import {matrix,transport,vectors} from './fixtures/v19-final-verification-fixtures.mjs';
const seed={colorSeed:'fixed',typographySeed:'fixed',imageSeed:'fixed',componentSeed:'fixed',animationSeed:'fixed',depthSeed:'fixed',brandSeed:'fixed'};
const dir=await mkdtemp(join(tmpdir(),'xs-v1910-')),cfg={directory:dir,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt({...input,...seed},transport),regenerate:input=>createCoreRegeneration({transport,name:input.name??'QA',language:input.language})({...input,revision:input.expectedRevision})};
const rt=await createPersistentRuntime(cfg),browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});
const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'no-preference'});await context.route(/^https?:\/\//,r=>r.abort());
const page=await context.newPage();const counts={projects:0,views:0,media:0,exclusions:0,normalMotion:0,reducedMotion:0,calculationValues:0,invalidInputs:0,behavior:0,backend:0,proposals:0,unchanged:0,versions:0,similarityPairs:0,closePairs:0,identicalStructure:0,byLanguage:{en:0,sq:0,fr:0},scores:[]};
const results=[],profiles=new Map(),widths=[390,768,1280],opts=sourceRevision=>({sourceRevision,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false});
async function receipt(pg,width,reduce=false){
 await page.emulateMedia({reducedMotion:reduce?'reduce':'no-preference'});
 await page.setContent('<iframe sandbox="allow-scripts" style="border:0;width:'+width+'px;height:850px"></iframe>');
 const r=await page.evaluate(({html,need})=>new Promise((resolve,reject)=>{
  const f=document.querySelector('iframe');let layout=null,fn=null,settle=null;const timeout=setTimeout(()=>reject(Error('missing measurements')),15000);
  const listener=e=>{if(e.source!==f.contentWindow||e.origin!=='null')return;const d=e.data;
   if(d?.type==='xsus-layout-v1'&&d.ready&&d.design&&!d.pendingImages)layout=d;
   if(/^xsus-behavior-v[123]$/.test(d?.type??'')&&d.ready)fn=d;
   clearTimeout(settle);if(layout&&(!need||fn))settle=setTimeout(()=>{clearTimeout(timeout);window.removeEventListener('message',listener);resolve({layout,fn})},300)};
  window.addEventListener('message',listener);f.srcdoc=html;
 }),{html:pg.html,need:(pg.behavior?.caseCount??0)>0});
 if(pg.behavior?.caseCount){assert.equal(r.fn.failed,0);assert.equal(r.fn.passed,pg.behavior.caseCount);counts.behavior+=r.fn.passed}
 const score=scoreDesignView(r.layout);assert(score?.targetMet,JSON.stringify({path:pg.path,width,score}));counts.scores.push(score.score);counts.views++;
 const frame=page.frames().at(-1);assert(frame);
 const m=await frame.evaluate(()=>{
  const h=document.querySelector('main>h1'),figure=document.querySelector('figure.xs-v193-scoped'),im=figure?.querySelector('img'),cap=figure?.querySelector('figcaption'),rect=e=>e?.getBoundingClientRect();
  const control=document.querySelector('[data-xs-program-input]');
  return {lang:document.documentElement.lang,heading:h?.textContent?.trim(),scroll:document.documentElement.scrollWidth-document.documentElement.clientWidth,figure:!!figure,src:im?.getAttribute('src'),alt:im?.alt,caption:cap?.textContent?.trim(),width:im?.naturalWidth,height:im?.naturalHeight,fit:im&&getComputedStyle(im).objectFit,side:im&&cap&&rect(cap).left>=rect(im).right-1,stack:im&&cap&&rect(cap).top>=rect(im).bottom-1,motion:[...document.body.classList].find(c=>c.startsWith('xs-motion-'))?.slice('xs-motion-'.length),layout:[...document.body.classList].find(c=>c.startsWith('xs-v195-media-'))?.slice('xs-v195-media-'.length),animation:h&&getComputedStyle(h).animationName,controlAnimation:control&&getComputedStyle(control).animationName};
 });
 return {layout:r.layout,score,m,frame};
}
async function audit(pg,c,width,{asset,mode,motion,reduce=false,tool=false}){
 const r=await receipt(pg,width,reduce),{m}=r,d=r.layout.design;
 assert.equal(m.lang,c.language);assert(m.scroll<=1);assert.equal(m.motion,motion,JSON.stringify({name:c.name,path:pg.path,width,motion:m.motion}));
 if(reduce){assert.equal(m.animation,'none');counts.reducedMotion++}else{assert.equal(m.animation,motion==='none'||motion==='minimal'?'none':'xs-v196-'+motion);counts.normalMotion++}
 if(asset){
  assert(m.figure);assert.equal(d.scopedMediaChecked,1);
  for(const key of ['scopedMediaHidden','scopedMediaCaption','scopedMediaCrop','scopedMediaOverlap'])assert.equal(d[key],0,JSON.stringify({name:c.name,path:pg.path,width,key,d}));
  const hash=createHash('sha256').update(Buffer.from(m.src.split(',')[1],'base64')).digest('hex'),variant=m.width===384?'compact':'original',stock=stockImageInfo(asset,variant),plan=stockImagePlan(asset,c.language,variant);
  assert.equal(hash,stock.sha256);assert.equal(m.height,stock.height);assert.equal(m.alt,plan.alt);assert.equal(m.caption,plan.caption);assert.equal(m.layout,mode);
  if(premiumMediaPresentation(asset)==='preserve-detail')assert.equal(m.fit,'contain');
  if(mode==='editorial'&&width>=800)assert(m.side);else assert(m.stack);counts.media++;
 }else{assert(!m.figure);assert.equal(d.scopedMediaChecked,undefined);counts.exclusions++}
 if(tool){
  assert.equal(m.controlAnimation,'none');const input=r.frame.locator('[data-xs-program-input]'),out=r.frame.locator('[data-xs-program-output]');
  assert.equal(await input.count(),2);assert.equal(await out.count(),2);
  for(const [a,b] of vectors){await input.nth(0).fill(String(a));await input.nth(1).fill(String(b));assert.deepEqual((await out.allTextContents()).map(Number),[a*b,a*b+c.fee]);counts.calculationValues+=2}
  await input.nth(0).fill('101');const empty=await r.frame.locator('.xs-program').getAttribute('data-xs-program-empty');assert((await out.allTextContents()).every(v=>v===empty));counts.invalidInputs+=2;
 }
 return r;
}
try{
 for(const c of matrix){
  const job=(await rt.generate('owner',{name:c.name,language:c.language,prompt:c.prompt})).job,id=job.id,original=importArchive((await rt.download('owner',id)).archive).files,paths=Object.keys(original).filter(p=>p.endsWith('.html')).sort(),tool=paths.find(p=>p!=='index.html');
  assert.equal(paths.length,2);assert(original['index.html'].includes(c.head));assert(tool);
  assert(validVisualProfile(visualProfile(original)));const peers=profiles.get(c.sector)??[];const profile=visualProfile(original);
  for(const p of peers){const sim=compareVisualProfiles(profile,p);assert(sim);counts.similarityPairs++;counts.closePairs+=Number(sim.similar);counts.identicalStructure+=Number(sim.structural===100)}peers.push(profile);profiles.set(c.sector,peers);
  await rt.saveVersion('owner',id,original,0);assert.deepEqual((await rt.getVersion('owner',id,1)).files,original);counts.versions++;
  await assert.rejects(rt.getVersion('other',id,1),/Not found/);counts.backend++;
  const proof=await rt.checkPublication('owner',id,opts(1));assert(proof.ready,JSON.stringify(proof));counts.backend+=proof.backendVerification.counts?.passed??0;
  let revision=1,current=original,asset=c.asset,mode=c.mode,motion=c.motion;
  const before=await rt.previewPublication('owner',id,{...opts(revision),paths});assert(!before.publicAccess&&!before.submissionsEnabled);
  for(const pg of before.pages)for(const width of widths)await audit(pg,c,width,pg.path===tool?{asset:null,motion:'none',tool:true}:{asset,mode,motion});
  const home=before.pages.find(pg=>pg.path==='index.html');await audit(home,c,390,{asset,mode,motion,reduce:true});
  // Different language/sector examples; only approved local source changes.
  if(['restaurant en','museum sq','culture fr'].includes(c.sector+' '+c.language))for(const [i,prompt] of c.edits.entries()){
   const proposal=await rt.proposeVersion('owner',id,{name:c.name,prompt,language:c.language,files:current,expectedRevision:revision,executionAllowed:false,verifyProposal:true});
   assert(proposal.qualityVerification.required&&proposal.qualityVerification.staticPassed);assert.equal(proposal.functionalImpact.changedCount,0);
   for(const path of Object.keys(current).filter(p=>p!=='index.html'&&p!=='design.css')){assert.equal(current[path],proposal.files[path]);counts.unchanged++}
   const strip=s=>s.replace(/<body\b[^>]*>/i,'<body>').replace(/<figure\b[^>]*xs-v193-scoped[^>]*>[\s\S]*?<\/figure>/i,'<figure></figure>');
   assert.equal(strip(current['index.html']),strip(proposal.files['index.html']));assert(proposal.files['design.css'].startsWith(current['design.css']));
   await assert.rejects(rt.saveVersion('owner',id,proposal.files,revision,proposal.proposalId),/Proposal verification required/);counts.backend++;
   const preview=await rt.previewProposalQuality('owner',id,{proposalId:proposal.proposalId,sourceRevision:revision,files:proposal.files,paths:proposal.qualityVerification.pages});assert(preview.qualityReceipt&&!preview.publicAccess&&!preview.submissionsEnabled);
   mode='framed';motion='none';if(i)asset=c.nextAsset;
   for(const pg of preview.pages)for(const width of widths)await audit(pg,c,width,pg.path===tool?{asset:null,motion:'none',tool:true}:{asset,mode,motion});
   const saved=await rt.saveVersion('owner',id,proposal.files,revision,proposal.proposalId,preview.qualityReceipt);revision++;current=proposal.files;counts.proposals++;
   assert.equal(saved.revision,revision);assert.deepEqual((await rt.getVersion('owner',id,1)).files,original);assert.deepEqual((await rt.getVersion('owner',id,revision)).files,current);counts.versions+=2;
   const check=await rt.checkPublication('owner',id,opts(revision));assert(check.ready);counts.backend+=check.backendVerification.counts?.passed??0;
  }
  assert(!(await rt.getPublication('owner',id)).published);
  counts.projects++;counts.byLanguage[c.language]++;results.push({name:c.name,revision,profile:visualProfile(current),min:Math.min(...counts.scores)});console.log('PASS',c.name,JSON.stringify({projects:counts.projects,views:counts.views,media:counts.media,proposals:counts.proposals,min:Math.min(...counts.scores)}));
 }
 // Verify in a fresh runtime instance, not only the in-memory cache.
 const reopened=await createPersistentRuntime(cfg);
 try{for(const r of results){const job=(await reopened.list('owner')).find(x=>x.name===r.name);assert(job);const v=await reopened.getVersion('owner',job.id,r.revision);assert.deepEqual(visualProfile(v.files),r.profile);counts.versions++}}finally{await reopened.flushTraffic()}
 assert.equal(counts.projects,30);assert.equal(counts.similarityPairs,30);assert(counts.identicalStructure>=1&&counts.identicalStructure<10);assert(counts.closePairs>=counts.identicalStructure);assert.equal(counts.proposals,5);
 const histogram={min:Math.min(...counts.scores),max:Math.max(...counts.scores),average:Math.round(counts.scores.reduce((a,b)=>a+b,0)/counts.scores.length)};delete counts.scores;console.log('XSUS_V1910_FINAL',JSON.stringify({...counts,quality:histogram}));
 if(process.argv[2])await writeFile(process.argv[2],JSON.stringify({...counts,quality:histogram},null,2));
}finally{await context.close();await browser.close();await rt.flushTraffic();await rm(dir,{recursive:true,force:true})}
