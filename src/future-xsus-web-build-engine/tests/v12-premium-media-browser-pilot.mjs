// Disposable real Chromium and engine storage/HTTP proof. No internet publication.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,rm,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {chromium} from 'playwright-core';
import pack from '@sparticuz/chromium';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {createAdmission} from '../admission.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {stockImageInfo} from '../image-intelligence.mjs';
import {importArchive} from '../archive-import.mjs';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
const dir=await mkdtemp(join(tmpdir(),'xs-v123-')),out=resolve(process.argv[2]??'/tmp/xsus-v123-preview');await mkdir(out,{recursive:true});
const cases=[
 [0,'premium and minimalist','Images: pizza','family-dining','preserve-detail'],
 [1,'mikpritës dhe revistore','Imazhet: tavolinë restoranti','neighborhood-bistro','immersive'],
 [2,'technique et audacieux','Images : plat gastronomique','fine-dining','preserve-detail'],
 [3,'cinematic and elegant','Image subject: sandwich','quick-service','preserve-detail'],
 [4,'minimalist dhe teknik','Imazhet: asnjë',null,null],
 [5,'élégant et chaleureux','Images : galerie de musée',null,null]
];
const runtime=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,visualTransport),publicOrigin:'https://verified.example.test'});
const {server}=createPersistentGateway({runtime,admission:createAdmission({maxRssBytes:1024*1024*1024})});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});
const ctx=await browser.newContext({reducedMotion:'reduce'});await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(base+'/sites/')?r.continue():r.abort());
const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e.message)));
let views=0,images=0,backend=0,privatePaths=0;const observations=[];
try{
 for(const [i,style,request,id,mode] of cases){
  const c=visualCases[i],project=(await runtime.generate('owner',{name:'V12.3 Media QA '+i,language:c.language,prompt:c.prompt+'\nDESIGN STYLE: '+style+'\n'+request})).job.id;
  const files=importArchive((await runtime.download('owner',project)).archive).files,paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort();
  assert.equal(paths.length,3);await runtime.saveVersion('owner',project,files,0);
  const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},proof=await runtime.checkPublication('owner',project,opts);
  assert(proof.ready&&proof.backendVerification.status==='passed',JSON.stringify(proof));backend+=proof.backendVerification.counts?.passed??0;
  const pub=await runtime.mutatePublication('owner',project,{...opts,action:'publish',approved:true});assert(pub.published&&!pub.indexable);
  try{
   for(const path of paths)for(const width of [390,768,1280]){
    await page.setViewportSize({width,height:900});assert.equal((await page.goto(base+'/sites/'+project+'/'+path,{waitUntil:'load'}))?.status(),200);
    const r=await page.evaluate(async()=>{
     await document.fonts.ready;const fig=document.querySelector('.xs-ai-stock'),img=fig?.querySelector('img'),caption=fig?.querySelector('figcaption');
     if(img)await img.decode();
     const rect=e=>{const b=e.getBoundingClientRect();return {w:b.width,h:b.height,y:b.y,bottom:b.bottom}};
     return {count:document.querySelectorAll('.xs-ai-stock').length,overflow:document.documentElement.scrollWidth-innerWidth,broken:[...document.images].filter(x=>!x.complete||!x.naturalWidth).length,media:img?{data:img.getAttribute('src'),width:img.naturalWidth,height:img.naturalHeight,alt:img.alt,caption:caption.textContent,fit:getComputedStyle(img).objectFit,img:rect(img),captionRect:rect(caption),captionPosition:getComputedStyle(caption).position,color:getComputedStyle(caption).color}:null};
    });
    assert(r.overflow<=1&&r.broken===0,JSON.stringify({i,path,width,r:{...r,media:!!r.media}}));
    if(id&&path==='index.html'){
     const m=r.media;assert.equal(r.count,1);assert(m);assert.equal(createHash('sha256').update(Buffer.from(m.data.slice(23),'base64')).digest('hex'),stockImageInfo(id).sha256);
     const {data,...record}=m;assert(m.alt.length>12&&m.caption.length>20&&m.width===720&&m.height===480);assert(m.img.w>70&&m.img.h>70&&m.captionRect.h>14&&m.captionRect.y>=m.img.bottom-1,JSON.stringify({i,width,record}));
     assert.equal(m.fit,width<=640||mode==='preserve-detail'?'contain':'cover');assert.equal(m.color,'rgb(255, 255, 255)');
     observations.push({i,id,width,fit:m.fit,captionPosition:m.captionPosition,img:m.img,captionRect:m.captionRect});images++;
     if(width===390||width===1280)await page.screenshot({path:join(out,i+'-'+width+'.png'),fullPage:true,animations:'disabled'});
    }else assert.equal(r.count,0);
    views++;
   }
  }finally{await runtime.mutatePublication('owner',project,{action:'unpublish',approved:true,expectedRelease:pub.release});for(const path of paths){assert.equal((await fetch(base+'/sites/'+project+'/'+path)).status,404);privatePaths++}}
  assert.deepEqual((await runtime.getVersion('owner',project,1)).files,files);console.log('PASS',i,id,views,images);
 }
 assert.equal(views,54);assert.equal(images,12);assert.equal(privatePaths,18);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({views,images,backend,privatePaths,observations},null,2));
}finally{await ctx.close();await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})}
