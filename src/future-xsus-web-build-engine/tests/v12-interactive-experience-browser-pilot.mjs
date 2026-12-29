// Real browser against isolated, loopback-only publication; no customer data.
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import pack from '@sparticuz/chromium';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {createAdmission} from '../admission.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {importArchive} from '../archive-import.mjs';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
const dir=await mkdtemp(join(tmpdir(),'xs-v125-'));
let report;
const runtime=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:async input=>{const r=await generateFromPrompt(input,visualTransport);report=r.visualIntelligence?.interactiveExperience;return r},publicOrigin:'https://verified.example.test'});
const {server}=createPersistentGateway({runtime,admission:createAdmission({maxRssBytes:1024*1024*1024})});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});
const ctx=await browser.newContext({reducedMotion:'reduce'});await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(base+'/sites/')?r.continue():r.abort());
const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e.message)));page.on('console',m=>{if(m.type()==='error'&&/Content Security Policy/i.test(m.text()))errors.push(m.text())});
let views=0,backend=0,privatePaths=0,viewerChecks=0,navChecks=0;
const modes=['Interactive experience: immersive','Përvoja interaktive: immersive','Expérience interactive : immersive'];
try{
 for(let k=0;k<4;k++){
  const c=k===3?{language:'fr',name:'Bakery',prompt:'Créez un site professionnel pour une boulangerie spécialisée dans le pain au levain avec 3 pages : Accueil, Produits, Contact. Catalogue et demandes de contact. Sans paiement en ligne.\nSTYLE: élégant et chaleureux\nImages : pain et croissants\nExpérience interactive : immersive'}:visualCases[k],style=['premium and minimalist','mikpritës dhe revistore','élégant et chaleureux'][k];
  const prompt=k===3?c.prompt:c.prompt.replace(/\n(?:Data collection|Koleksion të dhënash|Collection de données):/,'\n'+modes[k]+'\nDESIGN STYLE: '+style+'\nImages: pizza$&');
  const id=(await runtime.generate('owner',{name:'V12.5 Experience QA '+k,language:c.language,prompt})).job.id;
  const files=importArchive((await runtime.download('owner',id)).archive).files,paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort();
  assert.equal(paths.length,3);assert(report.applied&&report.mediaPages.includes('index.html')&&(k===3||report.pages.length),JSON.stringify(report));
  await runtime.saveVersion('owner',id,files,0);
  const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},proof=await runtime.checkPublication('owner',id,opts);
  assert(proof.ready&&proof.backendVerification.status===(k===3?'not_applicable':'passed'),JSON.stringify(proof));backend+=proof.backendVerification.counts?.passed??0;
  const pub=await runtime.mutatePublication('owner',id,{...opts,action:'publish',approved:true});assert(pub.published&&!pub.indexable);
  try{
   for(const path of paths)for(const width of [390,768,1280]){
    await page.setViewportSize({width,height:900});assert.equal((await page.goto(base+'/sites/'+id+'/'+path,{waitUntil:'load'}))?.status(),200);
    const metrics=await page.evaluate(async()=>{await document.fonts.ready;return {overflow:document.documentElement.scrollWidth-innerWidth,main:document.querySelectorAll('main').length,motion:getComputedStyle(document.documentElement).scrollBehavior,broken:[...document.querySelectorAll('main img')].filter(x=>!x.complete||!x.naturalWidth).length}});
    assert(metrics.overflow<=1&&metrics.main===1&&metrics.motion==='auto'&&metrics.broken===0,JSON.stringify({k,path,width,metrics}));
    if(report.pages.includes(path)){
     const contents=page.locator('.xs-v12-guided-contents'),summary=contents.locator('summary');assert(!(await contents.getAttribute('open')));
     await summary.focus();await page.keyboard.press('Enter');assert(await contents.evaluate(el=>el.open));
     const links=contents.locator('a');assert(await links.count()>=2);
     const last=links.last(),fragment=await last.getAttribute('href');await last.click();assert.equal(new URL(page.url()).hash,fragment);assert.equal(await page.locator(fragment).count(),1);
     const target=await page.locator(fragment).boundingBox();assert(target&&target.y<900&&target.y+target.height>0,JSON.stringify(target));
     await page.locator('.xs-v12-back a').click();assert.equal(new URL(page.url()).hash,'#xs-v12-page-contents');navChecks++;
    }
    if(report.mediaPages.includes(path)){
     const trigger=page.locator('.xs-v12-view-image');assert.equal(await trigger.count(),1);assert.equal(await trigger.evaluate(el=>getComputedStyle(el).pointerEvents),'auto');assert.equal(await page.locator('dialog.xs-gallery-dialog img').count(),0);
     const img=await page.locator('.xs-ai-stock img').getAttribute('src');await trigger.focus();await page.keyboard.press('Enter');
     const modal=page.locator('dialog.xs-gallery-dialog');assert(await modal.evaluate(el=>el.open));assert.equal(await modal.locator('img').getAttribute('src'),img);
     const box=await modal.boundingBox();assert(box&&box.width<=width&&box.x>=0);
     await page.keyboard.press('Escape');await modal.waitFor({state:'hidden'});assert(await trigger.evaluate(el=>document.activeElement===el));await modal.locator('img').waitFor({state:'detached'});assert.equal(await modal.locator('img').count(),0);viewerChecks++;
     await trigger.click();await modal.locator('button').first().click();await modal.waitFor({state:'hidden'});assert(await trigger.evaluate(el=>document.activeElement===el));await modal.locator('img').waitFor({state:'detached'});assert.equal(await modal.locator('img').count(),0);viewerChecks++;
    }
    views++;
   }
  }finally{await runtime.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:pub.release});for(const path of paths){assert.equal((await fetch(base+'/sites/'+id+'/'+path)).status,404);privatePaths++}}
  assert.deepEqual((await runtime.getVersion('owner',id,1)).files,files);console.log('PASS',c.language,views,navChecks,viewerChecks,backend);
 }
 assert.equal(views,36);assert.equal(privatePaths,12);assert(navChecks>=9);assert.equal(viewerChecks,24);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({views,navChecks,viewerChecks,backend,privatePaths},null,2));
}finally{await ctx.close();await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})}
