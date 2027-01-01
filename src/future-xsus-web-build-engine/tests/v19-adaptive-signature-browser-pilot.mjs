// Disposable real Chromium + HTTP proof; no external publishing or customer data.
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
import {cases,transportFor} from './fixtures/v19-adaptive-signature-fixtures.mjs';
const dir=await mkdtemp(join(tmpdir(),'xs-v192-')),out=resolve(process.argv[2]??'/tmp/xsus-v192-preview');await mkdir(out,{recursive:true});
const cfg={directory:dir,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt({...input,colorSeed:'fixed',typographySeed:'fixed',imageSeed:'fixed',componentSeed:'fixed',animationSeed:'fixed',depthSeed:'fixed',brandSeed:'fixed'},transportFor(input.language,Number(input.name.split('-').at(-1)))),publicOrigin:'https://verified.example.test'};
const runtime=await createPersistentRuntime(cfg);
const {server}=createPersistentGateway({runtime,admission:createAdmission({maxRssBytes:1024*1024*1024})});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});
const ctx=await browser.newContext({reducedMotion:'reduce'});await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(base+'/sites/')?r.continue():r.abort());
const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e.message)));
let views=0,backend=0,withdrawn=0,changes=0;
const reports=[];
try{
 for(const c of cases){
  const axes=[],desktop=[];
  for(const load of [0,1,3]){
   const id=(await runtime.generate('owner',{name:'V192-'+c.language+'-'+load,language:c.language,prompt:c.prompt})).job.id;
   const files=importArchive((await runtime.download('owner',id)).archive).files;axes.push(actualVisualIdentity(files).axes);
   await runtime.saveVersion('owner',id,files,0);
   const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},proof=await runtime.checkPublication('owner',id,opts);
   assert(proof.ready&&proof.backendVerification.status==='passed',JSON.stringify(proof));backend+=proof.backendVerification.counts?.passed??0;
   assert.equal((await runtime.getPublication('owner',id)).published,false);
   const pub=await runtime.mutatePublication('owner',id,{...opts,action:'publish',approved:true});assert(pub.published&&!pub.indexable);
   const paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort();
   try{
    for(const path of paths)for(const width of [390,768,1280]){
     await page.setViewportSize({width,height:900});assert.equal((await page.goto(base+'/sites/'+id+'/'+path,{waitUntil:'load'}))?.status(),200);
     await page.evaluate(()=>document.fonts.ready);
     const report=await page.evaluate(()=>{
      const hero=document.querySelector('main>section[data-section-kind="hero"],main>.xs-brief-hero'),h=hero?.querySelector('h2'),art=hero?.querySelector('.xs-hero-art,.xs-brief-art'),copy=hero?.querySelector('.xs-hero-copy,.xs-flex-hero-copy'),p=copy?.querySelector('p'),cta=copy?.querySelector('.xs-hero-actions,.xs-brief-actions'),rect=e=>e?e.getBoundingClientRect():null;
      const boxes=[h,p,cta,art].filter(e=>e&&e.getBoundingClientRect().width>0&&e.getBoundingClientRect().height>0).map(rect);
      const overlap=boxes.some((a,i)=>boxes.slice(i+1).some(b=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2));
      return {overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,main:document.querySelectorAll('main').length,h1:document.querySelectorAll('main h1').length,invalidImages:[...document.images].filter(x=>!x.complete||!x.naturalWidth).length,overlap,copyDisplay:copy?getComputedStyle(copy).display:null,classes:hero?.className,copyWidth:rect(copy)?.width,artWidth:rect(art)?.width,artHeight:rect(art)?.height,copyX:rect(copy)?.x,artX:rect(art)?.x,heading:h?.textContent,bodyLength:p?.textContent.length??0,grid:hero?getComputedStyle(hero).gridTemplateColumns:null,links:cta?.querySelectorAll('a').length??0};
     });
     assert(report.overflow<=1&&!report.overlap&&report.main===1&&report.h1===1&&report.invalidImages===0,JSON.stringify({path,width,load,report}));
     if(path==='index.html'){
      assert(report.links===2,JSON.stringify(report));
      if(load===0||load===3){assert(report.classes.includes(load===0?'xs-v192-compact':'xs-v192-reading'));assert.equal(report.copyDisplay,'block');assert(report.copyWidth>0&&report.artWidth>0);}
      if(width===1280)desktop.push(report);
      await page.screenshot({path:join(out,c.language+'-'+load+'-'+width+'.png'),animations:'disabled'});
     }views++;
    }
   }finally{
    await runtime.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:pub.release});
    for(const path of paths){assert.equal((await fetch(base+'/sites/'+id+'/'+path)).status,404);withdrawn++}
   }
   assert.deepEqual((await runtime.getVersion('owner',id,1)).files,files);
  }
  assert.deepEqual(axes[0],axes[2]);
  const [compact,balanced,rich]=desktop;
  assert.equal(compact.heading,rich.heading);assert(compact.bodyLength===0&&rich.bodyLength>balanced.bodyLength);
  if(c.language==='fr')assert(rich.artHeight>compact.artHeight+20,JSON.stringify({compact,rich}));
  else assert(rich.copyWidth>compact.copyWidth+50&&rich.artWidth<compact.artWidth-50,JSON.stringify({compact,rich}));
  changes++;reports.push({language:c.language,axes:axes[0],compact,balanced,rich});
  console.log('PASS',c.language,views,backend);
 }
 assert.equal(views,81);assert.equal(withdrawn,27);assert.equal(changes,3);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({views,backend,withdrawn,changes,reports},null,2));
}finally{await ctx.close();await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})}
