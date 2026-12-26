// Isolated real HTTP response and Chromium keyboard/render probes, with
// reviewed core fixtures. No public external website or customer data.
import assert from 'node:assert/strict';import {mkdtemp,writeFile,mkdir,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join,resolve} from 'node:path';import {request} from 'node:http';import {gunzipSync,brotliDecompressSync} from 'node:zlib';
import {generateFromPrompt} from '../intelligence.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {importArchive} from '../archive-import.mjs';
import {measureAccessibility} from '../performance-accessibility-measurement.mjs';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';import {componentVisualCases,componentTransport} from './fixtures/v7-component-intelligence-fixtures.mjs';
const dir=await mkdtemp(join(tmpdir(),'xs-v717-')),root=resolve(process.argv[2]||'/tmp/xsus-v717-pilot');await mkdir(root,{recursive:true});
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright'),pack=(await import(process.env.CHROMIUM_MODULE||'@sparticuz/chromium')).default;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true}),widths={mobile:390,tablet:768,desktop:1280},rows=[],keyRows=[],transfers=[],projects=[];
const labels={en:'Skip to main content',sq:'Kalo te përmbajtja kryesore',fr:'Aller au contenu principal'};
const raw=(url,encoding,method='GET')=>new Promise((resolve,reject)=>{const r=request(url,{method,headers:{'Accept-Encoding':encoding}},res=>{const chunks=[];res.on('data',c=>chunks.push(c));res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,body:Buffer.concat(chunks)}))});r.on('error',reject);r.end()});
async function receipt(html,width,behavior){
 const context=await browser.newContext({viewport:{width:1440,height:1000},reducedMotion:'reduce'}),page=await context.newPage();await context.route(/^https?:\/\//,r=>r.abort());
 try{
  await page.setContent('<iframe sandbox="allow-scripts" style="border:0;width:'+width+'px;height:850px;transform:scale(.85);transform-origin:top left"></iframe>');
  const e=await page.evaluate(({html,need})=>new Promise((resolve,reject)=>{
   const f=document.querySelector('iframe');let layout=null,fn=null;const timer=setTimeout(()=>reject(Error('missing measurements: '+JSON.stringify({layout,fn}))),15000);
   const listener=e=>{if(e.source!==f.contentWindow||e.origin!=='null')return;const d=e.data;if(d?.type==='xsus-layout-v1'&&d.ready&&d.accessibility&&d.performance)layout=d;if(/^xsus-behavior-v[123]$/.test(d?.type??'')&&d.ready)fn=d;if(layout&&(!need||fn)){window.removeEventListener('message',listener);clearTimeout(timer);resolve({layout,fn})}};
   window.addEventListener('message',listener);f.srcdoc=html;
  }),{html,need:!!behavior});
  assert(e.layout.width<=width&&e.layout.width>=width-40);assert(e.layout.scrollWidth<=e.layout.width+1,JSON.stringify(e.layout));
  if(behavior){assert(e.fn);assert.equal(e.fn.failed,0);assert.equal(e.fn.passed,behavior.caseCount)}
  const a=e.layout.accessibility,p=e.layout.performance;
  assert(a.skipLink&&a.skipTarget&&a.duplicateIds===0&&a.imagesWithoutAlt===0,JSON.stringify(a));assert.equal(a.focusFailures,0,JSON.stringify(a));assert.equal(a.indicatorMissing,0,JSON.stringify(a));assert(a.reducedMotion);assert.equal(a.activeMotion,0);
  assert(p.elements>0&&p.mode==='private-srcdoc');return {a,p,visual:e.layout.visual,functions:e.fn?.passed??0}
 }finally{await context.close()}
}
async function keyboard(url,width,lang){
 const context=await browser.newContext({viewport:{width,height:900},reducedMotion:'reduce'}),p=await context.newPage();await context.route(/^https?:\/\//,r=>r.request().url().startsWith(url.split('/sites/')[0])?r.continue():r.abort());
 try{
  await p.goto(url,{waitUntil:'load'});await p.evaluate(()=>document.fonts.ready);await p.keyboard.press('Tab');
  const first=await p.evaluate(()=>{const e=document.activeElement,s=getComputedStyle(e);return {text:e.textContent.trim(),href:e.getAttribute('href'),cls:e.className,visible:e.getBoundingClientRect().width>1,focus:e.matches(':focus-visible'),outline:s.outlineStyle,width:s.outlineWidth}});assert.equal(first.text,labels[lang]);assert(first.cls==='xsus-skip-link'&&first.visible&&first.focus&&first.outline!=='none'&&parseFloat(first.width)>=1,JSON.stringify(first));
  // Real Tab/Shift+Tab traverses to the next native header control and
  // returns to the skip link; Enter takes the user to the main landmark.
  await p.keyboard.press('Tab');const next=await p.evaluate(()=>{const e=document.activeElement,s=getComputedStyle(e);return {tag:e.tagName,focus:e.matches(':focus-visible'),outline:s.outlineStyle,width:s.outlineWidth}});assert(next.tag!=='BODY'&&next.focus&&next.outline!=='none'&&parseFloat(next.width)>=1,JSON.stringify(next));
  await p.keyboard.press('Shift+Tab');assert.equal(await p.evaluate(()=>document.activeElement.classList.contains('xsus-skip-link')),true);
  await p.keyboard.press('Enter');const target=await p.evaluate(()=>({tag:document.activeElement.tagName,id:document.activeElement.id,hash:location.hash,motion:document.getAnimations().filter(a=>a.playState==='running'&&Number(a.effect?.getComputedTiming()?.duration)>100).length}));
  assert.equal(target.tag,'MAIN',JSON.stringify(target));assert(target.id);assert.equal(target.motion,0);
  let keyboardStops=2;
  for(let n=0;n<20;n++){
   await p.keyboard.press('Tab');
   const stop=await p.evaluate(()=>{const e=document.activeElement;if(!document.hasFocus()||!e||e===document.body||e===document.documentElement)return null;const s=getComputedStyle(e),r=e.getBoundingClientRect();return {tag:e.tagName,skip:e.classList.contains('xsus-skip-link'),focus:e.matches(':focus-visible'),outline:s.outlineStyle,width:s.outlineWidth,shadow:s.boxShadow,visible:r.width>0&&r.height>0,disabled:e.matches(':disabled')}});
   if(!stop||stop.skip)break;
   assert(stop.visible&&!stop.disabled&&stop.focus&&((stop.outline!=='none'&&parseFloat(stop.width)>=1)||stop.shadow!=='none'),JSON.stringify(stop));keyboardStops++;
  }
  const timings=await p.evaluate(()=>{const n=performance.getEntriesByType('navigation')[0];return {load:n?.loadEventEnd>0?Math.round(n.loadEventEnd):null,transfer:n?.transferSize??null,encoded:n?.encodedBodySize??null}});
  return {skip:true,focusVisible:true,landed:true,reducedMotion:true,keyboardStops,timings}
 }finally{await context.close()}
}
try{
 // Negative control in an active real browser: detect intentionally broken
 // focus styling, missing accessible names, duplicate ID and heading level.
 const control=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
 await control.setContent('<!doctype html><html><head><style>body{background:white;color:black}button,input:focus,button:focus{outline:none!important;box-shadow:none!important}</style></head><body><main><h1>Test</h1><h3>Skipped level</h3><button id="duplicate"></button><input id="duplicate"></main></body></html>');
 await control.keyboard.press('Tab');const negative=await control.evaluate(measureAccessibility);assert(negative.focusAvailable&&negative.unnamedControls===2&&negative.duplicateIds===1&&negative.headingJumps===1&&!negative.skipLink&&negative.indicatorMissing>0,JSON.stringify(negative));await control.close();
 console.log('negative control',JSON.stringify({unnamed:negative.unnamedControls,indicatorsMissing:negative.indicatorMissing,duplicates:negative.duplicateIds,headingJumps:negative.headingJumps}));
 for(const [kind,cases,transport] of [['restaurant',visualCases.slice(0,3),visualTransport],['museum',componentVisualCases,componentTransport]]){
  const runtime=await createPersistentRuntime({directory:join(dir,kind),verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),publicOrigin:'https://verified.example.test'});
  const {server}=createPersistentGateway({runtime});await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
  try{
   for(const input of cases){
    const job=await runtime.generate('owner',input),id=job.job.id,files=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,files,0);
    const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};const proof=await runtime.checkPublication('owner',id,opts);assert(proof.ready&&proof.backendVerification.status==='passed');
    const paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort(),key=kind+'-'+input.language;
    const pub=await runtime.mutatePublication('owner',id,{...opts,action:'publish',approved:true});assert(pub.published===true&&pub.indexable===false);
    for(const path of paths){
     const url=base+'/sites/'+id+'/'+path,plain=await raw(url,'identity'),gzip=await raw(url,'gzip'),br=await raw(url,'br');
     assert(plain.status===200&&gzip.status===200&&br.status===200);assert.equal(br.headers['content-encoding'],'br');const normalize=bytes=>bytes.toString().replace(/(name="requestId" value=")[a-f0-9-]{36}("\s*\/?>)/gi,'$1REQUEST-ID$2');assert.equal(normalize(gunzipSync(gzip.body)),normalize(plain.body));assert.equal(normalize(brotliDecompressSync(br.body)),normalize(plain.body));assert.equal(br.headers['cache-control'],'no-store');assert.equal(br.headers['x-xsus-release'],pub.release);
     transfers.push({key,path,plain:plain.body.length,gzip:gzip.body.length,br:br.body.length});
     const now={...opts,expectedRelease:pub.release},preview=await runtime.previewPublication('owner',id,{...now,paths:[path]});assert(!preview.publicAccess&&!preview.submissionsEnabled);
     const pg=preview.pages[0];for(const [device,width] of Object.entries(widths)){
      rows.push({key,path,device,width,...await receipt(pg.html,width,pg.behavior)});
      keyRows.push({key,path,device,width,...await keyboard(url,width,input.language)});
     }
    }
    await runtime.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:pub.release});assert.equal((await raw(base+'/sites/'+id+'/index.html','br')).status,404);
    projects.push({key,pages:paths.length,backend:proof.backendVerification.counts.passed});console.log('verified',key);
   }
  }finally{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic()}
 }
 const result={projects:projects.length,pages:projects.reduce((n,x)=>n+x.pages,0),previewViews:rows.length,keyboardViews:keyRows.length,keyboardStops:keyRows.reduce((n,x)=>n+x.keyboardStops,0),functions:rows.reduce((n,x)=>n+x.functions,0),backend:projects.reduce((n,x)=>n+x.backend,0),plainBytes:transfers.reduce((n,x)=>n+x.plain,0),gzipBytes:transfers.reduce((n,x)=>n+x.gzip,0),brBytes:transfers.reduce((n,x)=>n+x.br,0),brSmaller:transfers.filter(x=>x.br<x.gzip).length,focusChecks:rows.reduce((n,x)=>n+x.a.focusChecked,0),focusUnavailableViews:rows.filter(x=>!x.a.focusAvailable).length,focusFailures:rows.reduce((n,x)=>n+x.a.focusFailures,0),indicatorChecked:rows.reduce((n,x)=>n+x.a.indicatorChecked,0),indicatorMissing:rows.reduce((n,x)=>n+x.a.indicatorMissing,0),indicatorUncertain:rows.reduce((n,x)=>n+x.a.indicatorUncertain,0),unnamed:rows.reduce((n,x)=>n+x.a.unnamedControls,0),headingJumps:rows.reduce((n,x)=>n+x.a.headingJumps,0),contrastChecked:rows.reduce((n,x)=>n+x.visual.contrastChecked,0),contrastUncertain:rows.reduce((n,x)=>n+x.visual.contrastUncertain,0),loadMeasured:rows.filter(x=>x.p.loadMs!==null).length,publicLoadMeasured:keyRows.filter(x=>x.timings.load!==null).length};
 await writeFile(join(root,'report.json'),JSON.stringify({result,projects,rows,keyRows,transfers,negative},null,2));console.log(JSON.stringify(result))
}finally{await browser.close();await rm(dir,{recursive:true,force:true})}
