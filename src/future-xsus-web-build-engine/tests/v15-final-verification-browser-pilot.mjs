// Isolated local production-path exercise: real generated archives, persistent
// runtime, HTTP publication, authenticated reports, actual Chromium. Only
// upstream core responses and local test identities are fixtures.
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
import {chromium} from 'playwright-core';import pack from '@sparticuz/chromium';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {createAdmission} from '../admission.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {importArchive} from '../archive-import.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {componentState} from '../component-synthesis.mjs';
import {repairWebsite} from '../automatic-repair.mjs';
import {matrix,transport} from './fixtures/v15-final-verification-fixtures.mjs';
const rootDirectory=await mkdtemp(join(tmpdir(),'xs-v1510-'));
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||await pack.executablePath(),args:['--no-sandbox','--disable-dev-shm-usage'],headless:true});
const counts={projects:0,views:0,navigations:0,calculations:0,invalid:0,componentChecks:0,backendChecks:0,edits:0,repairs:0,withdrawn:0,byLanguage:{en:0,sq:0,fr:0},byKind:{component:0,formula:0,backend:0}};
const num=v=>Number(Number(v).toFixed(6));
async function exercise(row){
 const {id:label,language,kind,c,prompt,heading}=row,directory=join(rootDirectory,label);
 const cfg={directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt(input,transport)};
 const rt=await createPersistentRuntime(cfg),{server}=createPersistentGateway({runtime:rt,admission:createAdmission({limit:1000,maxRssBytes:2*1024*1024*1024})});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const ctx=await browser.newContext({reducedMotion:'reduce'}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(5000);
 await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 try{
  const request=(path,{token='owner',method='GET',body}={})=>fetch(origin+path,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
  const generation=await request('/projects',{method:'POST',body:{name:label,language,prompt}});
  assert.equal(generation.status,201,await generation.clone().text());const id=(await generation.json()).job.id;
  const original=importArchive((await rt.download('owner',id)).archive).files;let files=original,revision=1;
  await rt.saveVersion('owner',id,original,0);
  let baseMinor=c.baseMinor;
  if(kind==='component'){
   const proposal=await createCoreRegeneration({transport,name:label,language})({files:original,prompt:row.edit,executionAllowed:false,revision:1});
   assert.equal(componentState(proposal.files,c.path).blocks[0].configuration.base,c.baseMinor+700);
   baseMinor=c.baseMinor+700;const bad={...proposal.files};delete bad['xs-configurator.js'];
   const restored=repairWebsite(bad,{language});assert.equal(restored.status,'ready',JSON.stringify(restored.after));assert.deepEqual(restored.files,proposal.files);
   files=restored.files;await rt.saveVersion('owner',id,files,1);revision=2;
   assert.deepEqual((await rt.getVersion('owner',id,1)).files,original);assert.deepEqual((await rt.getVersion('owner',id,2)).files,files);counts.edits++;counts.repairs++;
  }
  if(kind==='backend'){
   const path='/projects/'+id+'/collections',get=async()=>(await request(path)).json();let state=await get(),col=state.collections[0],total=col.schema.fields.at(-1).key;
   const mutate=(action,payload)=>request(path,{method:'POST',body:{action,payload,collectionId:col.id,requestId:randomUUID(),sourceRevision:1,expectedRevision:state.revision}});
   const d=i=>Object.fromEntries(c.fields.map((k,j)=>[k,c.rows[i].input[j]]));
   const invalid=await mutate('create',{values:{...d(0),[c.fields.at(-1)]:c.rows[0].total-1}});assert.equal(invalid.status,422);assert.deepEqual(await get(),state);counts.backendChecks+=2;
   for(let i=0;i<3;i++){const res=await mutate('create',{values:d(i)});assert.equal(res.status,200,await res.clone().text());state=await res.json();assert.equal(state.collections[0].records[i].values[total],c.rows[i].total);counts.backendChecks+=2}
   for(let i=0;i<2;i++){const res=await mutate('review',{id:state.collections[0].records[i].id,status:'approved'});assert.equal(res.status,200);state=await res.json();counts.backendChecks++}
   const rpath=path+'/'+col.id+'/reports/';
   for(const [rid,values] of [[c.reportId,c.rows.slice(0,2).map(x=>x.total)],[c.averageId,[num((c.rows[0].total+c.rows[1].total)/2)]],[c.pendingId,[1]]]){const r=await request(rpath+rid);assert.equal(r.status,200);assert.deepEqual((await r.json()).rows.map(x=>num(x.value)),values.map(num));assert.equal((await request(rpath+rid,{token:null})).status,401);assert.equal((await request(rpath+rid,{token:'other'})).status,404);counts.backendChecks+=4}
   const reopened=await createPersistentRuntime(cfg);assert.deepEqual((await reopened.getCollections('owner',id)).collections,state.collections);await reopened.flushTraffic();counts.backendChecks++;
  }
  const opts={sourceRevision:revision,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},check=await rt.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check.issues));
  const release=await rt.mutatePublication('owner',id,{...opts,action:'publish',approved:true}),site=origin+'/sites/'+id+'/';
  const paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort((a,b)=>a==='index.html'?-1:b==='index.html'?1:a.localeCompare(b));
  for(const width of [390,768,1280]){
   await page.setViewportSize({width,height:900});
   for(const path of paths){
    assert.equal((await page.goto(site+path,{waitUntil:'domcontentloaded'})).status(),200);
    assert.equal(await page.locator('html').getAttribute('lang'),language);
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2),'horizontal overflow '+path);
    counts.views++;
    if(path==='index.html'){
     assert((await page.locator('main').textContent()).includes(heading));
     if(kind!=='backend'){
      assert.equal(await page.locator('.xs-v156-focus').count(),1);
      const journey=page.locator('.xs-named-journey-1').getByRole('link',{name:c.page??c.price,exact:true});
      await Promise.all([page.waitForURL(site+c.path),journey.click()]);counts.navigations++;
      // Go back to exercise FAQ on the actual home page.
      await page.goto(site+'index.html',{waitUntil:'domcontentloaded'});
      if(kind==='component'){
       const faq=page.locator('[data-xs-component="faq"] details').first();
       await faq.locator('summary').click();assert.equal(await faq.getAttribute('open'),'');await faq.locator('summary').click();assert.equal(await faq.getAttribute('open'),null);counts.componentChecks+=2;
      }
     }
    }
    if(path!==c.path)continue;
    if(kind==='component'){
     const box=page.locator('.xs-config-panel'),fields=box.locator('input'),out=box.locator('output');
     for(let i=0;i<c.max;i++){await fields.nth(i).click();assert.equal(await out.textContent(),((baseMinor+c.prices.slice(0,i+1).reduce((a,b)=>a+b,0))/100).toFixed(2)+' '+c.currency);counts.componentChecks++}
     if(c.max<c.options.length){assert(await fields.nth(c.max).isDisabled());counts.componentChecks++}
     await box.locator('[data-xs-config-reset]').click();assert.equal(await box.locator('[data-xs-config-count]').textContent(),'0');counts.componentChecks++;
    }else if(kind==='formula'){
     const field=k=>page.locator('[data-xs-program-input='+k+']'),out=k=>page.locator('[data-xs-program-output='+k+']');
     for(const v of c.vectors){await field(c.fields[0]).fill(String(v.input[0]));await field(c.fields[1]).selectOption(String(v.input[1]));await field(c.fields[2]).fill(String(v.input[2]));for(const [i,k] of c.outputs.entries()){assert.equal(num(await out(k).textContent()),num(v.expected[i]));counts.calculations++}}
     await field(c.fields[0]).fill('999999');for(const k of c.outputs){assert.equal(await out(k).textContent(),await page.locator('.xs-program').getAttribute('data-xs-program-empty'));counts.invalid++}
    }else{
     const html=await page.content();assert(!html.includes(c.report));assert(!html.includes(c.rows[0].input[0]));counts.backendChecks+=2;
    }
   }
  }
  assert.deepEqual(errors,[]);await rt.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});
  for(const path of paths){assert.equal((await fetch(site+path)).status,404);counts.withdrawn++}
  counts.projects++;counts.byLanguage[language]++;counts.byKind[kind]++;console.log('PASS',label,language,kind,JSON.stringify(counts));
 }finally{await ctx.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})}
}
try{
 const start=Number(process.env.QA_START||0),limit=Number(process.env.QA_LIMIT||100);
 for(const row of matrix.slice(start,start+limit))await exercise(row);
 assert.equal(counts.projects,Math.min(limit,100-start));console.log('XSUS_V1510_BROWSER '+JSON.stringify(counts));
}finally{await browser.close();await rm(rootDirectory,{force:true,recursive:true})}
