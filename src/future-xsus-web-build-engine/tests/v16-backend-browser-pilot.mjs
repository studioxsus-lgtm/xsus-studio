// Real Chromium, actual owner UI from main, real HTTP gateway and durable
// collection store. Local harness provides only a test identity/workspace.
import assert from 'node:assert/strict';import {mkdtemp,rm,readFile} from 'node:fs/promises';import {join,resolve} from 'node:path';import {tmpdir} from 'node:os';import {createServer} from 'node:http';import {chromium} from 'playwright-core';import pack from '@sparticuz/chromium';
import {generateFromPrompt} from '../intelligence.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {createAdmission} from '../admission.mjs';import {importArchive} from '../archive-import.mjs';import {cases,brief,data,transport} from './fixtures/v16-backend-fixtures.mjs';
if(!process.env.XSUS_MAIN_DIR)throw TypeError('Set XSUS_MAIN_DIR');
const sourceRoot=resolve(process.env.XSUS_MAIN_DIR,'assets/js/xsus-web/workspace'),directory=await mkdtemp(join(tmpdir(),'xs-v164-browser-'));
const rt=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport)});
const {server}=createPersistentGateway({runtime:rt,admission:createAdmission({limit:500,maxActive:8})});await new Promise(r=>server.listen(0,'127.0.0.1',r));const engine='http://127.0.0.1:'+server.address().port;
const harness=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://127.0.0.1').pathname;
  if(path==='/qa'){
   res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(`<!doctype html><meta charset="utf-8"><main></main><script type="module">
import {mountCollections} from '/ui/collections-view.mjs';
const params=new URLSearchParams(location.search),id=params.get('id');document.documentElement.lang=params.get('lang');
const request=async(path,body)=>{const response=await fetch(path,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer owner',...(body===undefined?{}:{'Content-Type':'application/json'})},body:body===undefined?undefined:JSON.stringify(body)});const result=await response.json();if(!response.ok)throw Object.assign(Error('request rejected'),{code:result.error});return result};
const base='/projects/'+id+'/collections';
mountCollections({document,container:document.querySelector('main'),app:{workspace:{snapshot:()=>({id,revision:1,dirty:false,busy:false,source:{files:{'index.html':'data-xs-collection='}}}),subscribe:()=>()=>{}},collections:{get:()=>request(base),mutate:(_,body)=>request(base,body),report:(_,c,r)=>request(base+'/'+c+'/reports/'+r),test:(_,body)=>request('/projects/'+id+'/collection-tests',body)}}});
</script>`)
  }
  if(/^\/ui\/[a-z0-9-]+\.mjs$/u.test(path)){res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8'});return res.end(await readFile(join(sourceRoot,path.slice(4))))}
  if(/^\/projects\/[a-f0-9-]{36}\/(?:collections(?:\/[a-f0-9]{24}\/reports\/[a-z][a-z0-9_]{0,23})?|collection-tests)$/u.test(path)){
   const chunks=[];for await(const chunk of req)chunks.push(chunk);
   const body=chunks.length?Buffer.concat(chunks):undefined,r=await fetch(engine+path,{method:req.method,headers:{Authorization:req.headers.authorization??'',...(body?{'Content-Type':'application/json'}:{})},body});res.writeHead(r.status,{'Content-Type':'application/json'});return res.end(await r.text())
  }
  res.writeHead(404);res.end()
 }catch{res.writeHead(500);res.end()}
});await new Promise(r=>harness.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+harness.address().port,browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});
const counts={projects:0,ownerViews:0,validWrites:0,invalidWrites:0,approvals:0,reportCalls:0,reportRows:0,publicViews:0,withdrawn:0};
const labels={en:{add:'Add record',approve:'Approve request',run:'Run server report',verified:'Server report verified',rejected:'The business rule was not satisfied.'},sq:{add:'Shto regjistër',approve:'Mirato kërkesën',run:'Ekzekuto raportin',verified:'Raporti u verifikua në server',rejected:'Rregulli i biznesit nuk u plotësua.'},fr:{add:'Ajouter un dossier',approve:'Approuver la demande',run:'Exécuter le rapport',verified:'Rapport vérifié sur le serveur',rejected:'La règle métier n’est pas satisfaite.'}};
try{
 for(const [l,c] of Object.entries(cases)){
  const id=(await rt.generate('owner',{name:'QA reports '+l,language:l,prompt:brief(l)})).job.id,files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
  const collection=(await rt.getCollections('owner',id)).collections[0],cid=collection.id,ctx=await browser.newContext(),page=await ctx.newPage(),error=[];page.on('pageerror',e=>error.push(String(e.message)));
  const w=labels[l],region=()=>page.locator('[data-collection-id="'+cid+'"]'),report=r=>region().locator('[data-report-id="'+r+'"]'),open=async width=>{await page.setViewportSize({width,height:900});await page.goto(origin+'/qa?id='+id+'&lang='+l);await page.locator('.studio-collections > summary').click();await region().locator('.studio-backend-reports').waitFor();counts.ownerViews++};
  const form=()=>region().locator('form'),fill=async values=>{for(const [k,v] of Object.entries(values)){const input=form().locator('[name="'+k+'"]');if(k===c.fields[1])await input.selectOption(String(v));else await input.fill(String(v))}};
  const submit=async(status)=>{const [res]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/collections')&&r.request().method()==='POST'),form().getByRole('button',{name:w.add,exact:true}).click()]);assert.equal(res.status(),status);await form().getByRole('button',{name:w.add,exact:true}).waitFor();return res};
  await open(390);
  await fill({...data(c,0),[c.fields.at(-1)]:c.rows[0].total-1});await submit(422);counts.invalidWrites++;
  assert.equal((await rt.getCollections('owner',id)).collections[0].records.length,0);
  for(const [i,row] of c.rows.entries()){
   await fill(data(c,i));const response=await submit(200);const rowState=(await response.json()).collections[0].records[i];assert.equal(rowState.values[c.derived],row.billable);assert.equal(rowState.values[collection.schema.fields.at(-1).key],row.total);counts.validWrites++;
   await region().getByText(c.rows[i].input[0],{exact:false}).last().waitFor();
  }
  let pending=await report(c.pendingId).locator('[data-report-group=""]').textContent();assert(pending.includes(': 3'));counts.reportRows++;
  for(let i=0;i<2;i++){
   const row=region().locator('.studio-ops-rows article').filter({hasText:c.rows[i].input[0]});
   const [r]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/collections')&&r.request().method()==='POST'),row.getByRole('button',{name:w.approve,exact:true}).click()]);assert.equal(r.status(),200);counts.approvals++;await row.getByRole('button',{name:w.approve,exact:true}).waitFor({state:'detached'})
  }
  for(const width of [390,768,1280]){
   await open(width);
   for(const [i,group] of c.groups.entries()){assert((await report(c.reportId).locator('[data-report-group="'+group+'"]').textContent()).includes(': '+c.rows[i].total+' ·'));counts.reportRows++}
   assert((await report(c.averageId).locator('[data-report-group=""]').textContent()).includes(': '+Number(((c.rows[0].total+c.rows[1].total)/2).toPrecision(12))+' ·'));counts.reportRows++;
   assert((await report(c.pendingId).locator('[data-report-group=""]').textContent()).includes(': 1 ·'));counts.reportRows++;
   for(const id of [c.reportId,c.averageId,c.pendingId]){const [r]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/reports/'+id)),report(id).getByRole('button',{name:w.run,exact:true}).click()]);assert.equal(r.status(),200);const json=await r.json();assert.equal(json.report.id,id);await page.getByText(w.verified,{exact:true}).waitFor();counts.reportCalls++}
  }
  const opts={expectedRelease:null,sourceRevision:1,operationsRevision:0,includeCatalog:false,includeOrders:false,indexable:false},check=await rt.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check.issues));const release=await rt.mutatePublication('owner',id,{...opts,action:'publish',approved:true});
  for(const width of [390,768,1280]){await page.setViewportSize({width,height:900});for(const path of ['index.html',c.path]){assert.equal((await page.goto(engine+'/sites/'+id+'/'+path)).status(),200);assert(!(await page.content()).includes(cid));assert(!(await page.content()).includes(c.rows[0].input[0]));assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2));counts.publicViews++}}
  await rt.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});for(const path of ['index.html',c.path]){assert.equal((await fetch(engine+'/sites/'+id+'/'+path)).status,404);counts.withdrawn++}
  assert.deepEqual(error,[]);await ctx.close();counts.projects++;console.log('PASS',l,JSON.stringify(counts))
 }
 console.log('XSUS_V164_BROWSER '+JSON.stringify(counts));
}finally{await browser.close();for(const s of [harness,server])await new Promise(r=>{s.close(r);s.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})}
