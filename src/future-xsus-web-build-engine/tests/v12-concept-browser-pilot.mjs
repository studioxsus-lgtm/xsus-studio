// Explicit, disposable loopback HTTP/Chromium verification, no real data,
// no internet publication, no paid services. Core contracts are fixtures.
import assert from 'node:assert/strict';
import {mkdtemp,rm,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {chromium} from 'playwright-core';
import pack from '@sparticuz/chromium';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {createAdmission} from '../admission.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {importArchive} from '../archive-import.mjs';
import {actualVisualIdentity} from '../design-diversity.mjs';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
const dir=await mkdtemp(join(tmpdir(),'xs-v121-'));
const out=resolve(process.argv[2]??'/tmp/xsus-v121-preview');await mkdir(out,{recursive:true});
const cfg={directory:dir,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,visualTransport),publicOrigin:'https://verified.example.test'};
const runtime=await createPersistentRuntime(cfg);
const {server}=createPersistentGateway({runtime,admission:createAdmission({maxRssBytes:1024*1024*1024})});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});
const variants=[
 [0,'DESIGN STYLE: premium and minimalist','STYLE: warm and editorial'],
 [1,'STILI: elegant dhe minimalist','STILI: mikpritës dhe revistore'],
 [2,'STYLE: élégant et minimaliste','STYLE: chaleureux et éditorial']
];
let views=0,backend=0,privatePaths=0;const results=[];
const ctx=await browser.newContext({reducedMotion:'reduce'});await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(base+'/sites/')?r.continue():r.abort());
const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e.message)));
try{
 for(const [i,...styles] of variants){
  const c=visualCases[i],pair=[];
  for(const [j,style] of styles.entries()){
   const id=(await runtime.generate('owner',{name:'V12 concept QA',language:c.language,prompt:c.prompt+'\n'+style})).job.id;
   const files=importArchive((await runtime.download('owner',id)).archive).files,identity=actualVisualIdentity(files);
   const paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort();assert.equal(paths.length,3);await runtime.saveVersion('owner',id,files,0);
   const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
   const proof=await runtime.checkPublication('owner',id,opts);assert(proof.ready&&proof.backendVerification.status==='passed',JSON.stringify(proof));backend+=proof.backendVerification.counts?.passed??0;
   assert.equal((await runtime.getPublication('owner',id)).published,false);
   const pub=await runtime.mutatePublication('owner',id,{...opts,action:'publish',approved:true});assert(pub.published&&!pub.indexable);
   try{
    let shape=null;
    for(const path of paths)for(const width of [390,768,1280]){
     await page.setViewportSize({width,height:900});
     const response=await page.goto(base+'/sites/'+id+'/'+path,{waitUntil:'load'});assert.equal(response?.status(),200);
     await page.evaluate(()=>document.fonts.ready);
     const report=await page.evaluate(()=>{
      const hero=document.querySelector('main>section[data-section-kind="hero"],main>.xs-brief-hero'),h=hero?.querySelector('h2'),art=hero?.querySelector('.xs-hero-art,.xs-brief-art'),box=x=>{if(!x)return null;const r=x.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(v=>Math.round(v/8))};
      return {overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,main:document.querySelectorAll('main').length,h1:document.querySelectorAll('main h1').length,invalidImages:[...document.images].filter(x=>!x.complete||!x.naturalWidth).length,geometry:[box(hero),box(h),box(art),hero?getComputedStyle(hero).gridTemplateColumns:null]};
     });
     assert(report.overflow<=1,JSON.stringify({path,width,report}));assert.equal(report.main,1);assert.equal(report.h1,1);assert.equal(report.invalidImages,0);
     if(path==='index.html'){await page.screenshot({path:join(out,c.language+'-'+j+'-'+width+'.png'),animations:'disabled'});if(width===1280)shape=report.geometry}
     views++;
    }
    assert(shape);pair.push({axes:identity.axes,shape});
   }finally{
    await runtime.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:pub.release});
    for(const path of paths){assert.equal((await fetch(base+'/sites/'+id+'/'+path)).status,404);privatePaths++}
   }
   assert.deepEqual((await runtime.getVersion('owner',id,1)).files,files);
  }
  assert.notDeepEqual(pair[0].axes,pair[1].axes);assert.notDeepEqual(pair[0].shape,pair[1].shape);results.push({language:c.language,pair});
 }
 assert.equal(views,54);assert.equal(privatePaths,18);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({views,backend,privatePaths,results},null,2));
}finally{await ctx.close();await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})}
