import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
import {chromium} from 'playwright-core';
import {generateFromPrompt} from '../intelligence.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {createAdmission} from '../admission.mjs';
import {importArchive} from '../archive-import.mjs';
import {cases,transport} from './fixtures/v20-complex-website-fixtures.mjs';
const spec=process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}:{executablePath:await (await import('@sparticuz/chromium')).default.executablePath(),args:(await import('@sparticuz/chromium')).default.args};
const browser=await chromium.launch({...spec,headless:true});
const count={projects:0,views:0,navigations:0,calculations:0,invalidOutputs:0,components:0,backend:0,localPagesWithdrawn:0};
try{for(const {language:l,b,c,r,a,prompt,pages} of cases){
 const directory=await mkdtemp(join(tmpdir(),'xs-v202-')),cfg={directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt(input,transport)};
 const rt=await createPersistentRuntime(cfg),{server}=createPersistentGateway({runtime:rt,admission:createAdmission({limit:500,maxActive:8})});await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 const ctx=await browser.newContext({reducedMotion:'reduce'}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(origin+'/')?r.continue():r.abort());
 try{
  const http=(path,{token='owner',method='GET',body}={})=>fetch(origin+path,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
  const gen=await http('/projects',{method:'POST',body:{name:'QA V20.2 '+l,language:l,prompt}});assert.equal(gen.status,201,await gen.clone().text());
  const id=(await gen.json()).job.id,path='/projects/'+id,root=origin+'/sites/'+id+'/';
  const files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
  assert.deepEqual((await rt.getVersion('owner',id,1)).files,files);await assert.rejects(rt.getVersion('other',id,1),/Not found/);count.backend+=2;
  const colPath=path+'/collections',api=path+'/generated-apis/'+a.apiKey+'/pages/',pending=path+'/generated-apis/'+a.pendingKey+'/pages/1',dash=path+'/generated-dashboards/'+b.dashboardKey;
  for(const endpoint of [colPath,api+1,pending,dash]){assert.equal((await http(endpoint,{token:null})).status,401);assert.equal((await http(endpoint,{token:'other'})).status,404);count.backend+=2;}
  let state=await(await http(colPath)).json(),col=state.collections[0];
  const mutate=async(action,payload,expected=200)=>{
   const response=await http(colPath,{method:'POST',body:{action,payload,collectionId:col.id,requestId:randomUUID(),sourceRevision:1,expectedRevision:state.revision}});
   assert.equal(response.status,expected,await response.clone().text());count.backend++;
   if(expected===200){state=await response.json();col=state.collections[0]}
  };
  const secrets=[],values=row=>Object.fromEntries(b.fields.map((k,i)=>[k,row.input[i]]));
  await mutate('create',{values:{...values(b.rows[0]),[b.fields[5]]:b.rows[0].total-.01}},422);
  await mutate('create',{values:{...values(b.rows[0]),[a.total]:0}},400);
  assert.equal(col.records.length,0);count.backend++;
  for(const row of b.rows){const raw=values(row);secrets.push(raw[b.fields[0]]);await mutate('create',{values:raw});assert.equal(col.records.at(-1).values[a.total],row.total);count.backend++;}
  assert.equal((await(await http(pending)).json()).rows.length,1);count.backend++;
  for(const rec of [...col.records])await mutate('review',{id:rec.id,status:'approved'});
  const sorted=[...b.rows].sort((a,b)=>b.total-a.total).map(x=>({[b.fields[0]]:x.input[0],[a.total]:x.total}));
  const first=await http(api+1);assert.equal(first.status,200);assert.equal(first.headers.get('cache-control'),'no-store');const result=await first.json();assert.deepEqual(result.rows,sorted.slice(0,2));assert.equal(result.publicAccess,false);assert.deepEqual((await(await http(api+2)).json()).rows,sorted.slice(2));assert.deepEqual((await(await http(pending)).json()).rows,[]);count.backend+=6;
  const d=await(await http(dash)).json();assert.deepEqual(d.widgets[3].api,result);assert.equal(d.widgets[1].report.rows[0].value,0);assert.equal(d.publicAccess,false);count.backend+=3;
  const reopened=await createPersistentRuntime(cfg);try{assert.deepEqual((await reopened.getCollections('owner',id)).collections,state.collections);assert.deepEqual((await reopened.getVersion('owner',id,1)).files,files);count.backend+=2}finally{await reopened.flushTraffic()}
  const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},check=await rt.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check.issues));
  const release=await rt.mutatePublication('owner',id,{...opts,action:'publish',approved:true});
  async function view(){assert.equal(await page.locator('html').getAttribute('lang'),l);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2));const body=await page.locator('body').textContent();for(const secret of secrets){assert(!body.includes(secret));count.backend++}assert.equal(await page.locator('form[data-order]').count(),0);count.views++}
  for(const width of [390,768,1280]){
   await page.setViewportSize({width,height:900});
   assert.equal((await page.goto(root+'index.html')).status(),200);await view();
   const table=page.locator('[data-xs-component="table"]'),prices=table.locator('tbody tr td:nth-child(3)');assert.deepEqual(await prices.allTextContents(),r.rows.map(x=>x[2]));
   await table.locator('thead button').nth(2).click();const asc=(await prices.allTextContents()).map(parseFloat);assert.deepEqual(asc,[...asc].sort((a,b)=>a-b));await table.locator('thead button').nth(2).click();const desc=(await prices.allTextContents()).map(parseFloat);assert.deepEqual(desc,[...desc].sort((a,b)=>b-a));count.components+=3;
   await Promise.all([page.waitForURL(root+c.path),page.locator('.xs-named-journey .xs-journey-link').click()]);count.navigations++;await view();
   const faq=page.locator('[data-xs-component="faq"] details');await faq.nth(0).locator('summary').click();await faq.nth(1).locator('summary').click();assert.equal(await page.locator('[data-xs-component="faq"] details[open]').count(),1);assert.equal(await faq.nth(1).getAttribute('open'),'');count.components+=2;
   const field=k=>page.locator('[data-xs-program-input='+k+']'),out=k=>page.locator('[data-xs-program-output='+k+']');
   for(const v of c.vectors){await field(c.fields[0]).fill(String(v.input[0]));await field(c.fields[1]).selectOption(String(v.input[1]));await field(c.fields[2]).fill(String(v.input[2]));for(const [i,k] of c.outputs.entries()){assert.equal(Number(await out(k).textContent()),v.expected[i]);count.calculations++}}
   await field(c.fields[0]).fill('999999');for(const k of c.outputs){assert.equal(await out(k).textContent(),await page.locator('.xs-program').getAttribute('data-xs-program-empty'));count.invalidOutputs++}
   await Promise.all([page.waitForURL(root+b.path),page.locator('.xs-named-journey .xs-journey-link').click()]);count.navigations++;await view();
   assert.equal(await page.locator('.xs-named-journey').count(),0);
  }
  assert.deepEqual(errors,[]);await rt.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});for(const p of pages){assert.equal((await fetch(root+p)).status,404);count.localPagesWithdrawn++}
  count.projects++;console.log('PASS',l,JSON.stringify(count));
 }finally{await ctx.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})}
}console.log('XSUS_V202_BROWSER',JSON.stringify(count))}finally{await browser.close()}
