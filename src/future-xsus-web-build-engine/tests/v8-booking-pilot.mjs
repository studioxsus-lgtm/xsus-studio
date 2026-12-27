// Actual Chromium + isolated persistent HTTP runtime, no external reservations.
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
import {chromium} from 'playwright-core';import chromiumBinary from '@sparticuz/chromium';
import {generateFromPrompt} from '../intelligence.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {importArchive} from '../archive-import.mjs';
import {utcToBookingLocal} from '../business-time.mjs';
const a={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
const fixtures={en:'Create a restaurant website. No online payments.\nBusiness goals: accept reservation requests',sq:'Krijo website për restorant. Pa pagesa online.\nQëllimet e biznesit: pranojë kërkesa për rezervime',fr:'Créez un site professionnel pour un restaurant. Sans paiement en ligne.\nObjectifs de l’entreprise : accepter des demandes de réservation'};
const dir=await mkdtemp(join(tmpdir(),'xsus-v8-booking-')),runtime=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,a)}),{server}=createPersistentGateway({runtime});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:await chromiumBinary.executablePath(),args:chromiumBinary.args,headless:true}),results=[];
try{
 for(const [language,prompt] of Object.entries(fixtures)){
  const id=(await runtime.generate('owner',{name:'QA Booking '+language,language,prompt})).job.id,files=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,files,0);
  const route=Object.keys(files).find(p=>p.endsWith('reservations.html'))??Object.keys(files).find(p=>p.endsWith('.html')&&files[p].includes('data-xs-feature="booking"'));assert(route);const url=origin+'/sites/'+id+'/'+route;
  const mutate=(action,payload,expectedRevision)=>runtime.mutateOperations('owner',id,{action,payload,expectedRevision,sourceRevision:1,requestId:randomUUID()});
  const zone='Europe/Tirane',schedule={days:[0,1,2,3,4,5,6],startHour:10,endHour:20};
  let state=await mutate('booking.configure',{capacity:4,timeZone:zone,schedule},0);
  const date=utcToBookingLocal(new Date(Date.now()+3*86400000).toISOString().slice(0,16),zone).slice(0,10),slot=date+'T15:00';
  state=await mutate('booking.request',{name:'PRIVATE QA person',email:'private@example.invalid',slot,quantity:3,timeZone:zone},state.revision);
  state=await mutate('booking.status',{id:state.reservations[0].id,status:'confirmed'},state.revision);
  state=await mutate('booking.request',{name:'PRIVATE pending',email:'pending@example.invalid',slot,quantity:4,timeZone:zone},state.revision);
  const options={sourceRevision:1,operationsRevision:state.revision,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},check=await runtime.checkPublication('owner',id,options);assert(check.ready,JSON.stringify(check));
  const privateView=await runtime.previewPublication('owner',id,{...options,paths:[route]});
  assert(!privateView.pages[0].html.includes('private@example.invalid'));const pv=await browser.newPage({viewport:{width:390,height:850}});await pv.setContent('<iframe sandbox="allow-scripts" style="width:390px;height:800px"></iframe>');await pv.locator('iframe').evaluate((e,html)=>{e.srcdoc=html},privateView.pages[0].html);
  const pf=pv.frameLocator('iframe');await pf.locator('[data-booking-calendar]:not([hidden])').waitFor();await pf.locator('[data-booking-date]').selectOption(date);await pf.locator('[data-booking-hour]').selectOption(slot);assert.equal(await pf.locator('[name=slot]').inputValue(),slot);assert(await pf.locator('form[data-xs-workflow-form=booking] button[type=submit]').isDisabled());await pv.close();
  assert.equal((await fetch(url)).status,404);
  const release=await runtime.mutatePublication('owner',id,{...options,action:'publish',approved:true});
  const page=await browser.newPage(),errors=[],views=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  for(const width of [390,768,1280]){
   await page.setViewportSize({width,height:900});await page.goto(url);const form=page.locator('form[data-xs-workflow-form=booking]');
   await form.locator('[data-booking-calendar]:not([hidden])').waitFor();await form.locator('[data-booking-date]').selectOption(date);
   assert.match(await form.locator('option[value="'+slot+'"]').textContent(),/1/);
   await form.locator('[name=quantity]').fill('2');assert(await form.locator('option[value="'+slot+'"]').isDisabled());
   await form.locator('[name=quantity]').fill('1');await form.locator('[data-booking-hour]').selectOption(slot);assert.equal(await form.locator('[name=slot]').inputValue(),slot);
   assert(!(await page.content()).includes('private@example.invalid'));assert(!(await page.content()).includes(state.reservations[0].id));
   const geometry=await page.evaluate(()=>({width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth}));assert(geometry.scroll<=geometry.width+2,JSON.stringify(geometry));views.push({width,geometry,remaining:1});
  }
  const form=page.locator('form[data-xs-workflow-form=booking]');await form.locator('[name=name]').fill('QA visitor');await form.locator('[name=email]').fill('qa@example.invalid');
  const [response]=await Promise.all([page.waitForNavigation(),form.locator('button[type=submit]').click()]);assert.equal(response?.status(),200);
  state=await runtime.getOperations('owner',id);assert.equal(state.reservations.length,3);assert.equal(state.reservations[2].status,'pending');
  state=await mutate('booking.status',{id:state.reservations[2].id,status:'confirmed'},state.revision);assert.equal(state.reservations.filter(r=>r.status==='confirmed').reduce((n,r)=>n+r.quantity,0),4);
  await page.goto(url);await page.locator('[data-booking-date]').selectOption(date);assert(await page.locator('option[value="'+slot+'"]').isDisabled());
  const post=await fetch(origin+'/sites/'+id+'/booking',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({release:release.release,requestId:randomUUID(),name:'QA forged',email:'qa@example.invalid',slot,quantity:'1'})});assert.equal(post.status,409);assert.equal((await runtime.getOperations('owner',id)).reservations.length,3);
  state=await mutate('booking.status',{id:state.reservations[0].id,status:'cancelled'},state.revision);await page.reload();await page.locator('[data-booking-date]').selectOption(date);assert.match(await page.locator('option[value="'+slot+'"]').textContent(),/3/);
  assert(!errors.length,errors.join(';'));await runtime.mutatePublication('owner',id,{...options,operationsRevision:state.revision,expectedRelease:release.release,action:'unpublish'});assert.equal((await fetch(url)).status,404);await page.close();
  results.push({language,views,confirmedCapacity:4,rejectedOverbooking:true,restored:3,privatePreviewLocked:true,withdrawn:true,errors});
 }
 console.log(JSON.stringify(results,null,2));if(process.argv[2])await writeFile(process.argv[2],JSON.stringify(results,null,2));
}finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})}
