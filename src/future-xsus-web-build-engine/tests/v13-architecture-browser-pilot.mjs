// For actual browser verification on isolated HTTP, not production publication.
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';import {tmpdir} from 'node:os';
import {chromium} from 'playwright-core';import pack from '@sparticuz/chromium';
import {generateFromPrompt} from '../intelligence.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {createAdmission} from '../admission.mjs';
import {importArchive} from '../archive-import.mjs';
import {verifyDynamicArchitecture} from '../dynamic-architecture.mjs';
const transport={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
const fixtures=[
 ['en','Create a website for a museum. Four pages: Home, Exhibitions, Gallery, Contact. No online payments.','Visitor journey: Home → Exhibitions → Contact\nVisitor journey: Home → Gallery → Contact','Visitor journey: Home → Contact → Gallery → Exhibitions'],
 ['sq','Krijo website për një muze. Katër faqe: Kreu, Ekspozitat, Galeria, Kontakti. Pa pagesa online.','Rrugëtimi i vizitorit: Kreu → Ekspozitat → Kontakti\nRrugëtimi i vizitorit: Kreu → Galeria → Kontakti','Rrugëtimi i vizitorit: Kreu → Kontakti → Galeria → Ekspozitat'],
 ['fr','Créez un site professionnel pour un musée. Quatre pages: Accueil, Expositions, Galerie, Contact. Sans paiements en ligne.','Parcours du visiteur : Accueil → Expositions → Contact\nParcours du visiteur : Accueil → Galerie → Contact','Parcours du visiteur : Accueil → Contact → Galerie → Expositions']
];
const dir=await mkdtemp(join(tmpdir(),'xs-v132-pilot-'));let plan;
const runtime=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:async input=>{const r=await generateFromPrompt(input,transport);plan=r.result?.plan?.design?.siteArchitecture;return r}});
const {server}=createPersistentGateway({runtime,admission:createAdmission({maxRssBytes:1024*1024*1024})});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});
const ctx=await browser.newContext({reducedMotion:'reduce'});await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(origin+'/sites/')?r.continue():r.abort());
const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e.message)));
let views=0,transitions=0,withdrawn=0,backend=0;
try{
 for(const [language,base,...variants] of fixtures)for(const variant of variants){
  const id=(await runtime.generate('owner',{name:'QA Architecture '+language,language,prompt:base+'\n'+variant})).job.id;
  const files=importArchive((await runtime.download('owner',id)).archive).files;const paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort();
  assert.equal(paths.length,4);assert(verifyDynamicArchitecture(files,plan));await runtime.saveVersion('owner',id,files,0);
  const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},proof=await runtime.checkPublication('owner',id,opts);
  assert(proof.ready&&['passed','not_applicable'].includes(proof.backendVerification.status),JSON.stringify(proof));backend+=proof.backendVerification.counts?.passed??0;
  const baseUrl=origin+'/sites/'+id+'/';for(const p of paths)assert.equal((await fetch(baseUrl+p)).status,404);
  const release=await runtime.mutatePublication('owner',id,{...opts,action:'publish',approved:true});
  for(const path of paths)for(const width of [390,768,1280]){
   await page.setViewportSize({width,height:900});assert.equal((await page.goto(baseUrl+path))?.status(),200);
   assert.equal(await page.locator('html').getAttribute('lang'),language);
   assert.match(await page.locator('meta[name=robots]').getAttribute('content'),/\bnoindex\b/);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2),'overflow '+path+' '+width);
   const expected=(plan.pages[path]??[]).flatMap(g=>g.links.map(l=>l.path));
   assert.equal(await page.locator('.xs-journey-link').count(),expected.length);
   for(let i=0;i<expected.length;i++){
    await page.goto(baseUrl+path);await page.locator('.xs-journey-link').nth(i).click();await page.waitForURL(baseUrl+expected[i]);assert.equal(page.url(),baseUrl+expected[i]);transitions++;
   }
   views++;
  }
  await runtime.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});
  for(const path of paths){assert.equal((await fetch(baseUrl+path)).status,404);withdrawn++}
  assert.deepEqual((await runtime.getVersion('owner',id,1)).files,files);
  console.log('PASS',language,views,transitions,withdrawn);
 }
 assert.equal(views,72);assert.equal(transitions,63);assert.equal(withdrawn,24);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({views,transitions,withdrawn,backend,errors:errors.length}));
}finally{await ctx.close();await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})}
