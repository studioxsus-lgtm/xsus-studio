// Final V7 release audit. Real engine and localhost HTTP/Chromium; only the
// upstream core transport and account identity are isolated fixtures.
// No production data, external requests or internet-public releases.
import assert from 'node:assert/strict';
import {mkdtemp, mkdir, writeFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {createAdmission} from '../admission.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {importArchive} from '../archive-import.mjs';
import {actualVisualIdentity} from '../design-diversity.mjs';
import {sectorHeroModes} from '../sector-visual-recipes.mjs';
import {visualProfile, compareVisualProfiles, similarityThreshold} from '../similarity-metric.mjs';
import {scoreDesignView, summarizeDesignQuality, designTarget} from '../design-quality-score.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {validateProject} from '../quality.mjs';
import {universalSectors as standard} from './fixtures/v7-universal-sector-fixtures.mjs';
import {universalSectors as independent} from './fixtures/v7184-independent-fixtures.mjs';
const universalSectors=process.env.XSUS_AUDIT_INDEPENDENT==='1'?independent:standard;
import {evaluateProductionBenchmark} from './v7-production-verification-gate.mjs';
const sector=process.argv[4]??'restaurant';assert(Object.hasOwn(universalSectors,sector));const {cases:visualCases,transport:visualTransport}=universalSectors[sector];
const count=Number(process.argv[2]??100); assert(Number.isSafeInteger(count)&&count>0&&count<=100);
const root=resolve(process.argv[3]??'/tmp/xsus-v718-audit');
await mkdir(join(root,'screenshots'),{recursive:true});
const dir=await mkdtemp(join(tmpdir(),'xs-v718-'));
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright-core');
const pack=(await import(process.env.CHROMIUM_MODULE||'@sparticuz/chromium')).default;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});
const cfg={directory:dir,verifyIdentity:async token=>['owner','other','locale-owner'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt(input,visualTransport),publicOrigin:'https://verified.example.test'};
let runtime=await createPersistentRuntime(cfg);
const {server}=createPersistentGateway({runtime,admission:createAdmission({maxRssBytes:1024*1024*1024})});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},widths={mobile:390,tablet:768,desktop:1280};
const projects=[],errors=[],pairs=[],profileSet=new Set(),axesSet=new Set(),geometrySet=new Set();
let contract;
const hash=v=>createHash('sha256').update(v).digest('hex');
const shape=()=>{const hero=document.querySelector('main>section[data-section-kind="hero"],main>.xs-brief-hero'),heading=hero?.querySelector('h2'),art=hero?.querySelector('.xs-hero-art,.xs-brief-art'),header=document.querySelector('header'),cards=document.querySelector('main>section[data-section-kind=features] .items,main>section .xs-flex-cards'),st=x=>x?getComputedStyle(x):null,box=x=>{if(!x)return null;const r=x.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(v=>Math.round(v/8))};return {heroGrid:st(hero)?.gridTemplateColumns,heroAlign:st(hero)?.textAlign,heroBox:box(hero),textBox:box(heading),artBox:box(art),artDisplay:st(art)?.display,navDirection:st(header)?.flexDirection,cardsGrid:st(cards)?.gridTemplateColumns,cardsCount:cards?.querySelectorAll('article').length}};
const workers=await Promise.all(Object.entries(widths).map(async ([device,width])=>{
 const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});await context.route(/^https?:\/\//,r=>r.request().url().startsWith(base+'/sites/')?r.continue():r.abort());
 return {device,width,context,page:await context.newPage(),publicPage:await context.newPage()};
}));
async function receipt(w,html,behavior,path){
 const {page,width,device}=w;
 await page.setContent('<iframe sandbox="allow-scripts" style="border:0;width:'+width+'px;height:850px;transform:scale(.85);transform-origin:top left"></iframe>');
 const result=await page.evaluate(({html,need})=>new Promise((resolve,reject)=>{
  const f=document.querySelector('iframe');let layout=null,fn=null;
  const timer=setTimeout(()=>reject(Error('missing receipt')),15000);
  const listener=e=>{if(e.source!==f.contentWindow||e.origin!=='null')return;const d=e.data;if(d?.type==='xsus-layout-v1'&&d.ready&&d.design&&d.performance&&d.accessibility)layout=d;if(/^xsus-behavior-v[123]$/.test(d?.type??'')&&d.ready)fn=d;if(layout&&(!need||fn)){window.removeEventListener('message',listener);clearTimeout(timer);resolve({layout,fn})}};
  window.addEventListener('message',listener);f.srcdoc=html;
 }),{html,need:(behavior?.caseCount??0)>0});
 const e=result.layout,score=scoreDesignView(e),fn=result.fn;
 const responsive=e.width>=width-40&&e.width<=width&&e.scrollWidth<=e.width+1&&e.errors===0&&e.brokenImages===0&&e.unlabelledFields===0&&e.mainCount===1&&e.headingCount===1&&e.visual.clippedText===0&&e.visual.navigationFailures===0;
 const functional=(behavior?.caseCount??0)===(fn?.passed??0)&&(fn?.failed??0)===0;
 const accessibility=e.accessibility.skipLink&&e.accessibility.skipTarget&&e.accessibility.unnamedControls===0&&e.accessibility.duplicateIds===0&&e.accessibility.headingJumps===0&&e.accessibility.imagesWithoutAlt===0&&e.accessibility.reducedMotion&&e.accessibility.activeMotion===0;
 return {path,device,width,evidence:e,score,functions:fn?.passed??0,expectedFunctions:behavior?.caseCount??0,responsive,functional,accessibility};
}
async function renderPublic(w,url,key,path){
 const p=w.publicPage;await p.setViewportSize({width:w.width,height:900});
 try{
  const errs=[];const record=e=>errs.push(String(e.message));p.on('pageerror',record);
  try{
   const response=await p.goto(url,{waitUntil:'load',timeout:15000});assert.equal(response?.status(),200);
   await p.evaluate(()=>document.fonts.ready);
   const geometry=await p.evaluate(shape),info=await p.evaluate(()=>({main:document.querySelectorAll('main').length,h1:document.querySelectorAll('main h1').length,overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth}));
   await p.keyboard.press('Tab');const focus=await p.evaluate(()=>{const e=document.activeElement,s=getComputedStyle(e);return e?.classList.contains('xsus-skip-link')&&e.matches(':focus-visible')&&s.outlineStyle!=='none'&&parseFloat(s.outlineWidth)>=1});
   await p.keyboard.press('Enter');const skip=await p.evaluate(()=>document.activeElement?.tagName==='MAIN');
   // Return to the top without an active focus ring before recording image.
   await p.evaluate(()=>{document.activeElement?.blur();window.scrollTo(0,0)});
   let screenshotHash=null;
   if(path==='index.html'){const bytes=await p.screenshot({path:join(root,'screenshots',key+'-'+w.device+'.jpg'),type:'jpeg',quality:75,animations:'disabled'});screenshotHash=hash(bytes)}
   return {path,device:w.device,geometry,...info,focus,skip,errors:errs,screenshotHash};
  }finally{p.off('pageerror',record)}
 }finally{await p.setViewportSize({width:1440,height:1000})}
}
function universalGate(r){
 if(sector==='restaurant')return evaluateProductionBenchmark(r);
 const complete=r.generatedSame===100&&r.localeControls===2&&r.sourceContractsPreserved===100&&r.errors===0;
 const checks={sampleSize:complete,sourceContracts:r.sourceContractsPreserved===100,composition:r.originalProjects===102&&r.reservationAxes===100&&r.renderedHomeGeometry===100&&r.specializedProjects>0,diversity:r.sourceProfiles===100&&r.pairs===4950&&r.similarPairs===0,quality:r.siteTargets===102&&r.minScore>=85,previews:r.privateViews===3*r.pages&&r.responsivePassed===r.privateViews&&r.accessibilityPassed===r.privateViews,functions:r.functions===r.expectedFunctions&&r.failedFunctionViews===0,backend:r.checksReady===102&&r.backendPassed>=102,release:r.publicHead===r.pages&&r.publicViews===306&&r.publicViewsPassed===306&&r.unpublished===102,runIntegrity:r.errors===0};
 return {version:1,sector,checks,ready:Object.values(checks).every(Boolean),blocked:Object.keys(checks).filter(k=>!checks[k])};}
function report(){
 const same=projects.filter(p=>p.group==='identical'),rows=projects.flatMap(p=>p.rows??[]),pub=projects.flatMap(p=>p.public??[]);
 return {sector,requested:count,generatedSame:same.length,localeControls:projects.length-same.length,refinedProjects:projects.filter(p=>p.refined).length,originalProjects:projects.filter(p=>p.original).length,stockImages:new Set(projects.map(p=>p.stockImage).filter(Boolean)).size,specializedProjects:same.filter(p=>p.specialized).length,sourceProfiles:profileSet.size,reservationAxes:axesSet.size,renderedHomeGeometry:geometrySet.size,pairs:pairs.length,similarPairs:pairs.filter(p=>p.similar).length,nearestMax:pairs.length?Math.max(...pairs.map(p=>p.score)):null,nearestAverage:pairs.length?Math.round(pairs.reduce((s,p)=>s+p.score,0)/pairs.length*10)/10:null,similarityThreshold,designTarget,pages:projects.reduce((n,p)=>n+(p.paths?.length??0),0),privateViews:rows.length,responsivePassed:rows.filter(r=>r.responsive).length,accessibilityPassed:rows.filter(r=>r.accessibility).length,viewTargets:rows.filter(r=>r.score?.targetMet).length,siteTargets:projects.filter(p=>p.quality?.targetMet).length,identicalSiteTargets:same.filter(p=>p.quality?.targetMet).length,minScore:rows.filter(r=>r.score).length?Math.min(...rows.filter(r=>r.score).map(r=>r.score.score)):null,functions:rows.reduce((s,r)=>s+r.functions,0),expectedFunctions:rows.reduce((s,r)=>s+r.expectedFunctions,0),failedFunctionViews:rows.filter(r=>!r.functional).length,backendPassed:projects.reduce((s,p)=>s+(p.backend?.passed??0),0),sourceContractsPreserved:same.filter(p=>p.contractPreserved).length,checksReady:projects.filter(p=>p.ready).length,publicHead:projects.reduce((s,p)=>s+(p.headPassed??0),0),publicViews:pub.length,publicViewsPassed:pub.filter(p=>p.focus&&p.skip&&p.main===1&&p.h1===1&&p.overflow<=1&&!p.errors.length).length,unpublished:projects.filter(p=>p.unpublished).length,errors:errors.length};
}
async function checkpoint(){await writeFile(join(root,'report.json'),JSON.stringify({result:report(),gate:universalGate(report()),projects,pairs,errors},null,2))}
try{
 for(let i=0;i<count+2;i++){
  const group=i<count?'identical':'locale-control',input=i<count?visualCases[0]:visualCases[i-count+1],key=String(i+1).padStart(3,'0')+'-'+input.language;
  if(i===50){await runtime.flushTraffic();const replacement=await createPersistentRuntime(cfg); // registry restart check using independent read; gateway keeps live runtime
   const first=projects[0];if(first?.id){const saved=await replacement.getVersion('owner',first.id,1);assert.equal(hash(JSON.stringify(saved.files)),first.sourceDigest)}}
  const owner=group==='identical'?'owner':'locale-owner';
  const project={key,group,locale:input.language,rows:[],public:[],headPassed:0};let pub=null;
  try{
   const a=await runtime.generate(owner,input);project.id=a.job.id;assert.equal(a.publicationAuthorized,false);
   const files=importArchive((await runtime.download(owner,project.id)).archive).files;assert(validateProject(files).valid);assert(collectionSourceState(files).ok);
   const current={pages:Object.keys(files).filter(p=>p.endsWith('.html')).sort(),features:websiteFeatures(files),schema:collectionSourceState(files).records.map(({id,schema,path})=>({id,schema,path}))};
   project.paths=current.pages;project.refined=files['index.html'].includes('xs-original-refined');project.original=files['index.html'].includes('xs-original-composition');project.specialized=sectorHeroModes.includes(actualVisualIdentity(files)?.axes?.[0]);const photo=/<figure class="xs-owner-cover xs-ai-stock"><img src="([^"]+)/.exec(files['index.html']);project.stockImage=photo?hash(photo[1]):null;project.sourceDigest=hash(JSON.stringify(files));
   if(group==='identical'){if(!contract)contract=current;project.contractPreserved=JSON.stringify(current)===JSON.stringify(contract);assert(project.contractPreserved)}
   project.profile=visualProfile(files);assert(project.profile);
   if(group==='identical'){axesSet.add(JSON.stringify(actualVisualIdentity(files)));profileSet.add(JSON.stringify(project.profile));for(const old of projects.filter(p=>p.group==='identical'&&p.profile)){const c=compareVisualProfiles(old.profile,project.profile);assert(c);pairs.push({a:old.key,b:key,...c})}}
   await runtime.saveVersion(owner,project.id,files,0);
   if(i===0)await assert.rejects(runtime.download('other',project.id),/not found/i);
   const proof=await runtime.checkPublication(owner,project.id,opts);
   project.ready=proof.ready&&proof.backendVerification.status==='passed';project.backend=proof.backendVerification.counts;assert(project.ready,JSON.stringify(proof));
   assert.equal((await runtime.getPublication(owner,project.id)).published,false);
   // Production publication path, but only on the localhost disposable server.
   pub=await runtime.mutatePublication(owner,project.id,{...opts,action:'publish',approved:true});assert(pub.published===true&&pub.indexable===false);
   for(const path of project.paths){
    const url=base+'/sites/'+project.id+'/'+path;
    const h=await fetch(url,{method:'HEAD',headers:{'accept-encoding':'br'}});assert(h.status===200&&h.headers.get('x-xsus-release')===pub.release&&h.headers.get('content-type').includes('text/html'));project.headPassed++;
    const preview=await runtime.previewPublication(owner,project.id,{...opts,expectedRelease:pub.release,paths:[path]});assert(!preview.publicAccess&&!preview.submissionsEnabled);
    const pg=preview.pages[0];
    const results=await Promise.allSettled(workers.map(w=>receipt(w,pg.html,pg.behavior,path)));for(const r of results){if(r.status==='fulfilled')project.rows.push(r.value);else errors.push({key,path,stage:'preview',message:String(r.reason)})}
    if(path==='index.html'){
     const results=await Promise.allSettled(workers.map(w=>renderPublic(w,url,key,path)));for(const r of results){if(r.status==='fulfilled')project.public.push(r.value);else errors.push({key,path,stage:'public',message:String(r.reason)})}
     if(group==='identical'){const home=project.public.find(p=>p.device==='desktop');if(home)geometrySet.add(JSON.stringify(home.geometry))}
    }
   }
   project.quality=summarizeDesignQuality({rows:project.rows,total:project.paths.length*3,status:'complete'});
  }catch(e){errors.push({key,stage:'project',message:String(e.stack??e)})}
  finally{
   if(pub?.published){try{await runtime.mutatePublication(owner,project.id,{action:'unpublish',approved:true,expectedRelease:pub.release});const h=await fetch(base+'/sites/'+project.id+'/index.html',{method:'HEAD'});project.unpublished=h.status===404;assert(project.unpublished)}catch(e){errors.push({key,stage:'unpublish',message:String(e)})}}
   projects.push(project);await checkpoint();if((i+1)%5===0||i===count+1)console.log(JSON.stringify(report()));
  }
 }
 const gate=universalGate(report());console.log('FINAL',JSON.stringify({result:report(),gate}));if(!gate.ready)process.exitCode=1;
}finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})}
