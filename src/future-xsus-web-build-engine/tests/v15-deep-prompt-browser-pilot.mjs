// Local, isolated Chromium + HTTP. Production proof is performed separately.
import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
import {chromium} from 'playwright-core';import pack from '@sparticuz/chromium';
import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {createAdmission} from '../admission.mjs';
import {generateFromPrompt} from '../intelligence.mjs';import {analyzeDeepPromptOutline,verifyDeepPromptOutline} from '../deep-prompt-outline.mjs';import {importArchive} from '../archive-import.mjs';
import {cases,prompt,transport} from './fixtures/v15-deep-prompt-fixtures.mjs';import {cases as collections,payload} from './fixtures/v14-natural-collection-fixtures.mjs';
const directory=await mkdtemp(join(tmpdir(),'xs-v151-')),runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport)});
const {server}=createPersistentGateway({runtime,admission:createAdmission({maxRssBytes:1024*1024*1024})});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});
const counts={projects:0,views:0,links:0,calculations:0,forms:0,backend:0,withdrawn:0};const evidence=[];
try{
 for(const [language,c] of Object.entries(cases))for(const variant of ['formula','collection','mixed']){
  const text=prompt(c,{variant}),outline=analyzeDeepPromptOutline(text,language),name='QA V15.1 '+language+' '+variant;
  const id=(await runtime.generate('owner',{name,language,prompt:text})).job.id,files=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,files,0);
  assert(verifyDeepPromptOutline(files,outline,language,name));
  const price=outline.model.pages.find(x=>x.title===c.price).path,contact=outline.model.pages.find(x=>x.title===c.contact).path,booking=outline.model.pages.find(x=>x.title===c.booking).path;
  const state=await runtime.mutateOperations('owner',id,{action:'booking.configure',payload:{capacity:4,timeZone:'UTC',schedule:{days:[0,1,2,3,4,5,6],startHour:10,endHour:22}},expectedRevision:0,sourceRevision:1,requestId:randomUUID()});
  if(['collection','mixed'].includes(variant)){
   let cs=await runtime.getCollections('owner',id);const col=cs.collections[0],fixture=collections[language],url=origin+'/projects/'+id+'/collections';
   const send=async values=>fetch(url,{method:'POST',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify({action:'create',collectionId:col.id,payload:{values:payload(fixture,values)},sourceRevision:1,expectedRevision:cs.revision,requestId:randomUUID()})});
   const valid=fixture.valid[0],response=await send(valid.values);assert.equal(response.status,200);cs=await runtime.getCollections('owner',id);
   assert.deepEqual(fixture.outputs.map(k=>cs.collections[0].records[0].values[k]),valid.computed);counts.backend+=2;
   for(const invalid of fixture.invalid){assert.equal((await send(invalid)).status,422);assert.deepEqual(await runtime.getCollections('owner',id),cs);counts.backend+=2}
  }
  const opts={sourceRevision:1,operationsRevision:state.revision,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},check=await runtime.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check));
  const release=await runtime.mutatePublication('owner',id,{...opts,action:'publish',approved:true}),base=origin+'/sites/'+id+'/';
  const ctx=await browser.newContext({reducedMotion:'reduce'}),page=await ctx.newPage();await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(base)?r.continue():r.abort());const errors=[];page.on('pageerror',e=>errors.push(String(e.message)));
  const verify=async()=>{assert.equal(await page.locator('html').getAttribute('lang'),language);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2));assert.match(await page.locator('meta[name=robots]').getAttribute('content'),/noindex/);counts.views++};
  for(const width of [390,768,1280]){
   await page.setViewportSize({width,height:900});assert.equal((await page.goto(base+'index.html')).status(),200);await verify();
   assert(await page.getByText(c.copy,{exact:true}).isVisible());assert(await page.getByText(c.aboutCopy,{exact:true}).isVisible());assert(await page.getByText(c.cardCopy,{exact:true}).isVisible());
   await Promise.all([page.waitForURL(base+price),page.getByRole('link',{name:c.button,exact:true}).click()]);await verify();counts.links++;
   assert(await page.getByText(c.priceCopy,{exact:true}).isVisible());
   if(['formula','mixed'].includes(variant)){
    for(const [i,k] of c.fields.entries())await page.locator('[data-xs-program-input='+k+']').fill(String(c.values[i]));
    for(const [i,k] of c.outputs.entries()){assert.equal(Number(await page.locator('[data-xs-program-output='+k+']').textContent()),c.expected[i]);counts.calculations++}
    await page.locator('[data-xs-program-input='+c.fields[0]+']').fill('99999');
    for(const k of c.outputs){assert.equal(await page.locator('[data-xs-program-output='+k+']').textContent(),await page.locator('[data-xs-program]').getAttribute('data-xs-program-empty'));counts.calculations++}
   }if(['collection','mixed'].includes(variant))assert.equal(await page.locator('form[action*="/collect/"]').count(),0);
   for(const [path,kind] of [[contact,'contact'],[booking,'booking']]){assert.equal((await page.goto(base+path)).status(),200);await verify();assert.equal(await page.locator('form[data-xs-workflow-form='+kind+']').count(),1);assert.equal(await page.locator('form[data-order]').count(),0);counts.forms++}
  }
  const submit=(kind,payload)=>fetch(base+kind,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({name:'QA',email:'qa@example.invalid',release:release.release,requestId:randomUUID(),...payload})});
  assert.equal((await submit('contact',{message:'QA quote'})).status,200);const slot=new Date(Date.now()+4*86400000).toISOString().slice(0,10)+'T19:00';
  assert.equal((await submit('booking',{slot,quantity:'4'})).status,200);assert.notEqual((await submit('order',{})).status,200);counts.backend+=3;
  const saved=await runtime.getOperations('owner',id);assert.equal(saved.contacts.length,1);assert.equal(saved.reservations.length,1);assert.equal(saved.orders.length,0);counts.backend+=3;
  assert.deepEqual(errors,[]);await ctx.close();
  await runtime.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});for(const path of Object.keys(files).filter(x=>x.endsWith('.html'))){assert.equal((await fetch(base+path)).status,404);counts.withdrawn++}
  counts.projects++;evidence.push({language,variant,ok:true});console.log('PASS',language,variant,JSON.stringify(counts))
 }
 assert.equal(counts.projects,9);console.log('XSUS_V151_BROWSER '+JSON.stringify({counts,evidence}));
}finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})}
