import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
import {chromium} from 'playwright-core';import pack from '@sparticuz/chromium';
import {generateFromPrompt} from '../intelligence.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {createCoreRegeneration} from '../core-regeneration.mjs';import {createAdmission} from '../admission.mjs';import {importArchive} from '../archive-import.mjs';
import {matrix,transport,numericExpected,vectors,damaged,repairs} from './fixtures/v18-final-verification-fixtures.mjs';
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});
const counts={projects:0,views:0,navigations:0,calculations:0,invalidInputs:0,backendChecks:0,componentChecks:0,repairChecks:0,recordsPreserved:0,withdrawn:0,language:{en:0,sq:0,fr:0},kinds:{}};
try{for(const row of matrix){
 const {c,language:l,kind}=row,dir=await mkdtemp(join(tmpdir(),'xs-v1810-'));
 const cfg={directory:dir,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:input=>createCoreRegeneration({transport,name:row.id,language:l})({...input,revision:input.expectedRevision})};
 const rt=await createPersistentRuntime(cfg),{server}=createPersistentGateway({runtime:rt,admission:createAdmission({limit:500,maxActive:8})});await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const ctx=await browser.newContext({reducedMotion:'reduce'}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 try{
  const http=(path,{token='owner',method='GET',body}={})=>fetch(origin+path,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
  const generated=await http('/projects',{method:'POST',body:{name:row.id,language:l,prompt:row.prompt}});assert.equal(generated.status,201,await generated.clone().text());
  const id=(await generated.json()).job.id,path='/projects/'+id,root=origin+'/sites/'+id+'/';let revision=1,operationsRevision=0;
  let files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
  assert.deepEqual((await rt.getVersion('owner',id,1)).files,files);await assert.rejects(rt.getVersion('other',id,1),/Not found/);counts.backendChecks+=2;
  const colPath=path+'/collections',get=async()=>await (await http(colPath)).json();
  const secrets=[];
  if(kind==='backend'||kind==='edit'){
   assert.equal((await http(colPath,{token:null})).status,401);assert.equal((await http(colPath,{token:'other'})).status,404);counts.backendChecks+=2;
   let state=await get(),col=state.collections[0];
   const mutate=async(action,payload,expected=200)=>{
    const res=await http(colPath,{method:'POST',body:{action,payload,collectionId:col.id,requestId:randomUUID(),sourceRevision:revision,expectedRevision:state.revision}});
    assert.equal(res.status,expected,await res.clone().text());counts.backendChecks++;
    if(expected===200){state=await res.json();col=state.collections[0]}
   };
   if(kind==='backend'){
    const api=path+'/generated-apis/'+c.apiKey+'/pages/',pending=path+'/generated-apis/'+c.pendingKey+'/pages/1',dash=path+'/generated-dashboards/'+c.dashboardKey;
    for(const url of [api+1,pending,dash]){assert.equal((await http(url,{token:null})).status,401);assert.equal((await http(url,{token:'other'})).status,404);counts.backendChecks+=2}
    await mutate('create',{values:{...row.rows[0].values,[c.fields[5]]:row.rows[0].total-0.01}},422);
    await mutate('create',{values:{...row.rows[0].values,[c.total]:0}},400);assert.equal(col.records.length,0);counts.backendChecks++;
    for(const item of row.rows){
     secrets.push(item.values[c.fields[0]]);await mutate('create',{values:item.values});
     assert.equal(col.records.at(-1).values[c.total],item.total);assert.equal(col.records.at(-1).values[c.subtotalKey],item.subtotal);counts.backendChecks+=2;
    }
    const p=(await (await http(pending)).json());assert.equal(p.rows.length,1);counts.backendChecks++;
    for(const rec of [...col.records])await mutate('review',{id:rec.id,status:'approved'});
    const sorted=[...row.rows].sort((a,b)=>b.total-a.total).map(x=>({[c.fields[0]]:x.values[c.fields[0]],[c.total]:x.total}));
    const first=await http(api+1);assert.equal(first.status,200);assert.equal(first.headers.get('cache-control'),'no-store');const result=await first.json();assert.deepEqual(result.rows,sorted.slice(0,2));assert.equal(result.publicAccess,false);assert.deepEqual((await (await http(api+2)).json()).rows,sorted.slice(2));assert.deepEqual((await (await http(pending)).json()).rows,[]);counts.backendChecks+=6;
    const d=await (await http(dash)).json();assert.deepEqual(d.widgets[3].api,result);assert.equal(d.widgets[1].report.rows[0].value,0);counts.backendChecks+=2;
   }else{
    await mutate('create',{values:row.record});secrets.push(row.record.email);const preserved=state.collections,original=files;
    const p=await rt.proposeVersion('owner',id,{prompt:row.command,language:l,expectedRevision:revision,files,executionAllowed:false});
    assert.equal(p.operations.length,7);assert.equal(p.files[c.recordPath],files[c.recordPath]);assert(p.qualityVerification.required);
    await assert.rejects(rt.saveVersion('owner',id,p.files,revision,p.proposalId),/Proposal verification required/);
    const q=await rt.previewProposalQuality('owner',id,{proposalId:p.proposalId,sourceRevision:revision,files:p.files,paths:p.qualityVerification.pages});await rt.saveVersion('owner',id,p.files,revision++,p.proposalId,q.qualityReceipt);files=p.files;
    const good=files,bad=damaged(good,l);await rt.saveVersion('owner',id,bad,revision++);const blocked=await rt.checkPublication('owner',id,{sourceRevision:revision,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false});assert(!blocked.ready);
    const proposal=await rt.proposeVersion('owner',id,{prompt:repairs[l],language:l,expectedRevision:revision,files:bad,executionAllowed:false});assert.deepEqual(proposal.files,good);assert.equal(proposal.repairCycle.after.findingCount,0);
    await assert.rejects(rt.saveVersion('owner',id,proposal.files,revision,proposal.proposalId),/Proposal verification required/);
    const receipt=await rt.previewProposalQuality('owner',id,{proposalId:proposal.proposalId,sourceRevision:revision,files:proposal.files,paths:proposal.qualityVerification.pages});await rt.saveVersion('owner',id,proposal.files,revision++,proposal.proposalId,receipt.qualityReceipt);files=proposal.files;
    assert.deepEqual((await rt.getVersion('owner',id,1)).files,original);assert.deepEqual((await rt.getVersion('owner',id,2)).files,good);assert.deepEqual((await rt.getVersion('owner',id,3)).files,bad);assert.deepEqual((await rt.getVersion('owner',id,4)).files,good);assert.deepEqual((await get()).collections,preserved);counts.recordsPreserved++;counts.repairChecks+=12;
   }
   const reopened=await createPersistentRuntime(cfg);try{assert.deepEqual((await reopened.getCollections('owner',id)).collections,(await get()).collections);counts.backendChecks++}finally{await reopened.flushTraffic()}
  }
  if(kind==='journey'){
   const mutate=async(action,payload)=>{const s=await rt.mutateOperations('owner',id,{action,payload,sourceRevision:revision,expectedRevision:operationsRevision,requestId:randomUUID()});operationsRevision=s.revision;return s};
   await mutate('booking.configure',{capacity:3,timeZone:'UTC',schedule:{days:[0,1,2,3,4,5,6],startHour:10,endHour:22}});await mutate('catalog.create',{name:'QA specimen '+row.variant,description:'Synthetic QA',priceMinor:1840,currency:'EUR',stock:4});counts.backendChecks+=2;
  }
  const opts={sourceRevision:revision,operationsRevision,expectedRelease:null,includeCatalog:kind==='journey',includeOrders:false,indexable:false},check=await rt.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check.issues));const release=await rt.mutatePublication('owner',id,{...opts,action:'publish',approved:true});
  const pages=Object.keys(files).filter(p=>p.endsWith('.html'));
  const checkComponents=async()=>{
   const table=page.locator('[data-xs-component="table"]'),first=table.locator('tbody tr td:first-child'),prices=table.locator('tbody tr td:nth-child(3)');
   const original=await prices.allTextContents();assert.equal(original[0],(kind==='rich'?row.newPrice:row.price)+' EUR');await table.locator('thead button').nth(2).click();const asc=(await prices.allTextContents()).map(parseFloat);assert.deepEqual(asc,[...asc].sort((a,b)=>a-b));await table.locator('thead button').nth(2).click();const desc=(await prices.allTextContents()).map(parseFloat);assert.deepEqual(desc,[...desc].sort((a,b)=>b-a));counts.componentChecks+=3;
   const faq=page.locator('[data-xs-component="faq"] details');await faq.nth(0).locator('summary').click();await faq.nth(1).locator('summary').click();assert.equal(await page.locator('[data-xs-component="faq"] details[open]').count(),1);assert.equal(await faq.nth(1).getAttribute('open'),'');counts.componentChecks+=2;
   if(kind==='rich'){
    const choice=page.locator('[data-xs-component="choice"]');await choice.locator('input').nth(1).check();assert(await choice.locator('.xs-choice-detail').nth(1).isVisible());assert(!(await choice.locator('.xs-choice-detail').nth(0).isVisible()));counts.componentChecks+=2;
    const wizard=page.locator('[data-xs-component="wizard"]'),steps=wizard.locator('[data-xs-wizard-step]'),next=wizard.locator('[data-xs-wizard-nav="next"]');assert(await next.isDisabled());await steps.nth(0).locator('input').nth(1).check();await next.click();await steps.nth(1).locator('input').nth(0).check();await next.click();assert.deepEqual(await wizard.locator('[data-xs-wizard-results] li').allTextContents(),[row.selection.steps[0][0]+': '+row.selection.steps[0][2],row.selection.steps[1][0]+': '+row.selection.steps[1][1]]);counts.componentChecks+=3;
   }
   const base=kind==='rich'?row.priceBase:row.newBase,config=kind==='rich'?row.selection:c.rich,box=page.locator('.xs-config-panel'),fields=box.locator('input'),selected=Math.max(1,config.min);
   for(let i=0;i<selected;i++)await fields.nth(i).check();assert.equal(await box.locator('[data-xs-config-total]').textContent(),((base*100+config.prices.slice(0,selected).reduce((a,b)=>a+b,0))/100).toFixed(2)+' '+config.currency);
   await box.locator('[data-xs-config-reset]').click();assert.equal(await fields.evaluateAll(a=>a.filter(x=>x.checked).length),0);counts.componentChecks+=2;
  };
  for(const width of [390,768,1280]){
   await page.setViewportSize({width,height:900});
   for(const p of pages){
    assert.equal((await page.goto(root+p)).status(),200);assert.equal(await page.locator('html').getAttribute('lang'),l);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2));counts.views++;
    const body=await page.locator('body').textContent();for(const secret of secrets){assert(!body.includes(secret));counts.backendChecks++}
    if(kind==='journey'){assert.equal(await page.locator('form[data-xs-workflow-form=contact]').count(),Number(p===row.routes[0]));assert.equal(await page.locator('form[data-xs-workflow-form=booking]').count(),Number(p===row.routes[1]));assert.equal(body.includes('QA specimen '+row.variant),p===row.routes[2]);assert.equal(await page.locator('form[data-order]').count(),0);counts.backendChecks+=4}
    if(kind==='numeric'&&p===c.path){
     const input=page.locator('[data-xs-program-input]'),out=page.locator('[data-xs-program-output]');
     for(const [a,b] of vectors){await input.nth(0).fill(String(a));await input.nth(1).fill(String(b));assert.deepEqual((await out.allTextContents()).map(Number),numericExpected(a,b,row.rate));counts.calculations+=6}
     await input.nth(0).fill('101');const empty=await page.locator('.xs-program').getAttribute('data-xs-program-empty');assert((await out.allTextContents()).every(x=>x===empty));counts.invalidInputs+=6;
    }
    if(['rich','edit'].includes(kind)&&p===c.path)await checkComponents();
    if(kind==='edit'&&p==='index.html'){const input=page.locator('[data-xs-program-input]');await input.nth(0).fill('4');await input.nth(1).fill('5');assert.deepEqual((await page.locator('[data-xs-program-output]').allTextContents()).map(Number),[20,22]);counts.calculations+=2}
   }
   if(kind==='journey')for(const chain of row.chains){await page.goto(root+chain[0]);for(const next of chain.slice(1)){const links=page.locator('.xs-named-journey .xs-journey-link'),hrefs=await links.evaluateAll(a=>a.map(e=>e.href)),matching=hrefs.map((h,i)=>h===root+next?i:-1).filter(i=>i>=0);assert.equal(matching.length,1);await Promise.all([page.waitForURL(root+next),links.nth(matching[0]).click()]);counts.navigations++}assert.equal(await page.locator('.xs-named-journey').count(),0)}
  }
  if(kind==='journey'){
   const person={name:'QA Visitor',email:'qa@example.invalid'},submit=(kind,data)=>fetch(root+kind,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({release:release.release,requestId:randomUUID(),...data})});
   assert.equal((await submit('contact',{...person,message:'Synthetic estimate'})).status,200);const date=new Date(Date.now()+3*86400000).toISOString().slice(0,10),slot=date+'T19:00';assert.equal((await submit('booking',{...person,slot,quantity:'3'})).status,200);
   const state=await rt.getOperations('owner',id);assert.equal(state.contacts[0].message,'Synthetic estimate');assert.equal(state.reservations[0].status,'pending');await rt.mutateOperations('owner',id,{action:'booking.status',payload:{id:state.reservations[0].id,status:'confirmed'},expectedRevision:state.revision,sourceRevision:revision,requestId:randomUUID()});assert.equal((await submit('booking',{...person,slot,quantity:'1'})).status,409);assert.equal(state.orders.length,0);counts.backendChecks+=6;
  }
  assert.deepEqual(errors,[]);await rt.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});for(const p of pages){assert.equal((await fetch(root+p)).status,404);counts.withdrawn++}
  counts.projects++;counts.language[l]++;counts.kinds[kind]=(counts.kinds[kind]??0)+1;console.log('PASS',row.id,JSON.stringify(counts));
 }catch(e){console.error('FAIL',row.id,e);throw e}finally{await ctx.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(dir,{force:true,recursive:true})}
}console.log('XSUS_V1810_BROWSER',JSON.stringify(counts))}finally{await browser.close()}
