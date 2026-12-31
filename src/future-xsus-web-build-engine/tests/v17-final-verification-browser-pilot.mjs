import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
import {chromium} from 'playwright-core';import pack from '@sparticuz/chromium';
import {generateFromPrompt} from '../intelligence.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {createCoreRegeneration} from '../core-regeneration.mjs';import {createAdmission} from '../admission.mjs';import {importArchive} from '../archive-import.mjs';import {matrix,transport,numericExpected,damaged,repairs} from './fixtures/v17-final-verification-fixtures.mjs';
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});
const counts={projects:0,views:0,navigations:0,calculations:0,invalidInputs:0,backendChecks:0,repairChecks:0,wizardTransitions:0,configurations:0,recordsPreserved:0,withdrawn:0,language:{en:0,sq:0,fr:0},kinds:{}};
const start=Number(process.env.XSUS_QA_START??0),end=Number(process.env.XSUS_QA_END??matrix.length);
try{for(const row of matrix.slice(start,end)){
 const {c,language:l,kind}=row,directory=await mkdtemp(join(tmpdir(),'xs-v1710-'));
 const cfg={directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:input=>createCoreRegeneration({transport,name:row.id,language:l})({...input,revision:input.expectedRevision})};
 const rt=await createPersistentRuntime(cfg),{server}=createPersistentGateway({runtime:rt,admission:createAdmission({limit:500,maxActive:8})});await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const ctx=await browser.newContext({reducedMotion:'reduce'}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 try{
  const http=(path,{token='owner',method='GET',body}={})=>fetch(origin+path,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
  const generated=await http('/projects',{method:'POST',body:{name:row.id,language:l,prompt:row.prompt}});assert.equal(generated.status,201,await generated.clone().text());const id=(await generated.json()).job.id,path='/projects/'+id,root=origin+'/sites/'+id+'/';let revision=1,operationsRevision=0;
  let files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
  assert.deepEqual((await rt.getVersion('owner',id,1)).files,files);await assert.rejects(rt.getVersion('other',id,1),/Not found/);counts.backendChecks+=2;
  const colPath=path+'/collections',get=async()=>await (await http(colPath)).json();
  let privateStrings=[];
  if(kind==='workflow'||kind==='dashboard'||kind==='repair'){
   assert.equal((await http(colPath,{token:null})).status,401);assert.equal((await http(colPath,{token:'other'})).status,404);counts.backendChecks+=2;
   let state=await get();const mutate=async(cid,action,payload)=>{const r=await http(colPath,{method:'POST',body:{action,payload,collectionId:cid,requestId:randomUUID(),sourceRevision:revision,expectedRevision:state.revision}});assert.equal(r.status,200,await r.clone().text());state=await r.json();counts.backendChecks++;};
   if(kind==='workflow'){
    const col=i=>state.collections.find(x=>x.schema.title===c.titles[i]);for(const [i,choice,qty,target] of [[0,c.choices[0],row.threshold,1],[1,c.choices[0],row.threshold-1,2],[2,c.choices[1],row.threshold,2]]){
     const key=row.id+'-'+i;privateStrings.push(key);await mutate(col(0).id,'create',{values:Object.fromEntries(c.keys.map((k,j)=>[k,[key,choice,qty][j]]))});const rec=col(0).records.at(-1),before=state.collections.map(x=>x.records.length);await mutate(col(0).id,'review',{id:rec.id,status:'approved'});
     for(let j=1;j<=3;j++){const pos=state.collections.findIndex(x=>x.id===col(j).id),chosen=j===target||j===3;assert.equal(col(j).records.length,before[pos]+Number(chosen));if(chosen)assert.equal(col(j).records.at(-1).values[c.keys[0]],key);counts.backendChecks++}
    }
   }else if(kind==='dashboard'){
    const cid=state.collections[0].id,dp=path+'/generated-dashboards/'+c.dashboardKey;
    assert.equal((await http(dp,{token:'other'})).status,404);assert.equal((await http(dp,{token:null})).status,401);counts.backendChecks+=2;
    for(const entry of c.rows){privateStrings.push(entry.input[0]);await mutate(cid,'create',{values:Object.fromEntries(c.fields.map((k,i)=>[k,entry.input[i]]))})}
    for(let i=0;i<2;i++)await mutate(cid,'review',{id:state.collections[0].records[i].id,status:'approved'});
    const res=await http(dp);assert.equal(res.status,200);assert.equal(res.headers.get('cache-control'),'no-store');const d=await res.json();assert.equal(d.revision,state.revision);assert.equal(d.publicAccess,false);assert.equal(d.widgets[0].report.rows[0].value,Number(((c.rows[0].total+c.rows[1].total)/2).toPrecision(12)));assert.equal(d.widgets[1].report.rows[0].value,1);assert.deepEqual(d.widgets[3].api.rows,c.rows.slice(0,2).map(x=>({[c.fields[0]]:x.input[0],[c.total]:x.total})));counts.backendChecks+=7;
   }else{
    await mutate(state.collections[0].id,'create',{values:c.record});privateStrings.push(c.record.email);const preserved=state.collections,good=files,bad=damaged(good,l);await rt.saveVersion('owner',id,bad,1);revision=2;
    let report=await rt.checkPublication('owner',id,{sourceRevision:revision,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false});assert(!report.ready);counts.repairChecks++;
    const p=await rt.proposeVersion('owner',id,{files:bad,prompt:repairs[l],language:l,expectedRevision:revision,executionAllowed:false,verifyProposal:true});assert.deepEqual(p.files,good);assert.equal(p.repairCycle.after.findingCount,0);assert(p.qualityVerification.required);counts.repairChecks+=3;
    await assert.rejects(rt.saveVersion('owner',id,p.files,revision,p.proposalId),/Proposal verification required/);const q=await rt.previewProposalQuality('owner',id,{proposalId:p.proposalId,sourceRevision:revision,paths:p.qualityVerification.pages,files:p.files});await rt.saveVersion('owner',id,p.files,revision,p.proposalId,q.qualityReceipt);revision=3;files=p.files;
    assert.deepEqual((await rt.getVersion('owner',id,2)).files,bad);assert.deepEqual((await rt.getVersion('owner',id,3)).files,good);assert.deepEqual((await get()).collections,preserved);counts.repairChecks+=3;counts.recordsPreserved++;
   }
   const reopened=await createPersistentRuntime(cfg);try{assert.deepEqual((await reopened.getCollections('owner',id)).collections,(await get()).collections);counts.backendChecks++}finally{await reopened.flushTraffic()}
  }
  if(kind==='journey'){
    const s=await rt.mutateOperations('owner',id,{action:'booking.configure',payload:{capacity:4,timeZone:'UTC',schedule:{days:[0,1,2,3,4,5,6],startHour:10,endHour:22}},sourceRevision:revision,expectedRevision:0,requestId:randomUUID()});
    const v=await rt.mutateOperations('owner',id,{action:'catalog.create',payload:{name:'Synthetic instrument',description:'QA',priceMinor:1250,currency:'EUR',stock:4},sourceRevision:revision,expectedRevision:s.revision,requestId:randomUUID()});operationsRevision=v.revision;counts.backendChecks+=2;
  }
  const opts={sourceRevision:revision,operationsRevision,expectedRelease:null,includeCatalog:kind==='journey',includeOrders:false,indexable:false},check=await rt.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check.issues));const release=await rt.mutatePublication('owner',id,{...opts,action:'publish',approved:true});
  const pages=Object.keys(files).filter(p=>p.endsWith('.html'));for(const width of [390,768,1280]){
   await page.setViewportSize({width,height:900});for(const p of pages){
    assert.equal((await page.goto(root+p)).status(),200);assert.equal(await page.locator('html').getAttribute('lang'),l);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2));counts.views++;
    const body=await page.locator('body').textContent();for(const secret of privateStrings)assert(!body.includes(secret));
    if(kind==='journey'){assert.equal(await page.locator('form[data-xs-workflow-form=contact]').count(),Number(p===row.routes[0]));assert.equal(await page.locator('form[data-xs-workflow-form=booking]').count(),Number(p===row.routes[1]));assert.equal(body.includes('Synthetic instrument'),p===row.routes[2]);counts.backendChecks+=3}
    if(kind==='numeric'&&p===c.path){const input=page.locator('[data-xs-program-input]'),out=page.locator('[data-xs-program-output]');for(const [a,b] of [[8.5,12],[12.5,5]]){await input.nth(0).fill(String(a));await input.nth(1).fill(String(b));assert.deepEqual((await out.allTextContents()).map(Number),numericExpected(a,b,row.step));counts.calculations+=6}await input.nth(0).fill('101');const empty=await page.locator('.xs-program').getAttribute('data-xs-program-empty');assert((await out.allTextContents()).every(x=>x===empty));counts.invalidInputs+=6;}
    if(kind==='repair'&&p==='index.html'){const input=page.locator('[data-xs-program-input]');await input.nth(0).fill('4');await input.nth(1).fill('5');assert.deepEqual((await page.locator('[data-xs-program-output]').allTextContents()).map(Number),[20,20+c.addition]);counts.calculations+=2;
      const wiz=page.locator('[data-xs-component="wizard"]'),steps=wiz.locator('[data-xs-wizard-step]'),next=wiz.locator('[data-xs-wizard-nav="next"]');assert(await next.isDisabled());await steps.nth(0).locator('input').first().click();await next.click();assert(await steps.nth(1).isVisible());await steps.nth(1).locator('input').first().click();await next.click();assert.equal(await wiz.locator('[data-xs-wizard-results] li').count(),2);await wiz.locator('[data-xs-wizard-nav="reset"]').click();assert(await steps.nth(0).isVisible());counts.wizardTransitions+=3;
    }else if(kind==='repair'&&p===c.path){const box=page.locator('.xs-config-panel'),fields=box.locator('input'),cf=c.configuration,selected=Math.max(1,cf.min);for(let n=0;n<selected;n++)await fields.nth(n).click();assert.equal(await box.locator('[data-xs-config-total]').textContent(),((cf.baseMinor+cf.prices.slice(0,selected).reduce((a,b)=>a+b,0))/100).toFixed(2)+' EUR');await box.locator('[data-xs-config-reset]').click();assert.equal(await fields.evaluateAll(a=>a.filter(e=>e.checked).length),0);counts.configurations++;
    }
   }
   if(kind==='journey'){await page.goto(root+row.chain[0]);for(const p of row.chain.slice(1)){await Promise.all([page.waitForURL(root+p),page.locator('.xs-named-journey .xs-journey-link').click()]);counts.navigations++}}
  }
  if(kind==='journey'){const person={name:'QA Visitor',email:'qa@example.invalid'},submit=(kind,data)=>fetch(root+kind,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({release:release.release,requestId:randomUUID(),...data})});assert.equal((await submit('contact',{...person,message:'Synthetic estimate'})).status,200);const date=new Date(Date.now()+3*86400000).toISOString().slice(0,10),slot=date+'T19:00';assert.equal((await submit('booking',{...person,slot,quantity:'4'})).status,200);const state=await rt.getOperations('owner',id);assert.equal(state.contacts[0].message,'Synthetic estimate');assert.equal(state.reservations[0].status,'pending');await rt.mutateOperations('owner',id,{action:'booking.status',payload:{id:state.reservations[0].id,status:'confirmed'},expectedRevision:state.revision,sourceRevision:revision,requestId:randomUUID()});assert.equal((await submit('booking',{...person,slot,quantity:'1'})).status,409);counts.backendChecks+=5}
  assert.deepEqual(errors,[]);await rt.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});for(const p of pages){assert.equal((await fetch(root+p)).status,404);counts.withdrawn++}
  counts.projects++;counts.language[l]++;counts.kinds[kind]=(counts.kinds[kind]??0)+1;console.log('PASS',row.id,l,kind,JSON.stringify(counts));
 }catch(e){console.error('FAIL',row.id,l,kind,e);throw e}finally{await ctx.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})}
}console.log('XSUS_V1710_BROWSER',JSON.stringify(counts))}finally{await browser.close()}
