// Execute the actual reviewed publication scripts, then submit actual HTML
// forms to the real isolated HTTP gateway. No test-only production endpoints.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {JSDOM,VirtualConsole} from 'jsdom';
import {generateFromPrompt} from '../../intelligence.mjs';
import {prepareComponentAddition} from '../../component-synthesis.mjs';
import {createPersistentRuntime} from '../../persistent-runtime.mjs';
import {createPersistentGateway} from '../../persistent-gateway.mjs';
import {importArchive} from '../../archive-import.mjs';
const a={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
const fixtures={
 sq:{prompt:'Krijo website për restorant në shqip.\nSEKSIONET:\n1. Kreu\n2. Menuja\n3. Rezervimet\n4. Kontakt\nIMPORTANT:\nPa pagesa online.',command:'Shto një udhëzues me hapa "Planifiko vizitën" në faqen "Kreu": "Numri i personave" me opsionet "2", "4"; "Artikulli" me opsionet "Pica", "Sallatë"; "Sasia" me opsionet "1", "2".',item:'Pica',other:'Sallatë',title:'Planifiko vizitën',guests:'Numri i personave',product:'Artikulli',quantity:'Sasia',copy:'Shto zgjedhjet te mesazhi i kontaktit',reserve:'Përdor numrin e zgjedhur të personave',basket:'Shto artikullin e zgjedhur në shportë',inquire:'Pyet për këtë artikull',inquiry:'Pyetje për artikullin'},
 en:{prompt:'Create a bicycle repair workshop website in English.\nWEBSITE SECTIONS:\n1. Home\n2. Products\n3. Reservations\n4. Contact\nIMPORTANT:\nNo online payments.',command:'Add a step-by-step selector "Plan your visit" on page "Home": "Number of guests" with options "2", "4"; "Product" with options "Chain", "Helmet"; "Quantity" with options "1", "2".',item:'Chain',other:'Helmet',title:'Plan your visit',guests:'Number of guests',product:'Product',quantity:'Quantity',copy:'Add selection to contact message',reserve:'Use selected guest count',basket:'Add selected item to basket',inquire:'Ask about this item',inquiry:'Product enquiry'},
 fr:{prompt:'Créez un site d’hôtel en français.\nSECTIONS DU SITE:\n1. Accueil\n2. Produits\n3. Réservations\n4. Contact\nIMPORTANT:\nSans paiement en ligne.',command:'Ajoutez un assistant par étapes "Votre visite" sur la page "Accueil": "Nombre de personnes" avec les options "2", "4"; "Article" avec les options "Petit déjeuner", "Guide"; "Quantité" avec les options "1", "2".',item:'Petit déjeuner',other:'Guide',title:'Votre visite',guests:'Nombre de personnes',product:'Article',quantity:'Quantité',copy:'Ajouter la sélection au message',reserve:'Utiliser le nombre de personnes choisi',basket:'Ajouter l’article choisi au panier',inquire:'Demander des informations sur cet article',inquiry:'Demande concernant l’article'}
};
const generate=input=>generateFromPrompt(input,a);
for(const [language,f] of Object.entries(fixtures))test('visitor workflow executes in '+language,async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-business-browser-')),runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate}),{server}=createPersistentGateway({runtime});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',{prompt:f.prompt,name:'QA Workflow',language}),id=created.job.id,files=importArchive((await runtime.download('owner',id)).archive).files;
 const added=prepareComponentAddition(files,f.command,language);await runtime.saveVersion('owner',id,added.files,0);
 const mutate=(action,payload,expectedRevision)=>runtime.mutateOperations('owner',id,{action,payload,expectedRevision,sourceRevision:1,requestId:randomUUID()});
 await mutate('booking.configure',{capacity:4,timeZone:'UTC',schedule:{days:[0,1,2,3,4,5,6],startHour:10,endHour:22}},0);
 await mutate('catalog.create',{name:f.item,description:'QA',priceMinor:800,currency:'EUR',stock:4},1);
 await mutate('catalog.create',{name:f.other,description:'QA',priceMinor:500,currency:'EUR',stock:0},2);
 const host='http://127.0.0.1:'+server.address().port,url=host+'/sites/'+id+'/index.html',input={sourceRevision:1,operationsRevision:3,expectedRelease:null,includeCatalog:true,includeOrders:true,indexable:false};
 const batch=await runtime.previewPublication('owner',id,{...input,paths:['index.html']}),qa=batch.pages[0];
 assert.equal(qa.behavior.businessCases,9);assert.equal(qa.behavior.caseCount,13);assert.match(qa.html,/<meta name="xsus-business-cases" content="9">/);
 async function measure(html){
  let resolve;const receipt=new Promise(r=>resolve=r),dom=new JSDOM(html,{url,runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:new VirtualConsole(),beforeParse(w){w.postMessage=data=>{if(data?.type==='xsus-behavior-v3')resolve(data)}}});
  t.after(()=>dom.window.close());let timer;try{return await Promise.race([receipt,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Missing business quality receipt')),3000)})])}finally{clearTimeout(timer)}
 }
 const good=await measure(qa.html);assert.equal(good.caseCount,13);assert.equal(good.componentFailures.filter(x=>x.startsWith('business-')).length,0,JSON.stringify(good));
 // Prove the new check actually fails a broken action, not merely the wizard.
 const broken=await measure(qa.html.replace("addAction(box,'contact-copy',w.copy","addAction(box,'broken-copy',w.copy"));
 assert(broken.componentFailures.includes('business-contact-copy'));assert(broken.componentFailures.includes('business-contact-limit'));assert(broken.failed>=2);
 if(language==='sq'){
  const badBooking=await measure(qa.html.replace("addAction(box,'booking-quantity',w.applyBooking","addAction(box,'broken-booking',w.applyBooking"));
  assert(badBooking.componentFailures.includes('business-booking-quantity'));assert(badBooking.componentFailures.includes('business-booking-preserve'));
  const badBasket=await measure(qa.html.replace("addAction(box,'order-quantity',w.applyOrder","addAction(box,'broken-order',w.applyOrder"));
  for(const key of ['business-order-quantity','business-order-preserve','business-order-unavailable'])assert(badBasket.componentFailures.includes(key));
  const badPrivacy=await measure(qa.html.replaceAll('button type="submit" disabled','button type="submit"'));
  assert(badPrivacy.componentFailures.includes('business-private-safety'));
 }

 assert.equal((await runtime.getOperations('owner',id)).contacts.length,0);
 const pre=await runtime.previewPublication('owner',id,{...input,path:'index.html'});
 function doc(html){const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e));const dom=new JSDOM(html,{url,runScripts:'dangerously',virtualConsole:vc,pretendToBeVisual:true});t.after(()=>dom.window.close());return {dom,d:dom.window.document,errors}}
 function pick(d,choices){
  const wizard=d.querySelector('[data-xs-component="wizard"]'),next=wizard.querySelector('[data-xs-wizard-nav="next"]');
  for(const [i,n] of choices.entries()){const field=wizard.querySelectorAll('[data-xs-wizard-step]')[i].querySelectorAll('input')[n];field.click();assert.equal(next.disabled,false);next.click()}
  assert.equal(wizard.querySelector('[data-xs-wizard-summary]').hidden,false);return wizard;
 }
 const button=(root,txt)=>{const b=[...root.querySelectorAll('button')].find(x=>x.textContent===txt);assert(b,txt);return b};
 const p=doc(pre.html);pick(p.d,[1,0,1]);button(p.d,f.copy).click();assert.match(p.d.querySelector('textarea[name="message"]').value,new RegExp(f.item));
 assert([ ...p.d.querySelectorAll('button[type="submit"]')].every(b=>b.disabled));assert.equal(p.d.querySelectorAll('input[name="release"],input[name="requestId"]').length,0);
 assert.equal((await fetch(url)).status,404);assert.equal((await runtime.getOperations('owner',id)).contacts.length,0);
 const release=await runtime.mutatePublication('owner',id,{...input,action:'publish',approved:true});
 const page=doc(await(await fetch(url)).text()),d=page.d,wizard=d.querySelector('[data-xs-component="wizard"]'),message=d.querySelector('textarea[name="message"]'),booking=d.querySelector('form[data-xs-workflow-form="booking"]'),order=d.querySelector('form[data-order]'),qty=order.querySelector('input[data-price]'),people=booking.querySelector('input[name="quantity"]');
 assert.equal(wizard.querySelector('[data-xs-wizard-summary]').hidden,true);assert.equal(qty.value,'0');assert.equal(message.value,'');
 pick(d,[1,0,1]);message.value='Existing text';button(wizard,f.copy).click();const draft=message.value;assert.equal(draft,'Existing text\n\n'+f.title+':\n'+f.guests+': 4\n'+f.product+': '+f.item+'\n'+f.quantity+': 2');button(wizard,f.copy).click();assert.equal(message.value,draft);
 message.value='x'.repeat(1999);button(wizard,f.copy).click();assert.equal(message.value.length,1999);message.value=draft;
 people.value='3';button(wizard,f.reserve).click();assert.equal(people.value,'3');people.value='';button(wizard,f.reserve).click();assert.equal(people.value,'4');
 qty.value='1';button(wizard,f.basket).click();assert.equal(qty.value,'1');qty.value='0';button(wizard,f.basket).click();assert.equal(qty.value,'2');assert.match(order.querySelector('output').textContent,/16/);
 button(d.querySelector('[data-catalog-card]'),f.inquire).click();assert.equal(message.value,draft+'\n\n'+f.inquiry+': '+f.item);
 // Selecting an unavailable item must not add anything or alter the first item.
 wizard.querySelector('[data-xs-wizard-nav="reset"]').click();pick(d,[0,1,1]);button(wizard,f.basket).click();assert.equal(qty.value,'2');assert.equal(order.querySelectorAll('input[data-price]').length,1);
 let state=await runtime.getOperations('owner',id);assert.deepEqual([state.contacts.length,state.reservations.length,state.orders.length],[0,0,0]);assert.equal(state.catalog[0].stock,4);
 const visitor={name:'QA Visitor',email:'qa@example.invalid'};
 async function submit(form){
  for(const [k,v] of Object.entries(visitor))form.elements[k].value=v;
  assert(form.checkValidity());
  return fetch(form.action,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(new page.dom.window.FormData(form))});
 }
 const contact=d.querySelector('form[data-xs-workflow-form="contact"]');assert.equal((await submit(contact)).status,200);
 booking.elements.slot.value=new Date(Date.now()+3*86400000).toISOString().slice(0,10)+'T19:00';assert.equal((await submit(booking)).status,200);
 order.elements.consent.checked=true;assert.equal((await submit(order)).status,200);
 state=await runtime.getOperations('owner',id);assert.equal(state.contacts[0].message,message.value);assert.equal(state.reservations[0].quantity,4);assert.equal(state.reservations[0].status,'pending');assert.equal(state.orders[0].totalMinor,1600);assert.equal(state.catalog[0].stock,2);assert.deepEqual(page.errors,[]);
 await runtime.mutatePublication('owner',id,{...input,action:'unpublish',expectedRelease:release.release});assert.equal((await fetch(url)).status,404);
});
test('edited guide keeps real order, contact and booking connections after approved revision',async t=>{
 const {createCoreRegeneration}=await import('../../core-regeneration.mjs'),f=fixtures.sq;
 const directory=await mkdtemp(join(tmpdir(),'xsus-business-revision-')),config={directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate,regenerate:async r=>createCoreRegeneration({transport:a,name:r.name,language:r.language})({...r,revision:r.expectedRevision})},runtime=await createPersistentRuntime(config),{server}=createPersistentGateway({runtime});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',{prompt:f.prompt,name:'QA Wizard revision',language:'sq'}),id=created.job.id,files=importArchive((await runtime.download('owner',id)).archive).files,added=prepareComponentAddition(files,f.command,'sq');
 await runtime.saveVersion('owner',id,added.files,0);
 const mutate=(action,payload,expectedRevision)=>runtime.mutateOperations('owner',id,{action,payload,expectedRevision,sourceRevision:1,requestId:randomUUID()});
 await mutate('booking.configure',{capacity:4,timeZone:'UTC',schedule:{days:[0,1,2,3,4,5,6],startHour:10,endHour:22}},0);
 await mutate('catalog.create',{name:'Pica',description:'QA',priceMinor:800,currency:'EUR',stock:4},1);
 const req={name:'QA Wizard revision',language:'sq',files:added.files,prompt:'Ndrysho opsionin "2" në "3" në hapin "Sasia" në udhëzuesin "Planifiko vizitën"; Riemërto hapin "Numri i personave" në "Persona" në këtë udhëzues; Zhvendos hapin "Sasia" para hapit "Artikulli" në këtë udhëzues',expectedRevision:1,executionAllowed:false,verifyProposal:true};
 const proposal=await runtime.proposeVersion('owner',id,req),quality=await runtime.previewProposalQuality('owner',id,{proposalId:proposal.proposalId,files:proposal.files,paths:proposal.qualityVerification.pages,sourceRevision:1});
 assert.equal((await runtime.getVersion('owner',id,1)).files['index.html'],added.files['index.html']);
 await runtime.saveVersion('owner',id,proposal.files,1,proposal.proposalId,quality.qualityReceipt);
 const host='http://127.0.0.1:'+server.address().port,url=host+'/sites/'+id+'/index.html',input={sourceRevision:2,operationsRevision:2,expectedRelease:null,includeCatalog:true,includeOrders:true,indexable:false};
 const pre=await runtime.previewPublication('owner',id,{...input,path:'index.html'});assert.match(pre.html,/Persona/);
 const release=await runtime.mutatePublication('owner',id,{...input,action:'publish',approved:true}),dom=new JSDOM(await(await fetch(url)).text(),{url,runScripts:'dangerously'});t.after(()=>dom.window.close());
 const d=dom.window.document,wizard=d.querySelector('[data-xs-component="wizard"]'),step=[...wizard.querySelectorAll('[data-xs-wizard-step]')],next=wizard.querySelector('[data-xs-wizard-nav="next"]');
 assert.deepEqual(step.map(s=>s.querySelector('h3').textContent),['Persona','Sasia','Artikulli']);
 for(const [i,n] of [1,1,0].entries()){step[i].querySelectorAll('input')[n].click();next.click()}
 const click=label=>[...wizard.querySelectorAll('button')].find(b=>b.textContent===label).click();
 click(f.reserve);click(f.basket);click(f.copy);
 const order=d.querySelector('form[data-order]'),booking=d.querySelector('form[data-xs-workflow-form="booking"]'),contact=d.querySelector('form[data-xs-workflow-form="contact"]');
 assert.equal(booking.elements.quantity.value,'4');assert.equal(order.querySelector('input[data-price]').value,'3');assert.match(order.querySelector('output').textContent,/24/);assert.match(contact.elements.message.value,/Sasia: 3/);
 order.elements.name.value='QA visitor';order.elements.email.value='qa@example.invalid';order.elements.consent.checked=true;
 assert.equal((await fetch(order.action,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(new dom.window.FormData(order))})).status,200);
 const state=await runtime.getOperations('owner',id);assert.equal(state.orders[0].totalMinor,2400);assert.equal(state.catalog[0].stock,1);
 await runtime.mutatePublication('owner',id,{...input,action:'unpublish',expectedRelease:release.release});
});
