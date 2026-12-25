import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseBusinessIntent,businessIntentAnalysis} from '../business-intent.mjs';
import {websiteFeatures,pageWebsiteFeature} from '../website-operations.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
const transport={interpret:async request=>({contractVersion:'1.0.0',status:'ready',prompt:request.prompt}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'QA'}]}]}})};
const fixtures={
 sq:{prompt:'Krijo website për servis biçikletash. Pa pagesa online. Klientët fillimisht shohin shërbimet në faqen "Shërbimet", pastaj kërkojnë rezervim në faqen "Takimet", në fund dërgojnë mesazh në faqen "Kontakt".',steps:['services','booking','contact'],paths:['sherbimet.html','takimet.html','kontakt.html']},
 en:{prompt:'Create a professional photography website. No online payments. Customers first view the gallery on page "Portfolio", then request an appointment on page "Consultation", finally send a contact message on page "Questions".',steps:['gallery','booking','contact'],paths:['portfolio.html','consultation.html','questions.html']},
 fr:{prompt:'Créez un site professionnel pour une boutique. Les clients doivent d’abord consulter les produits sur la page "Catalogue", puis envoyer une demande de commande sur la page "Commande", enfin envoyer un message sur la page "Contact". Sans paiement en ligne.',steps:['catalogue','order','contact'],paths:['catalogue.html','commande.html','contact.html']}
};
const generate=input=>generateFromPrompt(input,transport);
for(const [language,f] of Object.entries(fixtures))test('visitor intent creates exact ordered pages and operational bindings in '+language,async()=>{
 const intent=parseBusinessIntent(f.prompt,language);assert.deepEqual(intent.steps.map(s=>s.action),f.steps);assert(intent.steps.every(s=>s.actor==='visitor'));
 const r=await generate({name:'QA Business Intent',language,prompt:f.prompt});assert.equal(r.status,'draft',JSON.stringify(r.questions));assert.equal(r.publicationAuthorized,false);
 const files=r.result.project.files,summary=businessIntentAnalysis(files);
 assert.equal(summary.complete,true);assert.deepEqual(summary.steps.map(s=>s.action),f.steps);assert.deepEqual(summary.steps.map(s=>s.path),f.paths);assert.deepEqual(summary.steps.map(s=>s.next),[...f.paths.slice(1),null]);
 assert.match(files['index.html'],new RegExp(f.paths[0]+'#xs-business-intent-1-'));
 for(const path of f.paths){assert(inspectPublicationSource(files,path).ok,path);assert.match(files[path],/id="xs-business-intent-/)}
 assert.equal(websiteFeatures(files).contact,true);
 if(language==='fr'){assert(pageWebsiteFeature(f.paths[1],files[f.paths[1]],'catalog'));assert.equal(websiteFeatures(files).booking,false)}
 else {assert(pageWebsiteFeature(f.paths[1],files[f.paths[1]],'booking'));assert.equal(websiteFeatures(files).catalog,false)}
});
test('strict page list, inferred same-page checkout, quoted copy, exclusions and unsupported actions',async()=>{
 const prompt='Create a shop with exactly three pages: Home, Products, Contact. No online payments. Customers first browse the catalogue on page "Products", then submit an order request on page "Products", finally send a message on page "Contact".';
 const result=await generate({name:'QA Shop',prompt,language:'en'});assert.equal(result.status,'draft',JSON.stringify(result.questions));const files=result.result.project.files;
 assert.deepEqual(Object.keys(files).filter(p=>p.endsWith('.html')).sort(),['contact.html','index.html','products.html']);
 assert.equal(businessIntentAnalysis(files).complete,true);assert.match(files['products.html'],/href="#xs-business-intent-2-order"/);
 assert.equal(parseBusinessIntent('Create a page.\nText: "Customers first request a booking, then send a message."', 'en').steps.length,0);
 assert.deepEqual(parseBusinessIntent('Krijo website për klinikë. Klientët shohin shërbimet pastaj kërkojnë rezervim. Pa pagesa online.','sq').steps.map(s=>s.action),['services','booking']);
 assert.equal(parseBusinessIntent('Create a page.\nText: Our story. Customers first request a booking, then send a message.', 'en').steps.length,0);
 for(const p of [
 'Create a website. No bookings. Customers first browse services, then request a reservation.',
 'Create a website. No contact forms. Customers first browse services, then send a contact message.',
 'Create a shop. No orders. Customers first browse products, then submit an order request.',
 'Create a shop. Customers first browse products, then pay online.',
 'Create a website. No links. Customers first browse services, then send a message.',
 'Create a website with exactly two pages: Home, Contact. Customers first browse services on page "Missing", then send a message on page "Contact".'
 ]){const r=await generate({name:'QA',prompt:p,language:'en'});assert.equal(r.status,'clarification_required',p);assert.equal(r.publicationAuthorized,false)}
});
test('source analysis fails closed when ordered destination or actual feature is broken',async()=>{
 const f=(await generate({name:'QA',language:'sq',prompt:fixtures.sq.prompt})).result.project.files;
 assert.equal(businessIntentAnalysis(f).complete,true);
 const wrong={...f,'sherbimet.html':f['sherbimet.html'].replace('takimet.html#xs-business-intent-2-booking','kontakt.html#xs-business-intent-3-contact')};assert.equal(businessIntentAnalysis(wrong).complete,false);
 const missing={...f,'takimet.html':f['takimet.html'].replace(' data-xs-feature="booking"','')};assert.equal(businessIntentAnalysis(missing).complete,false);
 const noEntry={...f,'index.html':f['index.html'].replace('sherbimet.html#xs-business-intent-1-services','kontakt.html#xs-business-intent-3-contact')};assert.equal(businessIntentAnalysis(noEntry).complete,false);
});
test('actual isolated HTTP service fulfills typed booking and stock workflows; no private data exported',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-business-intent-')),config={directory,verifyIdentity:async token=>token==='owner'||token==='other'?{id:token}:null,generate};
 const runtime=await createPersistentRuntime(config),{server}=createPersistentGateway({runtime});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const base='http://127.0.0.1:'+server.address().port;
 for(const language of ['en','fr']){
  const f=fixtures[language],created=await runtime.generate('owner',{name:'QA Intent',language,prompt:f.prompt}),id=created.job.id,files=importArchive((await runtime.download('owner',id)).archive).files,site=base+'/sites/'+id+'/';
  await runtime.saveVersion('owner',id,files,0);
  const ops=(action,payload,expectedRevision)=>runtime.mutateOperations('owner',id,{action,payload,expectedRevision,sourceRevision:1,requestId:randomUUID()});
  let sku;
  if(language==='en')await ops('booking.configure',{capacity:4,timeZone:'UTC',schedule:{days:[0,1,2,3,4,5,6],startHour:10,endHour:22}},0);
  else sku=(await ops('catalog.create',{name:'QA Product',description:'Test only',priceMinor:800,currency:'EUR',stock:4},0)).catalog[0].id;
  const input={sourceRevision:1,operationsRevision:1,expectedRelease:null,includeCatalog:language==='fr',includeOrders:language==='fr',indexable:false};
  const check=await runtime.checkPublication('owner',id,input);assert.equal(check.ready,true,JSON.stringify(check));
  const privateView=await runtime.previewPublication('owner',id,{...input,paths:f.paths});assert.equal(privateView.submissionsEnabled,false);
  assert.match(privateView.pages[1].html,/button type="submit" disabled/);assert.doesNotMatch(privateView.pages[1].html,/name="release"|name="requestId"/);
  assert.equal((await fetch(site+f.paths[1])).status,404);
  const memory=(await runtime.getVersion('owner',id,1)).memory;assert.deepEqual(memory.analysis.businessFlow.steps.map(s=>s.action),f.steps);
  const release=await runtime.mutatePublication('owner',id,{...input,action:'publish',approved:true});
  const first=await (await fetch(site+f.paths[0])).text();assert(first.includes(f.paths[1]+'#xs-business-intent-2-'+f.steps[1]));
  const second=await(await fetch(site+f.paths[1])).text();assert.match(second,language==='en'?/data-xs-workflow-form="booking"/:/data-order/);
  const requestId=randomUUID(),visitor={name:'QA Visitor',email:'qa@example.invalid',release:release.release,requestId},submit=(kind,payload)=>fetch(site+kind,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({...visitor,...payload})});
  if(language==='en'){const slot=new Date(Date.now()+3*86400000).toISOString().slice(0,10)+'T19:00';assert.equal((await submit('booking',{slot,quantity:'4'})).status,200);assert.equal((await runtime.getOperations('owner',id)).reservations[0].status,'pending')}
  else{assert.equal((await submit('order',{consent:'on',['qty-'+sku]:'2'})).status,200);const state=await runtime.getOperations('owner',id);assert.equal(state.catalog[0].stock,2);assert.equal(state.orders[0].totalMinor,1600)}
  assert.equal((await submit('contact',{requestId:randomUUID(),message:'QA contact'})).status,200);
  assert.doesNotMatch(await(await fetch(site+f.paths[2])).text(),/qa@example.invalid|QA contact/);await assert.rejects(runtime.getOperations('other',id),/Not found/);
  await runtime.mutatePublication('owner',id,{...input,expectedRelease:release.release,action:'unpublish'});assert.equal((await fetch(site+f.paths[1])).status,404);
 }
});
