import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseBusinessGoals,applyBusinessGoals} from '../business-intelligence.mjs';
import {analyzeWebsiteIntent} from '../requirements-intent.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {ordersAllowed} from '../requirement-policy.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';

// Transport is an intentionally minimal reviewed plan. The actual engine must
// synthesize all required routes and enforce exclusions, rather than relying
// on an upstream fixture tailored to a specific test.
const transport={
 interpret:async r=>({contractVersion:'1.0.0',status:'ready',prompt:r.prompt}),
 plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'QA'}]}]}})
};
const generate=input=>generateFromPrompt(input,transport);
const base={en:'Build a website for a violin repair workshop.',sq:'Krijo website për një dyqan qeramike.',fr:'Créez un site professionnel pour une boutique de livres.'};
const cases=[
 ['en','I want customers to be able to ask for a price estimate and ask for an appointment requiring manual owner confirmation, but not place orders or pay online.',['enquiries','reservations'],['orders','payments']], // negated alternatives are both excluded
 ['en','I want customers to be able to ask for a price estimate and ask for an appointment requiring manual owner confirmation, but not place orders and pay online.',['enquiries','reservations'],['orders','payments']],
 ['en','The website must allow customers to explore our products and their prices, while the site should enable the owner to maintain inventory. Do not allow customers to place orders.',['catalogue','inventory'],['orders']],
 ['en','Let visitors fill in a contact form. I want visitors not to be able to request a reservation.',['enquiries'],['booking']],
 ['sq','Dua që klientët të mund të kërkojnë një preventiv dhe të kërkojnë një takim vetëm me konfirmim nga pronari, por jo të bëjnë porosi dhe të paguajnë online.',['enquiries','reservations'],['orders','payments']],
 ['sq','Faqja duhet të lejojë që klientët të eksplorojnë produktet dhe çmimet, ndërsa dua që pronari të mund të ndryshojë stokun. Mos lejo që klientët të bëjnë porosi.',['catalogue','inventory'],['orders']],
 ['sq','Mundëso që vizitorët të dërgojnë një formular kontakti. Dua që vizitorët të mos mund të kërkojnë një rezervim.',['enquiries'],['booking']],
 ['fr','Je veux que les clients puissent demander un devis et demander un rendez-vous avec confirmation du propriétaire, mais pas passer une commande et payer en ligne.',['enquiries','reservations'],['orders','payments']],
 ['fr','Le site doit permettre aux visiteurs d’explorer les produits et les prix, tandis que je veux que le propriétaire puisse modifier le stock. Ne permettez pas aux visiteurs de passer une commande.',['catalogue','inventory'],['orders']],
 ['fr','Permettez aux visiteurs de soumettre un formulaire de contact. Je veux que les visiteurs ne puissent pas demander une réservation.',['enquiries'],['booking']],
 ['fr','Je veux que les clients puissent passer une commande sans paiement en ligne et que le propriétaire puisse modifier le stock.',['orders','inventory'],['payments']] // explicit subordinate actor inherits the desire
];
for(const [language,extra,goals,excluded,valid=true] of cases)test('V13.1 desired ability '+language+' '+extra,async()=>{
 const prompt=base[language]+' '+extra;
 const parsed=parseBusinessGoals(prompt,language);
 if(!valid){assert(parsed.questions?.length);return}
 assert.deepEqual(parsed.goals,goals,JSON.stringify(parsed));
 const intent=applyBusinessGoals(analyzeWebsiteIntent(parsed.basePrompt,language),goals,language);
 for(const key of excluded)assert(intent.excluded.includes(key),JSON.stringify(intent));
 assert.equal(intent.questions.length,0);
 const draft=await generate({prompt,name:'QA V13 intent',language});
 assert.equal(draft.status,'draft',JSON.stringify(draft.questions));assert(!draft.publicationAuthorized);
 assert.deepEqual(draft.businessIntelligence.goals.map(x=>x.goal),goals);
 assert(draft.businessIntelligence.sourceReady);assert(!draft.businessIntelligence.paymentsEnabled);
 if(excluded.includes('orders'))assert(!ordersAllowed(draft.result.project.files));
 if(excluded.includes('booking'))assert(!websiteFeatures(draft.result.project.files).booking);
});
const refusals=[
 ['en','Let visitors pay by card.','Online payment'],
 ['en','I want customers to be able to browse products, but not view products.','conflict'],
 ['en','Allow the owner to send SMS messages.','not supported'],
 ['en','Do not allow the owner to review customer orders.','access policy'],
 ['en','The website should allow customers to request a reservation only if a doctor is on duty.','not supported'],
 ['en','Let visitors ask for a quote or ask for an appointment.','alternatives'],
 ['en','Let visitors view products, but not place orders, but not request a quote.','not supported'],
 ['sq','Dua që klientët të mund të paguajnë online.','Pagesat online'],
 ['sq','Lejo që klientët të shohin produktet, por jo të shohin produktet.','konflikt'],
 ['sq','Mos lejo që pronari të menaxhojë stokun.','autorizimi'],
 ['sq','Mundëso që vizitorët të kërkojnë një takim vetëm nëse ka mjek.','nuk mbështetet'],
 ['sq','Lejo që klientët të kërkojnë ofertë ose të kërkojnë takim.','alternativave'],
 ['fr','Je veux que les clients puissent payer en ligne.','paiement en ligne'],
 ['fr','Permettez aux clients de consulter le catalogue, mais pas consulter le catalogue.','contredit'],
 ['fr','Ne permettez pas au propriétaire de gérer le stock.','politique'],
 ['fr','Permettez aux clients de demander un rendez-vous uniquement si le médecin est présent.','non prise en charge'],
 ['fr','Je veux que les visiteurs puissent demander un devis ou demander une réservation.','alternatives']
];
for(const [language,extra,expected] of refusals)test('V13.1 blocked before core '+language+' '+extra,async()=>{
 let calls=0;
 const r=await generateFromPrompt({prompt:base[language]+' '+extra,name:'QA',language},{interpret:async()=>{calls++;throw Error('must not interpret')},plan:async()=>{calls++;throw Error('must not plan')}});
 assert.equal(r.status,'clarification_required',JSON.stringify(r));assert.equal(calls,0);
 assert(r.questions.some(x=>x.toLowerCase().includes(expected.toLowerCase())),JSON.stringify(r.questions));assert(!r.publicationAuthorized);
});
test('V13.1 ordinary instructions, quoted copy and structured content remain untouched',()=>{
 for(const [language,extra] of [
  ['en','Headline: "Let visitors pay by card."\nText: I want customers to be able to send a message.\nContent topics: "Allow visitors to browse products."'],
  ['sq','Titulli: "Lejo që klientët të paguajnë online."\nTeksti: Dua që klientët të mund të bëjnë porosi.'],
  ['fr','Titre : "Permettez aux visiteurs de payer en ligne."\nTexte : Je veux que les clients puissent passer une commande.']
 ]){
  const prompt=base[language]+'\n'+extra;assert.deepEqual(parseBusinessGoals(prompt,language),{goals:[],basePrompt:prompt});
 }
 const calculator='Krijo website për muze. Dua që vizitorët të vendosin numrin e biletave. Secila kushton 12 euro, jep 10% zbritje për të paktën 10 bileta. Shfaq totalin. Pa pagesa online për momentin.';
 assert.deepEqual(parseBusinessGoals(calculator,'sq'),{goals:[],basePrompt:calculator});
});
test('V13.1 authenticated HTTP preflight, private persistence, allowed and prohibited operations',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-v13-intent-'));let calls=0;
 const config={directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:async input=>{calls++;return generate(input)}};
 const rt=await createPersistentRuntime(config),{server}=createPersistentGateway({runtime:rt});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const post=(body,token='owner')=>fetch(origin+'/projects',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)});
 for(const [language,extra] of refusals){
  const r=await post({name:'QA refused',language,prompt:base[language]+' '+extra});assert.equal(r.status,422,await r.clone().text());
 }
 assert.equal(calls,0);assert.equal((await rt.list('owner')).length,0);
 const saved=[];
 for(const [language,extra,goals,excluded] of [cases[1],cases[5],['fr','Je veux que les clients puissent passer une commande sans paiement en ligne; je veux que le propriétaire puisse modifier le stock.',['orders','inventory'],['payments']]]){
  const r=await post({name:'QA V13 '+language,language,prompt:base[language]+' '+extra});assert.equal(r.status,201,await r.clone().text());const id=(await r.json()).job.id;
  const files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
  const memory=(await rt.getVersion('owner',id,1)).memory;assert.deepEqual(memory.origin.businessGoals,goals);for(const key of excluded)assert(memory.origin.excluded.includes(key));
  assert(memory.analysis.businessIntelligence.sourceReady);await assert.rejects(rt.getVersion('other',id,1),/Not found/);
  const mutate=(action,payload,expectedRevision)=>rt.mutateOperations('owner',id,{action,payload,expectedRevision,sourceRevision:1,requestId:randomUUID()});
  const state=language==='en'?await mutate('booking.configure',{capacity:4,timeZone:'UTC',schedule:{days:[0,1,2,3,4,5,6],startHour:10,endHour:22}},0):await mutate('catalog.create',{name:'QA item',description:'QA',stock:4,currency:'EUR',priceMinor:800},0);
  const options={sourceRevision:1,operationsRevision:state.revision,expectedRelease:null,includeCatalog:language!=='en',includeOrders:language==='fr',indexable:false};
  const check=await rt.checkPublication('owner',id,options);assert(check.ready,JSON.stringify(check));
  const route=memory.analysis.businessIntelligence.goals[0].routes[0],url=origin+'/sites/'+id+'/';
  assert.equal((await fetch(url+route)).status,404);
  const release=await rt.mutatePublication('owner',id,{...options,action:'publish',approved:true});
  const html=await(await fetch(url+route)).text();
  const submit=(kind,payload)=>fetch(url+kind,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({name:'QA',email:'qa@example.invalid',release:release.release,requestId:randomUUID(),...payload})});
  if(language==='en'){
   assert.match(html,/data-xs-workflow-form="contact"/);assert.equal((await submit('contact',{message:'Request estimate'})).status,200);
   const slot=new Date(Date.now()+3*86400000).toISOString().slice(0,10)+'T19:00';assert.equal((await submit('booking',{slot,quantity:'4'})).status,200);
   const state=await rt.getOperations('owner',id);assert.equal(state.contacts.length,1);assert.equal(state.reservations[0].status,'pending');
   assert.equal((await mutate('booking.status',{id:state.reservations[0].id,status:'confirmed'},state.revision)).reservations[0].status,'confirmed');
  }else if(language==='fr'){
   assert.match(html,/data-order/);assert.equal((await submit('order',{consent:'on',['qty-'+state.catalog[0].id]:'2'})).status,200);
   const after=await rt.getOperations('owner',id);assert.equal(after.catalog[0].stock,2);assert.equal(after.orders[0].totalMinor,1600);
  }else{
   assert.doesNotMatch(html,/data-order/);assert.notEqual((await submit('order',{consent:'on',['qty-'+state.catalog[0].id]:'2'})).status,200);
   assert.equal((await rt.getOperations('owner',id)).catalog[0].stock,4);
  }
  await rt.mutatePublication('owner',id,{...options,expectedRelease:release.release,action:'unpublish'});assert.equal((await fetch(url+route)).status,404);
  saved.push([id,goals]);
 }
 await rt.flushTraffic();const reopened=await createPersistentRuntime(config);
 for(const [id,goals] of saved)assert.deepEqual((await reopened.getVersion('owner',id,1)).memory.origin.businessGoals,goals);
 await reopened.flushTraffic();
});
