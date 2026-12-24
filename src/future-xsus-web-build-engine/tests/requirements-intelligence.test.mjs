import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analyzeWebsiteIntent,naturalPageList} from '../requirements-intent.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {ordersAllowed} from '../requirement-policy.mjs';
import {auditGeneratedWebsite} from '../quality-audit.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const initial={pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Home',body:'Confirmed content'}]},{path:'reservations.html',title:'Reservations',sections:[{kind:'hero',title:'Reservations',body:'Confirmed information'}]},{path:'contact.html',title:'Contact',sections:[{kind:'hero',title:'Contact',body:'Confirmed contact'}],components:[{kind:'form',props:{fields:[{name:'email',label:'Email',type:'email'}]}}]},{path:'products.html',title:'Products',sections:[{kind:'hero',title:'Products',body:'Confirmed products'}]}],capabilities:['booking','commerce'],design:{palette:'studio'}};
const adapters={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:initial})};
const generate=(prompt,language='en')=>generateFromPrompt({prompt,name:'QA Requirements',language},adapters);
const pages=f=>Object.keys(f).filter(p=>p.endsWith('.html')).sort();
for(const [language,prompt] of [
 ['sq','Krijo një website për muze me 3 faqe: Kreu, Vizitat, Kontakt. Dua rezervime vetëm me konfirmim nga pronari. Mos shto formular kontakti. Pa pagesa online.'],
 ['en','Build a museum website with exactly 3 pages: Home, Visits and Contact. Add reservations only after owner confirmation. No contact forms or online payments.'],
 ['fr','Créez un site de musée avec exactement 3 pages : Accueil, Visites et Contact. Ajoutez des réservations uniquement avec confirmation du propriétaire. Sans formulaire de contact ni paiement en ligne.']
])test('exact requested pages, real required booking, protected contact exclusion '+language,async()=>{
 const intent=analyzeWebsiteIntent(prompt,language);
 assert.equal(intent.questions.length,0,JSON.stringify(intent));assert.equal(intent.pageList.names.length,3);assert.ok(intent.required.includes('booking'));assert.ok(intent.disabled.includes('contact'));assert.ok(intent.conditions.includes('booking'));
 const out=await generate(prompt,language);assert.equal(out.status,'draft',JSON.stringify(out.questions));const files=out.result.project.files;
 assert.equal(pages(files).length,3);assert.deepEqual(websiteFeatures(files),{contact:false,booking:true,catalog:false});assert.equal(auditGeneratedWebsite(files).valid,true);
 assert.ok(pages(files).every(p=>!/<form\b/.test(files[p])));
 assert.match(files['index.html'],/data-xs-feature="booking"/);assert.match(files['index.html'],/data-xs-disabled-features="contact"/);
 assert.ok(!files['products.html']);assert.equal(out.publicationAuthorized,false);
});
test('selective negative scope keeps requested museum information and blocks ticket sale',async()=>{
 const prompt='Krijo website për muze me reklama dhe bileta. Pa pagesa online. Mos shto shitje biletash.';
 const out=await generate(prompt,'sq'),files=out.result.project.files;
 assert.ok(files['announcements.html']);assert.ok(files['tickets.html']);assert.equal(files['ticket-sales.html'],undefined);
 assert.ok(!out.result.plan.integrations.some(x=>x.engine==='commerce'));
});
test('unwanted planner reservation and contact form cannot become live features; keep informational contact',async()=>{
 const out=await generate('Build a website for a museum. Without bookings or contact forms. No online payments.');
 assert.equal(out.status,'draft');const files=out.result.project.files;
 assert.equal(files['reservations.html'],undefined);assert.ok(files['contact.html']);assert.doesNotMatch(files['contact.html'],/<form\b|data-xs-feature="contact"/);assert.equal(websiteFeatures(files).contact,false);assert.equal(websiteFeatures(files).booking,false);
 assert.equal(auditGeneratedWebsite(files).valid,true);
});
test('quotation and labeled visitor copy do not become instruction or exclusion',async()=>{
 const p='Create a website.\nWEBSITE SECTIONS:\n1. Hero\n- Text: "No booking and no contact forms."\n2. Contact\n3. Reservations';
 const intent=analyzeWebsiteIntent(p,'en');assert.deepEqual(intent.excluded,[]);const out=await generate(p);assert.equal(out.status,'draft');assert.match(out.result.project.files['index.html'],/No booking and no contact forms/);assert.equal(websiteFeatures(out.result.project.files).contact,true);assert.equal(websiteFeatures(out.result.project.files).booking,true);
});
for(const [language,prompt,pattern] of [
 ['sq','Shto rezervime. Mos shto rezervime.',/përjashtove/],
 ['en','Add contact forms. No contact forms.',/requested and excluded/],
 ['fr','Ajoutez des réservations. Sans réservations.',/demandez et excluez/],
 ['sq','Ndosh­ta shto rezervime.'.replace('­',''),/aktivizosh/],
 ['en','Build a website. Maybe add booking.',/enabled/],
 ['fr','Créez un site. Si possible, ajoutez des réservations.'.replace(',',''),/activer/],
 ['sq','Shto pagesa online.',/nuk kryen pagesa/],
 ['en','Add online payments.',/does not process/],
 ['fr','Ajoutez les paiements en ligne.',/ne traite pas/],
 ['en','Build a site with 4 pages: Home, Visits, Contact.',/4 pages but listed 3/],
 ['sq','Me 3 faqe: Kreu, Kontakt, Kontakt.',/përsëritur/],
 ['fr','Ajoutez des réservations uniquement si le paiement est reçu.',/ambiguë/]
])test('clarifies ambiguous or unsupported request before planning '+language+' '+prompt,async()=>{
 let called=0;const r=await generateFromPrompt({prompt,name:'Test',language},{interpret:async()=>{called++;throw Error('must not interpret unresolved request')},plan:async()=>{called++;throw Error('must not plan')}});
 assert.equal(r.status,'clarification_required',JSON.stringify(r));assert.equal(called,0);assert.match(r.questions.join(' '),pattern);assert.equal(r.publicationAuthorized,false);assert.equal(r.result,undefined);
});
test('quoted titles and declared page order are preserved; conjunction inside quoted title is not split',async()=>{
 const list=naturalPageList('Create a website with 3 pages: Home, "Arts and Crafts", Contact.');
 assert.deepEqual(list.names,['Home','Arts and Crafts','Contact']);const r=await generate('Create a website with 3 pages: Home, "Arts and Crafts", Contact.');
 const files=r.result.project.files;assert.deepEqual(pages(files),['arts-and-crafts.html','contact.html','index.html']);assert.match(files['index.html'],/Arts and Crafts/);
});
test('local HTTP clarification no artifact, resolved prompt saves three pages and can preflight',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-intent-http-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generate(input.prompt,input.language)});
 const gateway=createPersistentGateway({runtime,maxBodyBytes:1048576});
 await new Promise(r=>gateway.server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>{gateway.server.close(r);gateway.server.closeAllConnections()}));
 const base='http://127.0.0.1:'+gateway.server.address().port,call=(p,body,token='owner')=>fetch(base+p,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
 let r=await call('/projects',{name:'Conflict',language:'sq',prompt:'Shto rezervime. Mos shto rezervime.'});assert.equal(r.status,422);assert.match((await r.json()).questions[0],/përjashtove/);assert.equal((await runtime.list('owner')).length,0);
 r=await call('/projects',{name:'Denied',language:'sq',prompt:'Shto rezervime. Mos shto rezervime.'},'other');assert.equal(r.status,401);
 r=await call('/projects',{name:'Resolved',language:'sq',prompt:'Krijo web me 3 faqe: Kreu, Vizitat, Kontakt. Dua rezervime vetëm me konfirmim nga pronari. Mos shto formular kontakti. Pa pagesa online.'});assert.equal(r.status,201,await r.clone().text());const created=await r.json(),id=created.job.id;assert.equal(created.job.status,'completed');
 const files=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,files,0);
 const check={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
 const pre=await runtime.checkPublication('owner',id,check);assert.equal(pre.ready,true,JSON.stringify(pre));assert.equal(pre.pages.length,3);assert.equal(pre.features.contact,false);assert.equal(pre.features.booking,false); // owner has not configured capacity
 const preview=await runtime.previewPublication('owner',id,{...check,path:'index.html'});assert.equal(preview.publicAccess,false);assert.doesNotMatch(preview.html,/button type="submit"/);assert.equal((await fetch(base+'/sites/'+id+'/index.html')).status,404);
});
test('order exclusion survives publication check even if caller explicitly attempts to enable orders',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-intent-orders-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>({id:token}),generate:input=>generate(input.prompt,input.language)});
 const project=await runtime.generate('owner',{name:'Catalogue',language:'en',prompt:'Build a shop with 2 pages: Home, Products. Add catalog. No orders or payments.'});
 const id=project.job.id,files=importArchive((await runtime.download('owner',id)).archive).files;
 assert.equal(websiteFeatures(files).catalog,true);assert.equal(ordersAllowed(files),false);assert.equal(pages(files).length,2);
 const check={sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:true,includeOrders:true,indexable:false};
 const blocked=await runtime.checkPublication('owner',id,check);assert.equal(blocked.ready,false);assert.ok(blocked.issues.includes('orders_excluded'));assert.equal(blocked.features.orders,false);
 const permitted=await runtime.checkPublication('owner',id,{...check,includeOrders:false});assert.equal(permitted.ready,true);assert.equal(permitted.features.catalog,true);
});
test('a booking exclusion preserves explicitly requested contact form and blocks booking',async()=>{
 const out=await generate('Create a website.\nWEBSITE SECTIONS:\n1. Hero\n2. Contact\n3. Reservations\nNo bookings. Add contact forms.');
 const f=out.result.project.files;assert.equal(websiteFeatures(f).contact,true);assert.equal(websiteFeatures(f).booking,false);assert.match(f['index.html'],/<form>/);
});
test('upstream clarification is surfaced as typed questions rather than generic generation error',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-intent-upstream-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>({id:token}),generate:async()=>({status:'clarification_required',questions:['Which pages do you require?'],publicationAuthorized:false})});
 const gateway=createPersistentGateway({runtime,maxBodyBytes:1048576});
 await new Promise(r=>gateway.server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>{gateway.server.close(r);gateway.server.closeAllConnections()}));
 const response=await fetch('http://127.0.0.1:'+gateway.server.address().port+'/projects',{method:'POST',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify({name:'Ambiguous',language:'en',prompt:'Build a website.'})});
 assert.equal(response.status,422);assert.deepEqual(await response.json(),{error:'Clarification required',questions:['Which pages do you require?']});
 assert.ok((await runtime.list('owner')).every(j=>j.status!=='completed'&&!j.artifactId));
});
