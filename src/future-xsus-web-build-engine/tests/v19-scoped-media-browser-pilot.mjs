// Isolated real Chromium/HTTP proof. No public internet publication.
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
import {importArchive} from '../archive-import.mjs';
import {stockImageInfo,stockImagePlan} from '../image-intelligence.mjs';
import {fixtures} from './fixtures/v19-scoped-media-fixtures.mjs';
import {optimizedCases} from './fixtures/v19-optimized-media-fixtures.mjs';
const detail={...fixtures[0],name:'V193 Detail en',prompt:fixtures[0].basePrompt+'\nImage on page "Home": pizza\nImage on page "Menu": bistro table\nImage on page "Reservations": none',expected:{'index.html':'family-dining','menu.html':'neighborhood-bistro','reservations.html':null}};
const cases=[...fixtures,detail,...optimizedCases],dir=await mkdtemp(join(tmpdir(),'xs-v193-')),out=resolve(process.argv[2]??'/tmp/xsus-v193-preview');await mkdir(out,{recursive:true});
const cfg={directory:dir,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt({...input,colorSeed:'fixed',typographySeed:'fixed',imageSeed:'fixed',componentSeed:'fixed',animationSeed:'fixed',depthSeed:'fixed',brandSeed:'fixed'},cases.find(c=>c.name===input.name).transport),publicOrigin:'https://verified.example.test'};
const runtime=await createPersistentRuntime(cfg);
const {server}=createPersistentGateway({runtime,admission:createAdmission({maxRssBytes:1024*1024*1024})});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});
const ctx=await browser.newContext({reducedMotion:'reduce'});await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(base+'/sites/')?r.continue():r.abort());
const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e.message)));
let views=0,images=0,exclusions=0,backend=0,withdrawn=0,optimized=0;const actual=new Set();
try{
 for(const c of cases){
  const id=(await runtime.generate('owner',{name:c.name,language:c.language,prompt:c.prompt})).job.id,files=importArchive((await runtime.download('owner',id)).archive).files;
  await runtime.saveVersion('owner',id,files,0);
  const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},proof=await runtime.checkPublication('owner',id,opts);
  assert(proof.ready&&['passed','not_applicable'].includes(proof.backendVerification.status),JSON.stringify(proof));backend+=proof.backendVerification.counts?.passed??0;
  assert.equal((await runtime.getPublication('owner',id)).published,false);
  const pub=await runtime.mutatePublication('owner',id,{...opts,action:'publish',approved:true});assert(pub.published&&!pub.indexable);
  const paths=Object.keys(c.expected);
  try{
   for(const path of paths)for(const width of [390,768,1280]){
    await page.setViewportSize({width,height:900});assert.equal((await page.goto(base+'/sites/'+id+'/'+path,{waitUntil:'load'}))?.status(),200);
    await page.evaluate(()=>document.fonts.ready);
    const r=await page.evaluate(()=>{
     const figs=[...document.querySelectorAll('figure.xs-v193-scoped')],f=figs[0],im=f?.querySelector('img'),cap=f?.querySelector('figcaption'),rect=e=>e?.getBoundingClientRect();
     return {count:figs.length,overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,src:im?.getAttribute('src'),width:im?.naturalWidth,height:im?.naturalHeight,alt:im?.alt,caption:cap?.textContent?.trim(),fit:im&&getComputedStyle(im).objectFit,captionVisible:cap&&rect(cap).height>0,overlap:im&&cap&&rect(im).bottom>rect(cap).top+1,visible:im&&rect(im).width>0&&rect(im).height>0,hero:!!f?.closest('.xs-hero-art,.xs-brief-art')};
    });
    assert(r.overflow<=1,JSON.stringify({name:c.name,path,width,overflow:r.overflow}));views++;
    const expected=c.expected[path];
    if(expected){const hash=createHash('sha256').update(Buffer.from(r.src.split(',')[1],'base64')).digest('hex'),variant=hash===stockImageInfo(expected).sha256?'original':'compact',a=stockImageInfo(expected,variant),plan=stockImagePlan(expected,c.language,variant);if(variant==='compact')optimized++;
     assert.equal(r.count,1);assert.equal(r.width,a.width);assert.equal(r.height,a.height);assert.equal(r.alt,plan.alt);assert.equal(r.caption,plan.caption);assert(r.captionVisible&&r.visible&&!r.overlap,JSON.stringify({name:c.name,path,width,overlap:r.overlap}));
     assert.equal(hash,a.sha256);actual.add(hash);
     if(plan.presentation==='preserve-detail')assert.equal(r.fit,'contain',c.name+' '+path+' '+width);
     if(plan.presentation==='immersive'&&width===1280)assert.equal(r.fit,'cover',c.name+' '+path);
     images++;await page.screenshot({path:join(out,c.name.replaceAll(' ','-')+'-'+path+'-'+width+'.png'),animations:'disabled'});
    }else{assert.equal(r.count,0);exclusions++}
   }
  }finally{await runtime.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:pub.release});for(const path of paths){assert.equal((await fetch(base+'/sites/'+id+'/'+path)).status,404);withdrawn++}}
  assert.deepEqual((await runtime.getVersion('owner',id,1)).files,files);
  console.log('PASS',c.name,views,images,backend);
 }
 assert.equal(views,99);assert.equal(images,69);assert.equal(exclusions,30);assert.equal(withdrawn,33);assert(optimized>=24);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({views,images,exclusions,backend,withdrawn,distinctAssetHashes:actual.size,optimized}));
}finally{await ctx.close();await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})}
