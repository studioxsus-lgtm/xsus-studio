// Real generated, persisted, loopback-published websites; normal and reduced
// motion measured in actual Chromium; no public internet or real data.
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
import {motionCases} from './fixtures/v19-scoped-animation-fixtures.mjs';
const forced={...motionCases[0],name:'V196 Explicit business en',prompt:motionCases[0].prompt.replace('Motion on page "Reservations": auto','Motion on page "Reservations": lively'),expectedMotion:{...motionCases[0].expectedMotion,'reservations.html':'lively'}};
const cases=[...motionCases,forced],dir=await mkdtemp(join(tmpdir(),'xs-v196-')),out=resolve(process.argv[2]??'/tmp/xsus-v196-preview');await mkdir(out,{recursive:true});
const cfg={directory:dir,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt({...input,colorSeed:'fixed',typographySeed:'fixed',imageSeed:'fixed',componentSeed:'fixed',animationSeed:'fixed',depthSeed:'fixed',brandSeed:'fixed'},cases.find(c=>c.name===input.name).transport),publicOrigin:'https://verified.example.test'};
const runtime=await createPersistentRuntime(cfg);
const {server}=createPersistentGateway({runtime,admission:createAdmission({maxRssBytes:1024*1024*1024})});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});
const ctx=await browser.newContext();await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(base+'/sites/')?r.continue():r.abort());
const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e.message)));
let views=0,normal=0,reduced=0,backend=0,withdrawn=0,controls=0,active=0,media=0;
try{
 for(const c of cases){
  const id=(await runtime.generate('owner',{name:c.name,language:c.language,prompt:c.prompt})).job.id,files=importArchive((await runtime.download('owner',id)).archive).files;
  await runtime.saveVersion('owner',id,files,0);
  const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},proof=await runtime.checkPublication('owner',id,opts);
  assert(proof.ready&&['passed','not_applicable'].includes(proof.backendVerification.status),JSON.stringify(proof));backend+=proof.backendVerification.counts?.passed??0;
  assert.equal((await runtime.getPublication('owner',id)).published,false);
  const pub=await runtime.mutatePublication('owner',id,{...opts,action:'publish',approved:true});assert(pub.published&&!pub.indexable);
  const paths=Object.keys(c.expectedMotion);
  try{
   for(const path of paths)for(const width of [390,768,1280])for(const mode of ['no-preference','reduce']){
    await page.emulateMedia({reducedMotion:mode});await page.setViewportSize({width,height:900});assert.equal((await page.goto(base+'/sites/'+id+'/'+path,{waitUntil:'domcontentloaded'}))?.status(),200);
    const r=await page.evaluate(()=>{
     const h=document.querySelector('main>h1'),img=document.querySelector('main figure.xs-v193-scoped>img'),protectedControls=[...document.querySelectorAll('main :is(form,.xs-data-collection,.xs-program,.xs-calculator,.xs-component,.xsus-public-form,.xsus-catalog,.xs-journey) :is(input,textarea,select,button,a)')];
     const props=e=>e?{animation:getComputedStyle(e).animationName,duration:getComputedStyle(e).animationDuration,transition:getComputedStyle(e).transitionDuration,opacity:getComputedStyle(e).opacity,display:getComputedStyle(e).display}:null;
     return {style:[...document.body.classList].find(x=>x.startsWith('xs-motion-')),scope:document.body.classList.contains('xs-v196-motion'),head:props(h),image:props(img),controls:protectedControls.map(props),overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,activeAnimations:document.getAnimations().map(a=>a.animationName).filter(Boolean),scroll:getComputedStyle(document.documentElement).scrollBehavior};
    });
    const target=c.expectedMotion[path];assert.equal(r.style,'xs-motion-'+target);assert(r.scope);assert(r.overflow<=1,JSON.stringify({name:c.name,path,width,mode,r}));assert(r.head&&r.head.display!=='none'&&Number(r.head.opacity)>0);
    for(const ctrl of r.controls){assert.equal(ctrl.animation,'none');assert.equal(ctrl.transition,'0s');controls++}
    if(mode==='reduce'||['none','minimal'].includes(target)){
     assert.equal(r.head.animation,'none',JSON.stringify({name:c.name,path,width,mode,r}));
     if(mode==='reduce'||target==='none'){if(r.image)assert.equal(r.image.animation,'none');assert.equal(r.scroll,'auto');assert.equal(r.activeAnimations.length,0)}
    }else{
     assert.equal(r.head.animation,'xs-v196-'+target);assert.equal(r.head.duration,{subtle:'0.24s',cinematic:'0.42s',lively:'0.2s'}[target]);if(r.activeAnimations.includes('xs-v196-'+target))active++;
     if(target==='cinematic'&&r.image){assert.equal(r.image.animation,'xs-v196-media');assert.equal(r.image.duration,'0.42s');assert(Number(r.image.opacity)>=.89);media++}
    }
    views++;if(mode==='reduce')reduced++;else normal++;
    if(width===1280&&mode==='reduce'){await page.evaluate(()=>document.fonts.ready);await page.screenshot({path:join(out,c.name.replaceAll(' ','-')+'-'+path+'.png'),animations:'disabled'})}
   }
  }finally{await runtime.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:pub.release});for(const path of paths){assert.equal((await fetch(base+'/sites/'+id+'/'+path)).status,404);withdrawn++}}
  assert.deepEqual((await runtime.getVersion('owner',id,1)).files,files);
  console.log('PASS',c.name,views,backend,controls);
 }
 assert.equal(views,84);assert.equal(normal,42);assert.equal(reduced,42);assert.equal(withdrawn,14);assert(controls>0);assert(active>0);assert(media>0);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({views,normal,reduced,backend,withdrawn,controls,active,media}));
}finally{await ctx.close();await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})}
