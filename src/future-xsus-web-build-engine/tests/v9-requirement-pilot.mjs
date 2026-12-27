// Optional actual Chromium audit, isolated HTTP and disposable data. Core
// transport is a controlled fixture; actual interpretation/compilation,
// persistence and publication go through the production engine entrypoints.
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
import {chromium} from 'playwright-core';import chromiumBinary from '@sparticuz/chromium';
import {generateFromPrompt} from '../intelligence.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {importArchive} from '../archive-import.mjs';
const transport={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'QA'}]}]}})};
const fixtures=[
 ['en','Build a website for a piano tuner. Customers must be able to request a quote and request an appointment with owner confirmation; the owner must be able to confirm booking requests. Visitors must not be able to submit an order request. No online payments.',['enquiries','reservations']],
 ['sq','Krijo website për një dyqan biçikletash. Klientët duhet të kenë mundësi të shohin produktet dhe çmimet; pronari duhet të ketë mundësi të menaxhojë stokun. Klientët nuk duhet të kenë mundësi të dërgojnë një kërkesë për porosi. Pa pagesa online.',['catalogue','inventory']],
 ['fr','Créez un site professionnel pour une boutique de livres. Les visiteurs doivent pouvoir envoyer une demande de commande et le propriétaire doit pouvoir gérer le stock. Les visiteurs ne doivent pas pouvoir payer en ligne.',['orders','inventory']]
];
const dir=await mkdtemp(join(tmpdir(),'xsus-v9-pilot-')),runtime=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport)}),{server}=createPersistentGateway({runtime});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:await chromiumBinary.executablePath(),args:chromiumBinary.args,headless:true}),results=[];
try{
 for(const [language,prompt,goals] of fixtures){
  const id=(await runtime.generate('owner',{name:'QA V9 '+language,language,prompt})).job.id,files=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,files,0);
  const memory=(await runtime.getVersion('owner',id,1)).memory,report=memory.analysis.businessIntelligence;
  assert.deepEqual(memory.origin.businessGoals,goals);assert(report.sourceReady);assert(!report.configurationVerified);assert(!report.publicationAuthorized);assert(!report.paymentsEnabled);assert(memory.origin.excluded.includes('payments'));
  const mutate=(action,payload,expectedRevision)=>runtime.mutateOperations('owner',id,{action,payload,expectedRevision,sourceRevision:1,requestId:randomUUID()});
  let state=language==='en'?await mutate('booking.configure',{capacity:4,timeZone:'UTC',schedule:{days:[0,1,2,3,4,5,6],startHour:10,endHour:22}},0):await mutate('catalog.create',{name:'QA Item',description:'QA isolated',priceMinor:800,currency:'EUR',stock:4},0);
  const options={sourceRevision:1,operationsRevision:state.revision,expectedRelease:null,includeCatalog:language!=='en',includeOrders:language==='fr',indexable:false},check=await runtime.checkPublication('owner',id,options);assert(check.ready,JSON.stringify(check));
  const routes=[...new Set(report.goals.flatMap(g=>g.routes))],views=[],checks=[];
  const base=origin+'/sites/'+id+'/';for(const route of routes)assert.equal((await fetch(base+route)).status,404);
  const release=await runtime.mutatePublication('owner',id,{...options,action:'publish',approved:true});
  for(const path of routes)for(const width of [390,768,1280]){
   const page=await browser.newPage({viewport:{width,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message));
   const response=await page.goto(base+path);assert.equal(response.status(),200);
   assert.equal(await page.locator('html').getAttribute('lang'),language);
   assert.match(await page.locator('meta[name=robots]').getAttribute('content'),/\bnoindex\b/);
   const geometry=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));
   assert(geometry.scroll<=geometry.width+2,JSON.stringify(geometry));
   const expected=report.goals.filter(g=>g.routes.includes(path)).map(g=>g.goal);
   if(expected.includes('enquiries'))assert.equal(await page.locator('form[data-xs-workflow-form=contact]').count(),1);
   if(expected.includes('reservations'))assert.equal(await page.locator('form[data-xs-workflow-form=booking]').count(),1);
   if(expected.includes('catalogue')||expected.includes('orders')||expected.includes('inventory'))assert.match(await page.locator('body').innerText(),/QA Item/);
   if(expected.includes('orders')){
    const form=page.locator('form[data-order]');assert.equal(await form.count(),1);await form.locator('[name="qty-'+state.catalog[0].id+'"]').fill('2');
    assert.equal(await form.locator('output').textContent(),await page.evaluate(()=>new Intl.NumberFormat(document.documentElement.lang,{style:'currency',currency:'EUR'}).format(16)));
   }else assert.equal(await page.locator('form[data-order]').count(),0);
   assert.equal(errors.length,0,errors.join(';'));views.push({path,width});checks.push(...expected);await page.close();
  }
  await runtime.mutatePublication('owner',id,{...options,expectedRelease:release.release,action:'unpublish'});for(const route of routes)assert.equal((await fetch(base+route)).status,404);
  results.push({language,goals,views,checks:checks.length,withdrawn:true});
 }
 console.log(JSON.stringify(results,null,2));
}finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})}
