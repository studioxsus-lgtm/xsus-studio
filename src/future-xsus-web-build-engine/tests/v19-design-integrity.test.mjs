import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {visualProfile,validVisualProfile,compareVisualProfiles,similarityReport} from '../similarity-metric.mjs';
import {checkedDesignMeasurement,scoreDesignView} from '../design-quality-score.mjs';
import {compositionCases} from './fixtures/v19-media-composition-fixtures.mjs';
import {compareDesignRepair} from '../design-repair-verification.mjs';
const seed={colorSeed:'fixed',typographySeed:'fixed',imageSeed:'fixed',componentSeed:'fixed',animationSeed:'fixed',depthSeed:'fixed',brandSeed:'fixed'};
const legacy=p=>({version:1,home:strip(p.home),inner:p.inner.map(strip),palette:p.palette});
const strip=({composition,...rest})=>rest;
test('V19.9 real source composition distinguishes actual image geometry, not asset names, motion or recoloring',async()=>{
 for(const c of compositionCases){
  const files=(await generateFromPrompt({...c,...seed},c.transport)).result.project.files,p=visualProfile(files);
  assert(validVisualProfile(p));assert.equal(p.version,2);assert.equal(p.home.composition.media,'cinematic',c.language);
  assert.deepEqual(p.inner.map(x=>x.composition.media).sort(),['editorial','framed']);
  const renamed=JSON.parse(JSON.stringify(files));renamed['index.html']=renamed['index.html'].replace('<title>','<title>Private project name ');
  const p2=visualProfile(renamed);assert.equal(compareVisualProfiles(p,p2).score,100);assert(!JSON.stringify(p).includes('Private project'));
  const recolor={...files,'design.css':files['design.css'].replace(/--bg:#[a-fA-F0-9]{6}/,'--bg:#000000')};assert(compareVisualProfiles(p,visualProfile(recolor)).score>=94);
  const a=legacy(p);assert(validVisualProfile(a));assert.equal(compareVisualProfiles(p,a).score,100);
  const changed={...files,'index.html':files['index.html'].replace('xs-v195-media-cinematic','xs-v195-media-framed')};
  const q=visualProfile(changed);assert.equal(q.home.composition.media,'framed');const cmp=compareVisualProfiles(p,q);assert(cmp.structural<100&&cmp.score<100);assert.deepEqual(cmp,compareVisualProfiles(q,p));
  assert.equal(similarityReport(p,[a,q]).compositionCompared,1);
  const invalid={...p,home:{...p.home,composition:{signature:['arbitrary private text'],media:'hero'}}};assert(!validVisualProfile(invalid));
 }
});
test('V19.9 fake classes without the exact renderer CSS do not earn scoped geometry credit',()=>{
 const html='<html><body class="xs-v195-media-framed xs-original-composition xs-creative-hero-premium-cinema"><main><section data-section-kind="hero" class="xs-v192-reading xs-v192-span-7 xs-v192-art-left"><h2>Example</h2></section><figure class="xs-ai-stock xs-v193-detail xs-v193-scoped"><img><figcaption>Illustration</figcaption></figure></main></body></html>';
 const p=visualProfile({'index.html':html,'design.css':'.xs-v195-media-framed{}.xs-v192-reading{}'});
 assert.deepEqual(p.home.composition,{signature:[],media:'none'});
});
const d={version:1,readingChecked:8,smallText:0,lineHeightChecked:8,tightLineHeight:0,measureChecked:4,wideLines:0,headingChecked:1,weakHeading:0,layoutPairs:3,overlapPairs:0,truncated:false};
const m={scopedMediaChecked:1,scopedMediaHidden:0,scopedMediaCaption:0,scopedMediaCrop:0,scopedMediaOverlap:0,scopedMediaLimited:false};
const v={version:1,contrastChecked:10,contrastIssues:0,contrastUncertain:0,clippedText:0,targetsChecked:4,smallTargets:0,navigationChecks:1,navigationFailures:0,truncated:false};
const ev=(width,design)=>({ready:true,width,scrollWidth:width,errors:0,images:1,brokenImages:0,pendingImages:0,fields:1,unlabelledFields:0,controls:4,smallControls:0,mainCount:1,headingCount:1,design,visual:v});
test('V19.9 new media counters are bounded, optional in legacy receipts and cap confirmed failures',()=>{
 const good={...d,...m};assert.equal(scoreDesignView(ev(390,good)).score,100);
 for(const [key,code] of [['scopedMediaHidden','scoped_media_hidden'],['scopedMediaCaption','scoped_media_caption'],['scopedMediaCrop','scoped_media_crop'],['scopedMediaOverlap','scoped_media_overlap']]){
  const failed=scoreDesignView(ev(390,{...good,[key]:1}));assert.equal(failed.score,69);assert(failed.findings.some(f=>f.code===code));assert(!failed.targetMet);
  assert.equal(checkedDesignMeasurement({...good,[key]:2}),null);
 }
 assert.equal(checkedDesignMeasurement({...d,scopedMediaChecked:1}),null);
 assert.equal(checkedDesignMeasurement({...good,scopedMediaLimited:true}),null);
 const limited=scoreDesignView(ev(390,{...good,scopedMediaChecked:12,scopedMediaLimited:true}));assert(!limited.complete&&limited.score<=84);
 assert.equal(scoreDesignView(ev(390,d)).score,100);
});
test('V19.9 paired design repair cannot remove measured media coverage',()=>{
 const rows=[['mobile',390],['tablet',768],['desktop',1280]].map(([device,width])=>({path:'index.html',device,width,status:'passed',evidence:ev(width,d),baseline:{status:'failed',evidence:ev(width,{...d,...m,weakHeading:1})}}));
 const report=compareDesignRepair({status:'complete',rows,total:3},[{path:'index.html',kinds:['heading']}]);assert(report&&!report.verified&&report.regressedViews===3);
});
test('V19.9 adaptive signature profiles track actual geometry rather than the unchanged recipe name',async()=>{
 const {cases,transportFor}=await import('./fixtures/v19-adaptive-signature-fixtures.mjs');
 for(const c of cases){
  const files=[];
  for(const load of [0,3])files.push((await generateFromPrompt({...c,...seed},transportFor(c.language,load))).result.project.files);
  const a=visualProfile(files[0]),b=visualProfile(files[1]);
  assert.deepEqual(a.home.axes,b.home.axes);
  assert(a.home.composition.signature.some(x=>x.startsWith('compact-')),JSON.stringify(a.home.composition));
  assert(b.home.composition.signature.some(x=>x.startsWith('reading-')),JSON.stringify(b.home.composition));
  assert(compareVisualProfiles(a,b).structural<100);
 }
});
test('V19.9 legacy index is refreshed incrementally, owner isolation stays intact',async t=>{
 const {openJobRegistry}=await import('../job-registry.mjs'),{mkdtemp,rm}=await import('node:fs/promises'),{tmpdir}=await import('node:os'),{join}=await import('node:path'),{randomUUID}=await import('node:crypto');
 const dir=await mkdtemp(join(tmpdir(),'xs-v199-index-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const registry=await openJobRegistry({directory:dir}),c=compositionCases[0],p=visualProfile((await generateFromPrompt({...c,...seed},c.transport)).result.project.files);
 async function add(owner,profile){let j=await registry.create(owner);j=await registry.transition(owner,j.id,0,'running');return registry.transition(owner,j.id,1,'completed',randomUUID(),null,profile)}
 const current=await add('owner',p),old=await add('owner',legacy(p)),other=await add('other',legacy(p));
 assert.deepEqual(await registry.legacyVisualProjects('owner',current.id),[old.id]);
 assert.equal((await registry.compareVisual('owner',current.id,p)).compositionCompared,undefined);
 await registry.rememberVisualProfiles('owner',[{id:old.id,revision:0,profile:p},{id:other.id,revision:0,profile:p}]);
 assert.deepEqual(await registry.legacyVisualProjects('owner',current.id),[]);
 const report=await registry.compareVisual('owner',current.id,p);assert.equal(report.compared,1);assert.equal(report.compositionCompared,1);
});
