// Disposable loopback browser verification. Does not publish to the internet.
import assert from 'node:assert/strict';
import {mkdtemp,rm,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright-core';
import pack from '@sparticuz/chromium';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {importArchive} from '../archive-import.mjs';
import {stockImageInfo} from '../image-intelligence.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {travelCases as cases,travelTransport as t} from './fixtures/travel-agency-fixtures.mjs';
const dir=await mkdtemp(join(tmpdir(),'xsus-travel-image-')),out=resolve(process.argv[2]??'/tmp/xsus-travel-preview');await mkdir(out,{recursive:true});
const runtime=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>token==='owner'||token==='other'?{id:token}:null,generate:input=>generateFromPrompt(input,t(cases.find(c=>c.language===input.language))),publicOrigin:'https://verified.example.test'});
const {server}=createPersistentGateway({runtime});await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true}),ctx=await browser.newContext({reducedMotion:'reduce'});await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(base+'/sites/')?r.continue():r.abort());
const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e.message)));let views=0,images=0,navigations=0,backend=0;
try{
 for(const c of cases){
  const job=(await runtime.generate('owner',{name:'Sector QA '+c.language,language:c.language,prompt:c.prompt})).job,id=job.id,files=importArchive((await runtime.download('owner',id)).archive).files,paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort();
  assert.equal(paths.length,6);assert.deepEqual(websiteFeatures(files),{contact:true,booking:true,catalog:false});assert(files['index.html'].includes(c.hero),c.language+' '+files['index.html'].split('<main')[1]?.slice(0,800));assert(!files['index.html'].includes('xs-depth-scene'));await runtime.saveVersion('owner',id,files,0);
  const op=await runtime.mutateOperations('owner',id,{action:'booking.configure',sourceRevision:1,expectedRevision:0,requestId:crypto.randomUUID(),payload:{capacity:4,timeZone:'UTC',schedule:{days:[1,2,3,4,5],startHour:9,endHour:17}}});const opts={sourceRevision:1,operationsRevision:op.revision,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},proof=await runtime.checkPublication('owner',id,opts);assert(proof.ready&&['passed','not_applicable'].includes(proof.backendVerification.status),JSON.stringify(proof));backend+=proof.backendVerification.counts?.passed??0;
  const pub=await runtime.mutatePublication('owner',id,{...opts,action:'publish',approved:true});assert(pub.published&&!pub.indexable);
  try{
   for(const width of [390,768,1280])for(const path of paths){
    await page.setViewportSize({width,height:900});assert.equal((await page.goto(base+'/sites/'+id+'/'+path,{waitUntil:'load'}))?.status(),200);
    const r=await page.evaluate(async()=>{await document.fonts.ready;const fig=document.querySelector('.xs-ai-stock'),img=fig?.querySelector('img'),caption=fig?.querySelector('figcaption');if(img)await img.decode();const rect=e=>{const b=e.getBoundingClientRect();return {w:b.width,h:b.height,y:b.y,bottom:b.bottom}};return {count:document.querySelectorAll('.xs-ai-stock').length,overflow:document.documentElement.scrollWidth-innerWidth,broken:[...document.images].filter(x=>!x.complete||!x.naturalWidth).length,media:img?{data:img.getAttribute('src'),alt:img.alt,caption:caption.textContent,img:rect(img),captionRect:rect(caption),fit:getComputedStyle(img).objectFit}:null}});
    assert(r.overflow<=1&&r.broken===0,JSON.stringify({language:c.language,path,width,overflow:r.overflow,broken:r.broken}));
    if(path==='index.html'||path===c.paths[2]){assert.equal(r.count,1);const m=r.media;assert(m&&m.img.w>70&&m.img.h>70&&m.captionRect.h>14&&m.captionRect.y>=m.img.bottom-1,JSON.stringify({language:c.language,width,img:m?.img,caption:m?.captionRect}));assert.equal(createHash('sha256').update(Buffer.from(m.data.split(',')[1],'base64')).digest('hex'),stockImageInfo(path==='index.html'?'travel-coast':'travel-mountains',path==='index.html'?'original':'compact').sha256);assert(m.alt.length>12&&m.caption.length>20);images++;if(width===390||width===1280)await page.screenshot({path:join(out,c.language+'-'+width+'-'+path+'.png'),fullPage:true,animations:'disabled'});
     // The actual generated internal navigation must reach existing pages.
     const target=path==='index.html'?c.paths[2]:c.paths[3],link=page.locator('main a[href$="/'+target+'"]:visible,main a[href="'+target+'"]:visible').first();
     if(!await link.count()){const menu=page.locator('button[aria-expanded="false"]:visible').first();if(await menu.count())await menu.click()}
     assert(await link.count(),c.language+' '+width+' '+target);await link.click();await page.waitForURL('**/'+target);navigations++;
    }else {assert.equal(r.count,0);if(path===c.paths[4])assert.equal(await page.locator('form[data-xs-workflow-form=booking]').count(),1);if(path===c.paths[5])assert.equal(await page.locator('form[data-xs-workflow-form=contact]').count(),1);}
    views++;
   }
  }finally{await runtime.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:pub.release});assert.equal((await fetch(base+'/sites/'+id+'/index.html')).status,404)}
  assert.deepEqual((await runtime.getVersion('owner',id,1)).files,files);await assert.rejects(runtime.download('other',id));console.log('PASS',c.language,views,images);
 }
 assert.equal(views,54);assert.equal(images,18);assert.equal(navigations,18);assert.deepEqual(errors,[]);console.log(JSON.stringify({views,images,navigations,backend}))
}finally{await ctx.close();await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})}
