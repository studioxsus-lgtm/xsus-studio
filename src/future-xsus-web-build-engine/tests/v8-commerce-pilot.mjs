// Optional actual Chromium audit, isolated HTTP service and disposable data.
// npm install --no-save playwright-core @sparticuz/chromium in the repo root.
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
import {chromium} from 'playwright-core';import chromiumBinary from '@sparticuz/chromium';
import {generateFromPrompt} from '../intelligence.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {importArchive} from '../archive-import.mjs';
const a={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
const fixtures={en:'Create a ceramic shop website. No online payments.\nBusiness goals: accept order requests and manage stock',sq:'Krijo website për një dyqan qeramike. Pa pagesa online.\nQëllimet e biznesit: pranojë kërkesa për porosi dhe menaxhojë stokun',fr:'Créez un site professionnel pour une boutique de poterie. Sans paiement en ligne.\nObjectifs de l’entreprise : accepter des commandes et gérer le stock'};
const dir=await mkdtemp(join(tmpdir(),'xsus-v8-pilot-')),runtime=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,a)}),{server}=createPersistentGateway({runtime});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:await chromiumBinary.executablePath(),args:chromiumBinary.args,headless:true}),results=[];
try{
 for(const [language,prompt] of Object.entries(fixtures)){
  const id=(await runtime.generate('owner',{name:'QA V8 '+language,language,prompt})).job.id,files=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,files,0);
  const route=(await runtime.getVersion('owner',id,1)).memory.analysis.businessIntelligence.goals[0].routes[0],url=origin+'/sites/'+id+'/'+route;
  const mutate=(action,payload,expectedRevision)=>runtime.mutateOperations('owner',id,{action,payload,expectedRevision,sourceRevision:1,requestId:randomUUID()});
  const products=[['QA Cup',800,'EUR',5,'Cups'],['QA Plate',1200,'EUR',4,'Plates'],['QA Foreign',500,'USD',4,'Other'],['QA Empty',500,'EUR',0,'Other']];
  let state;for(const [i,[name,priceMinor,currency,stock,category]] of products.entries())state=await mutate('catalog.create',{name,description:'QA isolated',priceMinor,currency,stock,category},i);
  const [cup,plate,foreign]=state.catalog.map(c=>c.id),options={sourceRevision:1,operationsRevision:4,expectedRelease:null,includeCatalog:true,includeOrders:true,indexable:false},check=await runtime.checkPublication('owner',id,options);assert(check.ready,JSON.stringify(check));
  const privateView=await runtime.previewPublication('owner',id,{...options,paths:[route]});
  const pv=await browser.newPage({viewport:{width:390,height:850}});await pv.setContent('<iframe sandbox="allow-scripts" style="width:390px;height:800px"></iframe>');await pv.locator('iframe').evaluate((e,html)=>{e.srcdoc=html},privateView.pages[0].html);
  const pf=pv.frameLocator('iframe');await pf.locator('[data-basket-review]:not([hidden])').waitFor();await pf.locator('[name="qty-'+cup+'"]').fill('2');assert(await pf.locator('button[type="submit"]').isDisabled());assert.equal(await pf.locator('output').textContent(),await pf.locator('html').evaluate(e=>new Intl.NumberFormat(e.lang,{style:'currency',currency:'EUR'}).format(16)));await pv.close();
  assert.equal((await fetch(url)).status,404);
  const release=await runtime.mutatePublication('owner',id,{...options,action:'publish',approved:true});
  const views=[];const page=await browser.newPage();let errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  for(const width of [390,768,1280]){
   await page.setViewportSize({width,height:900});await page.goto(url);const form=page.locator('form[data-order]');await form.locator('[data-basket-review]:not([hidden])').waitFor();
   const field=(sku)=>form.locator('[name="qty-'+sku+'"]'),total=(n)=>page.evaluate(n=>new Intl.NumberFormat(document.documentElement.lang,{style:'currency',currency:'EUR'}).format(n/100),n*100);
   assert(await form.locator('button[type="submit"]').isDisabled());assert.equal(await form.locator('input[data-price]').count(),3);
   await field(cup).fill('2');await field(plate).fill('1');assert.equal(await form.locator('output').textContent(),await total(28));
   await form.locator('[data-catalog-filter]').selectOption(':Plates');assert(await field(cup).isHidden());assert.equal(await form.locator('output').textContent(),await total(28));
   await form.locator('[data-basket-lines] li').filter({hasText:'QA Cup'}).locator('button').click();assert.equal(await form.locator('output').textContent(),await total(12));await form.locator('[data-catalog-filter]').selectOption('*');
   await field(foreign).fill('2');assert(await form.locator('button[type="submit"]').isDisabled());await field(foreign).fill('0');await field(cup).fill('6');assert(await form.locator('button[type="submit"]').isDisabled());
   await form.locator('[data-basket-clear]').click();assert.equal(await form.locator('output').textContent(),'0');assert(await form.locator('button[type="submit"]').isDisabled());
   await field(cup).fill('2');await field(plate).fill('1');assert.equal(await form.locator('output').textContent(),await total(28));
   const geometry=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,buttons:[...document.querySelectorAll('[data-basket-step]')].filter(e=>!e.hidden).map(e=>{const r=e.getBoundingClientRect();return Math.min(r.width,r.height)})}));assert(geometry.scroll<=geometry.width+2,JSON.stringify(geometry));assert(geometry.buttons.every(v=>v>=44),JSON.stringify(geometry));views.push({width,geometry,subtotal:28});
  }
  await page.locator('form[data-order] input[name="name"]').fill('QA isolated guest');await page.locator('form[data-order] input[name="email"]').fill('qa@example.invalid');await page.locator('form[data-order] input[name="consent"]').check();
  const response=await Promise.all([page.waitForNavigation(),page.locator('form[data-order] button[type="submit"]').click()]);assert.equal(response[0]?.status(),200);assert((await page.locator('body').innerText()).includes('QA Cup × 2'));assert(!(await page.locator('body').innerText()).includes('qa@example.invalid'));
  state=await runtime.getOperations('owner',id);assert.equal(state.orders[0].totalMinor,2800);assert.equal(state.catalog[0].stock,3);assert.equal(state.catalog[1].stock,3);assert.equal(state.orders[0].status,'pending');assert.equal(state.administration.orders.pending,1);assert.equal(state.administration.inventory.reservedProducts,2);assert.equal(state.inventory.products[0].reserved,2);assert.equal(state.inventory.products[0].onHand,5);assert.equal(state.inventory.movements.filter(m=>m.kind==='order.reserve').length,2);
  state=await mutate('order.status',{id:state.orders[0].id,status:'confirmed'},state.revision);
  state=await mutate('invoice.create',{orderId:state.orders[0].id,items:[],seller:{name:'QA Seller',address:'QA address',taxId:'QA ID'},customer:{name:'QA Customer',address:'QA billing address',taxId:'',email:'qa@example.invalid'},taxRateBps:2100,taxReason:'',dueDate:new Date(Date.now()+7*86400000).toISOString().slice(0,10)},state.revision);
  assert.equal(state.billing.documents[0].grossMinor,2800);assert.equal(state.billing.documents[0].netMinor,2314);assert.equal(state.billing.documents[0].taxMinor,486);
  state=await mutate('invoice.finalize',{id:state.billing.documents[0].id},state.revision);assert.equal(state.billing.documents[0].number,'BILL-000001');
  const documentId=state.billing.documents[0].id,date=new Date().toISOString().slice(0,10);
  state=await mutate('payment.record',{documentId,amountMinor:1000,method:'cash',date,reference:'QA offline 1'},state.revision);assert.equal(state.payments.documents[0].balanceMinor,1800);assert.equal(state.administration.finances[0].outstandingMinor,1800);
  state=await mutate('payment.record',{documentId,amountMinor:1800,method:'bank_transfer',date,reference:'QA offline 2'},state.revision);assert.equal(state.payments.documents[0].status,'paid');
  assert.equal(state.payments.onlineEnabled,false);
  assert.equal(state.crm.suggestions.find(s=>s.email==='qa@example.invalid').count,2);
  state=await mutate('crm.create',{name:'QA isolated guest',email:'qa@example.invalid',stage:'lead',note:'QA private CRM followup',followUpDate:date},state.revision);const cid=state.crm.profiles[0].id;
  assert.equal(state.crm.profiles[0].history.length,0);assert.equal(state.administration.crm.followUpDue,1);assert.equal(state.crm.profiles[0].candidates.length,2);
  state=await mutate('crm.link',{id:cid,kind:'order',recordId:state.orders[0].id},state.revision);
  state=await mutate('crm.link',{id:cid,kind:'billing',recordId:documentId},state.revision);
  assert.equal(state.crm.profiles[0].history.length,2);assert.equal(state.crm.profiles[0].history.find(r=>r.kind==='billing').paymentStatus,'paid');
  assert.doesNotMatch(await(await fetch(url)).text(),/QA private CRM followup|qa@example.invalid/);


  assert.doesNotMatch(await(await fetch(url)).text(),/QA billing address|BILL-000001/);
  state=await mutate('order.status',{id:state.orders[0].id,status:'cancelled'},state.revision);assert.equal(state.billing.documents[0].status,'void');assert.equal(state.payments.documents[0].status,'void_review');assert.equal(state.administration.billing.voidReview,1);assert.equal(state.administration.finances[0].voidReviewMinor,2800);assert.equal(state.administration.finances[0].outstandingMinor,0);
  for(const entry of state.payments.entries.filter(e=>e.kind==='receive'))state=await mutate('payment.refund',{receiptId:entry.id,amountMinor:entry.amountMinor,method:entry.method,date,reference:'QA refund '+entry.id.slice(0,8)},state.revision);
  assert.equal(state.payments.documents[0].status,'void_clear');assert.equal(state.administration.billing.voidReview,0);assert.equal(state.administration.finances[0].netRecordedMinor,0);assert.equal(state.administration.finances[0].refundedMinor,2800);assert.equal(state.payments.documents[0].netPaidMinor,0);assert.equal(state.crm.profiles[0].history.find(r=>r.kind==='billing').paymentStatus,'void_clear');
assert.equal(state.catalog[0].stock,5);assert.equal(state.catalog[1].stock,4);assert.equal(state.inventory.products[0].reserved,0);assert.equal(state.inventory.movements.filter(m=>m.kind==='order.cancelled').length,2);assert(!errors.length,errors.join(';'));
  await runtime.mutatePublication('owner',id,{...options,operationsRevision:state.revision,expectedRelease:release.release,action:'unpublish'});assert.equal((await fetch(url)).status,404);await page.close();
  results.push({language,views,subtotalMinor:2800,stockBefore:[5,4],reserved:[3,3],restored:[5,4],administrationVerified:true,crmVerified:true,offlinePaymentVerified:true,billingVerified:true,invoiceGrossMinor:2800,invoiceNetMinor:2314,invoiceTaxMinor:486,inventoryLedgerVerified:true,privatePreviewLocked:true,withdrawn:true,errors});
 }
 console.log(JSON.stringify(results,null,2));if(process.argv[2])await writeFile(process.argv[2],JSON.stringify(results,null,2));
}finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})}
