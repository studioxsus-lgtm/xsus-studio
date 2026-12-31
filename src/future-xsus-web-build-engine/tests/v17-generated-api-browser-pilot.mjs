// Real Chromium, actual owner UI from main, real HTTP gateway and durable
// collection store. Local harness provides only a test identity/workspace.
import assert from 'node:assert/strict';import {mkdtemp,rm,readFile} from 'node:fs/promises';import {join,resolve} from 'node:path';import {tmpdir} from 'node:os';import {createServer} from 'node:http';import {chromium} from 'playwright-core';import pack from '@sparticuz/chromium';
import {generateFromPrompt} from '../intelligence.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {createAdmission} from '../admission.mjs';import {importArchive} from '../archive-import.mjs';import {cases,apiBrief,data,expectedRow,transport} from './fixtures/v17-generated-api-fixtures.mjs';
if(!process.env.XSUS_MAIN_DIR)throw TypeError('Set XSUS_MAIN_DIR');
const sourceRoot=resolve(process.env.XSUS_MAIN_DIR,'assets/js/xsus-web/workspace'),directory=await mkdtemp(join(tmpdir(),'xs-v174-browser-'));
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
mountCollections({document,container:document.querySelector('main'),app:{workspace:{snapshot:()=>({id,revision:1,dirty:false,busy:false,source:{files:{'index.html':'data-xs-collection='}}}),subscribe:()=>()=>{}},collections:{get:()=>request(base),mutate:(_,body)=>request(base,body),api:(_,key,n)=>request('/projects/'+id+'/generated-apis/'+key+'/pages/'+n),test:(_,body)=>request('/projects/'+id+'/collection-tests',body)}}});
</script>`)
  }
  if(/^\/ui\/[a-z0-9-]+\.mjs$/u.test(path)){res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8'});return res.end(await readFile(join(sourceRoot,path.slice(4))))}
  if(/^\/projects\/[a-f0-9-]{36}\/(?:collections(?:\/[a-f0-9]{24}\/reports\/[a-z][a-z0-9_]{0,23})?|collection-tests|generated-apis\/[a-z][a-z0-9_]{0,23}\/pages\/[0-9]+)$/u.test(path)){
   const chunks=[];for await(const chunk of req)chunks.push(chunk);
   const body=chunks.length?Buffer.concat(chunks):undefined,r=await fetch(engine+path,{method:req.method,headers:{Authorization:req.headers.authorization??'',...(body?{'Content-Type':'application/json'}:{})},body});res.writeHead(r.status,{'Content-Type':'application/json'});return res.end(await r.text())
  }
  res.writeHead(404);res.end()
 }catch{res.writeHead(500);res.end()}
});await new Promise(r=>harness.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+harness.address().port,browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});
const counts={projects:0,ownerViews:0,validWrites:0,approvals:0,apiCalls:0,publicViews:0,withdrawn:0};
const labels={en:{add:'Add record',approve:'Approve request',run:'Run API',next:'Next page'},sq:{add:'Shto regjistër',approve:'Mirato kërkesën',run:'Ekzekuto API-n',next:'Faqja tjetër'},fr:{add:'Ajouter un dossier',approve:'Approuver la demande',run:'Exécuter l’API',next:'Page suivante'}};
try{
 for(const [l,c] of Object.entries(cases)){
  const id=(await rt.generate('owner',{name:'QA private API '+l,language:l,prompt:apiBrief(l)})).job.id,files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
  const collection=(await rt.getCollections('owner',id)).collections[0],cid=collection.id,ctx=await browser.newContext(),page=await ctx.newPage(),error=[];page.on('pageerror',e=>error.push(String(e.message)));
  const w=labels[l],region=()=>page.locator('[data-collection-id="'+cid+'"]'),card=k=>page.locator('[data-api-key="'+k+'"]'),open=async width=>{await page.setViewportSize({width,height:900});await page.goto(origin+'/qa?id='+id+'&lang='+l);await page.locator('.studio-collections > summary').click();await card(c.apiKey).waitFor();counts.ownerViews++};
  const form=()=>region().locator('form'),fill=async values=>{for(const [k,v] of Object.entries(values)){const input=form().locator('[name="'+k+'"]');if(k===c.fields[1])await input.selectOption(String(v));else await input.fill(String(v))}};
  const run=async(k,n,button)=>{const [r]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/generated-apis/'+k+'/pages/'+n)),card(k).getByRole('button',{name:button,exact:true}).click()]);assert.equal(r.status(),200);counts.apiCalls++;return await r.json()};
  await open(390);
  for(const [i,row] of c.rows.entries()){
   await fill(data(c,i));const [r]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/collections')&&r.request().method()==='POST'),form().getByRole('button',{name:w.add,exact:true}).click()]);assert.equal(r.status(),200);await region().getByText(row.input[0],{exact:false}).last().waitFor();counts.validWrites++;
  }
  assert.equal((await run(c.pendingKey,1,w.run)).total,3);await card(c.pendingKey).locator('[data-api-row]').waitFor();
  for(let i=0;i<3;i++){const row=region().locator('.studio-ops-rows article').filter({hasText:c.rows[i].input[0]});const [r]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/collections')&&r.request().method()==='POST'),row.getByRole('button',{name:w.approve,exact:true}).click()]);assert.equal(r.status(),200);counts.approvals++;await row.getByRole('button',{name:w.approve,exact:true}).waitFor({state:'detached'})}
  for(const width of [390,768,1280]){
   await open(width);const first=await run(c.apiKey,1,w.run);assert.deepEqual(first.rows,[expectedRow(c,0),expectedRow(c,1)]);await card(c.apiKey).locator('[data-api-row]').last().waitFor();
   const second=await run(c.apiKey,2,w.next);assert.deepEqual(second.rows,[expectedRow(c,2)]);await card(c.apiKey).getByText(c.rows[2].input[0],{exact:false}).waitFor();
   const empty=await run(c.pendingKey,1,w.run);assert.equal(empty.total,0);
  }
  const opts={expectedRelease:null,sourceRevision:1,operationsRevision:0,includeCatalog:false,includeOrders:false,indexable:false},check=await rt.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check.issues));const release=await rt.mutatePublication('owner',id,{...opts,action:'publish',approved:true});
  for(const width of [390,768,1280]){await page.setViewportSize({width,height:900});for(const path of ['index.html',c.path]){assert.equal((await page.goto(engine+'/sites/'+id+'/'+path)).status(),200);assert(!(await page.content()).includes(cid));assert(!(await page.content()).includes(c.rows[0].input[0]));assert(!(await page.content()).includes(c.apiKey));counts.publicViews++}}
  await rt.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});for(const path of ['index.html',c.path]){assert.equal((await fetch(engine+'/sites/'+id+'/'+path)).status,404);counts.withdrawn++}
  assert.deepEqual(error,[]);await ctx.close();counts.projects++;console.log('PASS',l,JSON.stringify(counts))
 }
 console.log('XSUS_V174_BROWSER '+JSON.stringify(counts));
}finally{await browser.close();for(const s of [harness,server])await new Promise(r=>{s.close(r);s.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})}
