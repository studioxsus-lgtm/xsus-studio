// Private real browser audit. No user/account records and no public deployment.
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import pack from '@sparticuz/chromium';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {importArchive} from '../archive-import.mjs';
import {visualProfile,compareVisualProfiles} from '../similarity-metric.mjs';
import {scoreDesignView} from '../design-quality-score.mjs';
import {compositionCases} from './fixtures/v19-media-composition-fixtures.mjs';
import {fixtures} from './fixtures/v19-scoped-media-fixtures.mjs';
const seed={colorSeed:'fixed',typographySeed:'fixed',imageSeed:'fixed',componentSeed:'fixed',animationSeed:'fixed',depthSeed:'fixed',brandSeed:'fixed'};
const cases=[...compositionCases,...fixtures.filter(c=>!c.basePrompt)];
const dir=await mkdtemp(join(tmpdir(),'xs-v199-'));
const runtime=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>({id:token}),generate:input=>generateFromPrompt({...input,...seed},cases.find(c=>c.name===input.name).transport)});
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});
const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});await context.route(/^https?:\/\//,r=>r.abort());
const page=await context.newPage();let views=0,controls=0,functions=0,backend=0,scoped=0;const scores=[];
async function receipt(html,width,behavior){
 await page.setContent('<iframe sandbox="allow-scripts" style="border:0;width:'+width+'px;height:850px"></iframe>');
 const r=await page.evaluate(({html,need})=>new Promise((resolve,reject)=>{
  const f=document.querySelector('iframe');let layout=null,fn=null;let settle=null;const timeout=setTimeout(()=>reject(Error('missing measurements')),15000);
  const listener=e=>{if(e.source!==f.contentWindow||e.origin!=='null')return;const d=e.data;
   if(d?.type==='xsus-layout-v1'&&d.ready&&d.design&&!d.pendingImages)layout=d;
   if(/^xsus-behavior-v[123]$/.test(d?.type??'')&&d.ready)fn=d;
   clearTimeout(settle);if(layout&&(!need||fn))settle=setTimeout(()=>{clearTimeout(timeout);window.removeEventListener('message',listener);resolve({layout,fn})},300)};
  window.addEventListener('message',listener);f.srcdoc=html;
 }),{html,need:(behavior?.caseCount??0)>0});
 if(behavior?.caseCount){assert.equal(r.fn.failed,0);assert.equal(r.fn.passed,behavior.caseCount)}
 return {d:r.layout.design,score:scoreDesignView(r.layout),functions:r.fn?.passed??0};
}
const damage=(html,css)=>html.replace('</head>','<style>'+css+'</style></head>');
try{
 for(const c of cases){
  const job=(await runtime.generate('owner',{name:c.name,language:c.language,prompt:c.prompt})).job,files=importArchive((await runtime.download('owner',job.id)).archive).files;
  await runtime.saveVersion('owner',job.id,files,0);
  const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},proof=await runtime.checkPublication('owner',job.id,opts);
  assert(proof.ready);backend+=proof.backendVerification.counts?.passed??0;
  let first=null;
  for(const path of Object.keys(c.expected)){
   const batch=await runtime.previewPublication('owner',job.id,{...opts,paths:[path]});assert(!batch.publicAccess&&!batch.submissionsEnabled);const pg=batch.pages[0];
   for(const width of [390,768,1280]){
    const r=await receipt(pg.html,width,pg.behavior);assert(r.score,JSON.stringify(r.d));views++;functions+=r.functions;scores.push(r.score.score);
    if(c.expected[path]){
     assert.equal(r.d.scopedMediaChecked,1,JSON.stringify({name:c.name,path,width,d:r.d}));scoped++;
     for(const k of ['scopedMediaHidden','scopedMediaCaption','scopedMediaCrop','scopedMediaOverlap'])assert.equal(r.d[k],0,JSON.stringify({name:c.name,path,width,k,d:r.d}));
     if(!first&&/<figure\b[^>]*xs-v193-detail[^>]*xs-v193-scoped/.test(pg.html)&&path!=='index.html')first=pg;
    }else assert.equal(r.d.scopedMediaChecked,undefined);
   }
  }
  if(first)for(const width of [390,768,1280]){
   for(const [css,key] of [
    ['body:not(#qa1#qa2#qa3#qa4) main figure.xs-v193-scoped img{display:none!important}','scopedMediaHidden'],
    ['body:not(#qa1#qa2#qa3#qa4) main figure.xs-v193-scoped figcaption{visibility:hidden!important}','scopedMediaCaption'],
    ['body:not(#qa1#qa2#qa3#qa4) main figure.xs-v193-scoped img{object-fit:cover!important}','scopedMediaCrop'],
    ['body:not(#qa1#qa2#qa3#qa4) main figure.xs-v193-scoped{position:relative!important}body:not(#qa1#qa2#qa3#qa4) main figure.xs-v193-scoped figcaption{position:absolute!important;inset:0 auto auto 0!important;width:100px!important;height:40px!important}','scopedMediaOverlap']
   ]){const r=await receipt(damage(first.html,css),width,first.behavior);assert.equal(r.d[key],1,JSON.stringify({name:c.name,width,key,d:r.d}));assert(r.score.score<=69&&!r.score.targetMet);controls++}
  }
  assert.deepEqual((await runtime.getVersion('owner',job.id,1)).files,files);assert(!(await runtime.getPublication('owner',job.id)).published);
  console.log('PASS',c.name,JSON.stringify({views,scoped,controls,backend,functions,min:Math.min(...scores)}));
 }
 assert(views>=27&&scoped>=27&&controls>=36);console.log(JSON.stringify({views,scoped,controls,backend,functions,min:Math.min(...scores),max:Math.max(...scores)}));
}finally{await context.close();await browser.close();await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})}
