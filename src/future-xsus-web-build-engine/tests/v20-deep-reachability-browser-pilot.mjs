import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import pack from '@sparticuz/chromium';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {importArchive} from '../archive-import.mjs';
import {measureDeepReachability} from '../deep-reachability.mjs';
import {scoreDesignView,checkedReachability} from '../design-quality-score.mjs';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
const seed={colorSeed:'fixed',typographySeed:'fixed',imageSeed:'fixed',componentSeed:'fixed',animationSeed:'fixed',depthSeed:'fixed',brandSeed:'fixed'};
const dir=await mkdtemp(join(tmpdir(),'xs-v205-'));
const runtime=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>({id:token}),generate:input=>generateFromPrompt({...input,...seed},visualTransport)});
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});
const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'});await context.route(/^https?:\/\//,r=>r.abort());
const page=await context.newPage();let views=0,functions=0,backend=0,controls=0,damaged=0,compared=0;const scores=[];
async function receipt(html,width,behavior){
 await page.setContent('<iframe sandbox="allow-scripts" style="border:0;width:'+width+'px;height:850px"></iframe>');
 const r=await page.evaluate(({html,need})=>new Promise((resolve,reject)=>{
  const f=document.querySelector('iframe');let layout=null,fn=null;let settle=null;const timeout=setTimeout(()=>reject(Error('missing measurements')),15000);
  const listener=e=>{if(e.source!==f.contentWindow||e.origin!=='null')return;const d=e.data;
   if(d?.type==='xsus-layout-v1'&&d.ready&&d.design&&d.reachability&&!d.pendingImages)layout=d;
   if(/^xsus-behavior-v[123]$/.test(d?.type??'')&&d.ready)fn=d;
   clearTimeout(settle);if(layout&&(!need||fn))settle=setTimeout(()=>{clearTimeout(timeout);window.removeEventListener('message',listener);resolve({layout,fn})},300)};
  window.addEventListener('message',listener);f.srcdoc=html;
 }),{html,need:(behavior?.caseCount??0)>0});
 if(behavior?.caseCount){assert.equal(r.fn.failed,0);assert.equal(r.fn.passed,behavior.caseCount)}
 return {r:r.layout.reachability,score:scoreDesignView(r.layout),functions:r.fn?.passed??0,visual:r.layout.visual};
}
const append=(html,blocked)=>html.replace('</main>','<div style="margin-top:1300px;position:relative;background:#fff;color:#111;min-height:120px;padding:0;display:block"><a href="#xs-qa-target" style="display:inline-flex;width:160px;height:60px;background:white;color:#111">QA item</a><div id="xs-qa-target" style="height:40px"></div>'+(blocked?'<div style="position:absolute;background:#fff;top:0;left:0;width:180px;height:80px;z-index:10"></div>':'')+'</div></main>');
try{
 // Absolute covering element below fold; normal and damaged states. Browser
 // probe preserves the exact initial scroll position, and skips hidden controls.
 for(const width of [390,768,1280]){
  await page.setViewportSize({width,height:800});
  await page.setContent('<main style="margin:0"><div style="height:1250px"></div><section style="position:relative"><button style="width:160px;height:60px">Accessible</button><div style="height:100px"></div></section><details><summary>Closed</summary><button style="pointer-events:none">Hidden</button></details></main>');
  const before=await page.evaluate(measureDeepReachability);assert(before.checked>=1&&!before.blocked,JSON.stringify(before));assert.equal(await page.evaluate(()=>scrollY),0);
  await page.evaluate(()=>{const e=document.createElement('div');e.style='position:absolute;inset:0 auto auto 0;width:160px;height:60px;background:blue;z-index:10';document.querySelector('section').append(e)});
  const after=await page.evaluate(measureDeepReachability);assert.equal(after.blocked,1,JSON.stringify(after));assert.equal(await page.evaluate(()=>scrollY),0);damaged++;compared++;
 }
 await page.setViewportSize({width:1440,height:1000});
 const cases=visualCases.slice(0,3);
 for(const c of cases){
  const job=(await runtime.generate('owner',{name:'V20.5 QA '+c.language,language:c.language,prompt:c.prompt})).job,files=importArchive((await runtime.download('owner',job.id)).archive).files;
  await runtime.saveVersion('owner',job.id,files,0);
  const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},proof=await runtime.checkPublication('owner',job.id,opts);
  assert(proof.ready);backend+=proof.backendVerification.counts?.passed??0;
  let first=true;
  for(const path of Object.keys(files).filter(p=>p.endsWith('.html'))){
   const batch=await runtime.previewPublication('owner',job.id,{...opts,paths:[path]});assert(!batch.publicAccess&&!batch.submissionsEnabled);const pg=batch.pages[0];assert(pg.html.includes('xsus-viewport-reachability'));
   for(const width of [390,768,1280]){
    const r=await receipt(pg.html,width,pg.behavior);assert(r.score&&checkedReachability(r.r),JSON.stringify(r));assert.equal(r.r.blocked,0,JSON.stringify({name:c.language,path,width,r:r.r}));views++;functions+=r.functions;controls+=r.r.checked;scores.push(r.score.score);
    if(first){
     const a=await receipt(append(pg.html,false),width,pg.behavior),b=await receipt(append(pg.html,true),width,pg.behavior);
     assert(a.r.checked>=1&&a.r.blocked===0,JSON.stringify(a));assert(b.r.blocked>=1,JSON.stringify(b));assert(b.score.score<=69&&!b.score.targetMet);damaged++;compared++;
    }
   }first=false;
  }
  assert.deepEqual((await runtime.getVersion('owner',job.id,1)).files,files);assert(!(await runtime.getPublication('owner',job.id)).published);
  console.log('PASS',c.language,JSON.stringify({views,controls,damaged,compared,backend,functions,min:Math.min(...scores)}));
 }
 assert(views>=9&&damaged===12&&controls>0);console.log(JSON.stringify({views,controls,damaged,compared,backend,functions,min:Math.min(...scores),max:Math.max(...scores)}));
}finally{await context.close();await browser.close();await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})}
