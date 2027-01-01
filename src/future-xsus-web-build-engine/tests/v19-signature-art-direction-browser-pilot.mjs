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
import {resolveCreativeConcept} from '../creative-concept.mjs';
const premiumCases=[[0,'premium, minimalist, cinematic and elegant'],[0,'editorial, minimal and technical'],[1,'kinematografike, elegante dhe mikpritëse'],[1,'revistore, elegante dhe mikpritëse'],[2,'cinématique, minimaliste et audacieux'],[2,'éditorial, minimaliste et chaleureux']].map(([i,s])=>[i,s,resolveCreativeConcept(s).hero]);
const dir=await mkdtemp(join(tmpdir(),'xs-v191-'));
const out=resolve(process.argv[2]??'/tmp/xsus-v191-preview');await mkdir(out,{recursive:true});
const localized={en:['A place to share a meal','Discover the menu and plan your visit. Reservation requests require owner confirmation.'],sq:['Një tryezë për të gjithë','Zbulo menunë dhe planifiko vizitën. Kërkesat për rezervim konfirmohen nga pronari.'],fr:['Une table à partager','Découvrez la carte et préparez votre visite. Les réservations sont confirmées par le propriétaire.']};
const transportFor=(language,sparse=false)=>({...visualTransport,plan:async(...a)=>{
 const r=await visualTransport.plan(...a);if(sparse)return r;
 const hero=r.specification.pages[0].sections[0];hero.title=localized[language][0];hero.body=localized[language][1];return r;
}});
const cfg={directory:dir,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transportFor(input.language,input.name==='Sparse QA')),publicOrigin:'https://verified.example.test'};
const runtime=await createPersistentRuntime(cfg);
const {server}=createPersistentGateway({runtime,admission:createAdmission({maxRssBytes:1024*1024*1024})});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});
let views=0,backend=0,privatePaths=0,expanded=0,sparseFallbacks=0;const results=[],shapes=new Set(),cardShapes=new Map(),navShapes=new Map();
const ctx=await browser.newContext({reducedMotion:'reduce'});await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(base+'/sites/')?r.continue():r.abort());
const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e.message)));
try{
 for(const [i,style,expectedHero,sparse] of premiumCases){
  const c=visualCases[i];
   const id=(await runtime.generate('owner',{name:sparse?'Sparse QA':'V19 signature QA',language:c.language,prompt:c.prompt+'\nDESIGN STYLE: '+style})).job.id;
   const files=importArchive((await runtime.download('owner',id)).archive).files,identity=actualVisualIdentity(files);
   assert.equal(identity.axes[0],expectedHero);const concept=resolveCreativeConcept(style);assert.deepEqual(identity.axes.slice(0,4),[concept.hero,concept.type,concept.cards,concept.nav]);const paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort();assert.equal(paths.length,3);await runtime.saveVersion('owner',id,files,0);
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
      const hero=document.querySelector('main>section[data-section-kind="hero"],main>.xs-brief-hero'),h=hero?.querySelector('h2'),art=hero?.querySelector('.xs-hero-art,.xs-brief-art'),copy=hero?.querySelector('.xs-hero-copy,.xs-flex-hero-copy'),p=copy?.querySelector('p'),cta=copy?.querySelector('.xs-hero-actions,.xs-brief-actions'),box=x=>{if(!x)return null;const r=x.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(v=>Math.round(v/8))};
      const regions=[h,p,cta,art].filter(a=>a&&a.getBoundingClientRect().width>0&&a.getBoundingClientRect().height>0).map(e=>e.getBoundingClientRect());
      const overlap=regions.some((a,i)=>regions.slice(i+1).some(b=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>2&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>2));
      const cards=[...document.querySelectorAll('main>section[data-section-kind="features"] article')],cardGrid=cards[0]?.parentElement,header=document.querySelector('header'),nav=header?.querySelector('nav');
      const cardOverflow=cards.some(e=>e.scrollWidth>e.clientWidth+1);
      const brokenLinks=[...document.querySelectorAll('a[href]')].filter(a=>a.getBoundingClientRect().width===0&&a.getBoundingClientRect().height===0&&!a.closest('details:not([open])')&&!a.classList.contains('xs-skip-link'));
      
      return {overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,main:document.querySelectorAll('main').length,h1:document.querySelectorAll('main h1').length,invalidImages:[...document.images].filter(x=>!x.complete||!x.naturalWidth).length,expanded:copy?getComputedStyle(copy).display==='contents':false,overlap,cardOverflow,brokenLinks:brokenLinks.length,cardGeometry:cardGrid?[getComputedStyle(cardGrid).gridTemplateColumns.split(' ').length,...cards.slice(0,2).map(e=>{const r=e.getBoundingClientRect(),g=cardGrid.getBoundingClientRect();return Math.round(r.width/g.width*20)})]:null,navGeometry:header&&nav?[getComputedStyle(header).display,getComputedStyle(header).flexDirection,getComputedStyle(nav).display,getComputedStyle(nav).flexDirection,getComputedStyle(header).gridTemplateColumns,getComputedStyle(nav).gridTemplateColumns]:null,geometry:[box(hero),box(h),box(p),box(cta),box(art),hero?getComputedStyle(hero).gridTemplateColumns:null]};
     });
     assert(report.overflow<=1,JSON.stringify({path,width,report}));assert.equal(report.main,1);assert.equal(report.h1,1);assert.equal(report.invalidImages,0);assert(!report.overlap,JSON.stringify({expectedHero,path,width,report}));assert(!report.cardOverflow,JSON.stringify({expectedHero,path,width,report}));
     if(path==='index.html'){await page.screenshot({path:join(out,c.language+'-'+concept.id+'-'+width+'.png'),animations:'disabled'});if(width===1280){shape=report.geometry;assert.equal(report.expanded,!sparse,JSON.stringify({expectedHero,width,report}));if(sparse)sparseFallbacks++;else expanded++}}
     if(width===1280&&!sparse){if(path==='menu.html'){assert(report.cardGeometry,expectedHero);cardShapes.set(identity.axes[2],JSON.stringify(report.cardGeometry))}if(path==='index.html'){assert(report.navGeometry);navShapes.set(identity.axes[3],JSON.stringify(report.navGeometry))}}
     views++;
    }
    assert(shape);if(!sparse)shapes.add(JSON.stringify(shape));results.push({language:c.language,axes:identity.axes,shape});
   }finally{
    await runtime.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:pub.release});
    for(const path of paths){assert.equal((await fetch(base+'/sites/'+id+'/'+path)).status,404);privatePaths++}
   }
   assert.deepEqual((await runtime.getVersion('owner',id,1)).files,files);
  console.log('PASS',expectedHero,views,backend);
 }
 assert.equal(views,54);assert.equal(privatePaths,18);assert.equal(expanded,6);assert.equal(sparseFallbacks,0);assert(shapes.size>=4);assert(cardShapes.size>=3);assert.equal(new Set(cardShapes.values()).size,cardShapes.size);assert(navShapes.size>=3);assert.equal(new Set(navShapes.values()).size,navShapes.size);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({views,backend,privatePaths,expanded,distinctGeometry:shapes.size,sparseFallbacks,cardGeometries:Object.fromEntries(cardShapes),navGeometries:Object.fromEntries(navShapes),results},null,2));
}finally{await ctx.close();await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})}
