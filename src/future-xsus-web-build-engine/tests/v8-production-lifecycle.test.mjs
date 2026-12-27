// Final V8 release gate: one connected synthetic business lifecycle per locale.
// Real persistent runtime/HTTP, disposable data, local-only publication,
// explicitly injected core contract fixture and test clock. No live payments.
import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {importArchive} from '../archive-import.mjs';
import {BUSINESS_RULES} from '../business-automation.mjs';
const core={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
const fixtures={
 en:{prompt:'Create a restaurant website. No online payments.\nBusiness goals: receive contact requests, accept reservation requests, accept order requests, manage stock',stock:'Set low-stock threshold for "QA Product" to 7 units.',follow:'Set CRM follow-up for "QA Customer" to 2027-01-20.'},
 sq:{prompt:'Krijo website për restorant. Pa pagesa online.\nQëllimet e biznesit: marrë kërkesa për kontakt, pranojë kërkesa për rezervime, pranojë kërkesa për porosi, menaxhojë stokun',stock:'Vendos pragun e stokut të ulët për "QA Product" në 7 copë.',follow:'Cakto datën e ndjekjes së klientit "QA Customer" më 2027-01-20.'},
 fr:{prompt:'Créez un site professionnel pour un restaurant. Sans paiement en ligne.\nObjectifs de l’entreprise : recevoir des demandes de contact, accepter des demandes de réservation, accepter des commandes, gérer le stock',stock:'Fixe le seuil de stock faible pour "QA Product" à 7 unités.',follow:'Fixe le suivi du client "QA Customer" au 2027-01-20.'}
};
const person={name:'QA Customer',email:'qa@example.invalid'},product={name:'QA Product',description:'Isolated QA',priceMinor:1210,currency:'EUR',stock:10};
for(const [language,f] of Object.entries(fixtures))test('V8 connected production gate '+language,async t=>{
 t.mock.timers.enable({apis:['Date'],now:Date.parse('2027-01-02T10:00:00Z')});
 const directory=await mkdtemp(join(tmpdir(),'xsus-v8-final-')),accounts={owner:randomUUID(),staff:randomUUID(),other:randomUUID()},config={directory,verifyIdentity:async token=>accounts[token]?{id:accounts[token]}:null,generate:input=>generateFromPrompt(input,core)};
 const runtime=await createPersistentRuntime(config),{server}=createPersistentGateway({runtime});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',{name:'QA V8 final '+language,language,prompt:f.prompt}),id=created.job.id,files=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,files,0);
 const v=await runtime.getVersion('owner',id,1),goals=v.memory.analysis.businessIntelligence;assert.deepEqual(goals.goals.map(g=>g.goal),['enquiries','reservations','orders','inventory']);assert(goals.sourceReady);assert.equal(goals.paymentsEnabled,false);
 const [contactRoute,bookingRoute,catalogRoute]=goals.goals.slice(0,3).map(g=>g.routes[0]);const base='http://127.0.0.1:'+server.address().port,site=base+'/sites/'+id+'/';
 const call=(path,token='owner',input,project=id)=>fetch(base+'/projects/'+project+'/'+path,{method:input===undefined?'GET':'POST',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(input===undefined?{}:{'Content-Type':'application/json'})},body:input===undefined?undefined:JSON.stringify(input)});
 const good=async(r)=>{assert.equal(r.status,200,await r.clone().text());return r.json()};let s=await good(await call('operations'));const get=async()=>s=await good(await call('operations'));const input=(action,payload)=>({action,payload,expectedRevision:s.revision,sourceRevision:1,requestId:randomUUID()});const op=async(action,payload)=>s=await good(await call('operations','owner',input(action,payload)));
 const reject=(action,payload,status=409)=>call('operations','owner',input(action,payload)).then(r=>assert.equal(r.status,status,action));
 const tasks=()=>s.automation.active.map(t=>t.rule).sort(),balance=()=>s.payments.documents[0],stock=()=>s.inventory.products[0];
 assert.equal(s.businessEditorVersion,1);assert.equal((await call('operations',null)).status,401);assert.equal((await call('operations','other')).status,404);
 await op('booking.configure',{capacity:4,timeZone:'Europe/Tirane',schedule:{days:[0,1,2,3,4,5,6],startHour:10,endHour:20}});
 await op('catalog.create',product);const sku=s.catalog[0].id;await op('inventory.configure',{id:sku,threshold:8});await op('automation.configure',{rules:BUSINESS_RULES,approved:true});assert.deepEqual(tasks(),[]);
 const options={sourceRevision:1,operationsRevision:s.revision,expectedRelease:null,includeCatalog:true,includeOrders:true,indexable:false},check=await runtime.checkPublication('owner',id,options);assert.equal(check.ready,true,JSON.stringify(check));
 const preview=await runtime.previewPublication('owner',id,{...options,paths:[contactRoute,bookingRoute,catalogRoute]});assert.equal(preview.submissionsEnabled,false);
 for(const path of [contactRoute,bookingRoute,catalogRoute])assert.equal((await fetch(site+path)).status,404);
 assert.equal((await call('publication','owner',{...options,action:'publish',approved:false})).status,400);
 const release=await good(await call('publication','owner',{...options,action:'publish',approved:true}));assert.equal(release.published,true);
 for(const path of Object.keys(files).filter(p=>p.endsWith('.html'))){const r=await fetch(site+path,{method:'HEAD'});assert.equal(r.status,200,path);assert.equal(r.headers.get('x-xsus-release'),release.release)}
 const submit=(kind,p,requestId=randomUUID())=>fetch(site+kind,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({release:release.release,requestId,...person,...p})});
 assert.equal((await submit('contact',{message:'PRIVATE QA CONTACT'})).status,200);
 assert.equal((await submit('booking',{slot:'2027-01-05T15:00',quantity:'3'})).status,200);
 const req=randomUUID();assert.equal((await submit('order',{consent:'on',['qty-'+sku]:'2'},req)).status,200);assert.equal((await submit('order',{consent:'on',['qty-'+sku]:'2'},req)).status,200);
 await get();const oid=s.orders[0].id,rid=s.reservations[0].id,mid=s.contacts[0].id;
 assert.equal(s.orders.length,1);assert.equal(s.orders[0].totalMinor,2420);assert.equal(s.reservations[0].slot,'2027-01-05T14:00');assert.deepEqual([stock().available,stock().reserved,stock().onHand],[8,2,10]);assert.deepEqual(tasks(),['booking_review','contact_review','order_review','stock_low']);
 assert.equal(s.administration.orders.pending,1);assert.equal(s.administration.bookings.pending,1);assert.equal(s.administration.inventory.reservedProducts,1);
 let access=await good(await call('business-access'));assert.equal((await call('business-portal','staff')).status,404);access=await good(await call('business-access','owner',{action:'grant',accountId:accounts.staff,scopes:['messages','bookings','fulfillment','inventory'],expiresOn:'2027-01-12',sourceRevision:1,expectedRevision:access.revision,approved:true}));
 let staff=await good(await call('business-portal','staff'));assert(!staff.automation&&!staff.billing&&!staff.payments&&!staff.crm&&!staff.businessEditorVersion);
 const staffInput=(action,payload)=>({action,payload,expectedRevision:staff.revision,sourceRevision:1,accessRevision:staff.accessRevision,requestId:randomUUID()});const staffOp=async(action,payload)=>staff=await good(await call('business-portal','staff',staffInput(action,payload)));
 for(const action of ['invoice.create','payment.record','crm.create','automation.configure','business.propose','business.apply'])assert.equal((await call('business-portal','staff',staffInput(action,{}))).status,404,action);
 assert.equal((await call('operations','staff')).status,404);await staffOp('booking.status',{id:rid,status:'confirmed'});await staffOp('order.status',{id:oid,status:'confirmed'});
 await get();assert.equal(s.orders[0].status,'confirmed');assert.equal(s.reservations[0].status,'confirmed');assert.deepEqual(tasks(),['contact_review','order_fulfill','stock_low']);
 assert.equal((await submit('booking',{slot:'2027-01-05T15:00',quantity:'2'})).status,409);assert.equal((await submit('booking',{slot:'2027-01-05T21:00',quantity:'1'})).status,409);
 await op('invoice.create',{orderId:oid,items:[],seller:{name:'QA Seller',address:'QA address',taxId:'QA ID'},customer:{...person,address:'QA billing address',taxId:''},taxRateBps:2100,taxReason:'',dueDate:'2027-01-03'});const bill=s.billing.documents[0].id;assert.deepEqual([s.billing.documents[0].grossMinor,s.billing.documents[0].netMinor,s.billing.documents[0].taxMinor],[2420,2000,420]);
 await op('invoice.finalize',{id:bill});assert.equal(s.billing.documents[0].number,'BILL-000001');
 const payment=(amountMinor,reference,date='2027-01-02')=>({documentId:bill,amountMinor,method:'cash',date,reference});
 await op('payment.record',payment(1000,'QA receipt 1'));assert.equal(balance().balanceMinor,1420);await op('payment.record',payment(1420,'QA receipt 2'));assert.equal(balance().status,'paid');
 await reject('payment.record',payment(1,'QA excess'));const receipt=s.payments.entries.find(e=>e.reference==='QA receipt 2');await op('payment.refund',{receiptId:receipt.id,amountMinor:420,method:'cash',date:'2027-01-02',reference:'QA refund'});assert.equal(balance().netPaidMinor,2000);assert.equal(balance().balanceMinor,420);assert.equal(s.administration.finances[0].outstandingMinor,420);assert.equal(s.payments.onlineEnabled,false);
 await op('crm.create',{...person,stage:'active',note:'PRIVATE QA CRM',followUpDate:'2027-01-03'});const cid=s.crm.profiles[0].id;assert.equal(s.crm.profiles[0].candidates.length,4);
 for(const [kind,recordId] of [['contact',mid],['reservation',rid],['order',oid],['billing',bill]])await op('crm.link',{id:cid,kind,recordId});
 assert.equal(s.crm.profiles[0].history.length,4);assert.equal(s.crm.profiles[0].history.find(r=>r.kind==='billing').balanceMinor,420);
 // UTC day boundary: read-only dashboard sees calendar dates but does not create tasks.
 t.mock.timers.setTime(Date.parse('2027-01-03T00:00:00Z'));await get();assert.equal(s.administration.crm.followUpDue,1);assert.equal(s.administration.billing.overdue,0);assert(!tasks().includes('crm_followup'));await op('automation.evaluate',{});assert(tasks().includes('crm_followup'));assert(!tasks().includes('invoice_overdue'));
 t.mock.timers.setTime(Date.parse('2027-01-04T00:00:00Z'));await get();assert.equal(s.administration.billing.overdue,1);assert.equal(s.administration.finances[0].overdueMinor,420);assert(!tasks().includes('invoice_overdue'));await op('automation.evaluate',{});const overdue=s.automation.active.find(t=>t.rule==='invoice_overdue');assert(overdue);assert.equal(overdue.sourceId,bill);
 await op('automation.evaluate',{});assert.equal(s.automation.active.filter(t=>t.rule==='invoice_overdue').length,1);assert.equal(s.automation.active.find(t=>t.rule==='invoice_overdue').id,overdue.id);
 await op('payment.record',payment(420,'QA final balance','2027-01-04'));assert.equal(balance().balanceMinor,0);assert.equal(s.administration.finances[0].outstandingMinor,0);assert(!tasks().includes('invoice_overdue'));assert.equal(s.automation.history.find(t=>t.id===overdue.id).reason,'resolved');assert.equal(s.crm.profiles[0].history.find(r=>r.kind==='billing').paymentStatus,'paid');
 const propose=prompt=>goodCall(prompt);async function goodCall(prompt){return good(await call('operations','owner',input('business.propose',{prompt})))}
 const proposal=await propose(f.stock);assert.equal(proposal.change.before,8);assert.equal(proposal.change.after,7);assert.equal(proposal.change.ruleEnabled,true);assert.equal(stock().threshold,8);
 await op('automation.evaluate',{});await reject('business.apply',{proposalId:proposal.proposalId,approved:true});const fresh=await propose(f.stock);const oldStock=stock().available,oldPrice=s.catalog[0].priceMinor;
 await op('business.apply',{proposalId:fresh.proposalId,approved:true});assert.equal(stock().threshold,7);assert.equal(stock().available,oldStock);assert.equal(s.catalog[0].priceMinor,oldPrice);assert(!tasks().includes('stock_low'));
 const follow=await propose(f.follow);await op('business.apply',{proposalId:follow.proposalId,approved:true});assert.equal(s.crm.profiles[0].followUpDate,'2027-01-20');assert(!tasks().includes('crm_followup'));
 staff=await good(await call('business-portal','staff'));await staffOp('order.status',{id:oid,status:'fulfilled'});await staffOp('booking.status',{id:rid,status:'cancelled'});await staffOp('contact.read',{id:mid});await get();
 assert.deepEqual([stock().available,stock().reserved,stock().onHand],[8,0,8]);assert.equal(s.orders[0].status,'fulfilled');assert.equal(s.reservations[0].status,'cancelled');assert.deepEqual(tasks(),[]);assert.equal(s.staffAudit.entries.length,5);
 assert.equal((await submit('booking',{slot:'2027-01-05T15:00',quantity:'4'})).status,200);
 assert.equal((await submit('order',{consent:'on',['qty-'+sku]:'1'})).status,200);await get();const second=s.orders.find(r=>r.id!==oid);assert.equal(stock().available,7);await op('order.status',{id:second.id,status:'cancelled'});assert.equal(stock().available,8);
 for(const p of [contactRoute,bookingRoute,catalogRoute]){const html=await(await fetch(site+p)).text();assert.doesNotMatch(html,/PRIVATE QA CONTACT|PRIVATE QA CRM|QA billing address|QA receipt 1|BILL-000001|qa@example.invalid|businessEditorVersion|staffAudit/)}
 assert.deepEqual((await runtime.getVersion('owner',id,1)).files,files);assert.equal(s.payments.onlineEnabled,false);
 access=await good(await call('business-access'));await good(await call('business-access','owner',{action:'revoke',accountId:accounts.staff,sourceRevision:1,expectedRevision:access.revision,approved:true}));assert.equal((await call('business-portal','staff')).status,404);
 const restarted=await createPersistentRuntime(config),again=await restarted.getOperations('owner',id);for(const field of ['orders','catalog','reservations','inventory','billing','payments','crm','automation'])assert.deepEqual(again[field],s[field],field);await restarted.flushTraffic();
 await good(await call('publication','owner',{...options,operationsRevision:s.revision,expectedRelease:release.release,action:'unpublish'}));for(const path of Object.keys(files).filter(p=>p.endsWith('.html')))assert.equal((await fetch(site+path)).status,404,path);
 t.diagnostic('12 linked phases; EUR 24.20 / 20.00 / 4.20; 4.20 overdue closed; 2 roles; exact source and 4 routes preserved; withdrawn; no payment processor.');
});
