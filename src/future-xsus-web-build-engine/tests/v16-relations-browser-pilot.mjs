// Real Chromium, actual owner UI from main, real HTTP gateway and durable
// collection store. Local harness provides only a test identity/workspace.
import assert from 'node:assert/strict';import {mkdtemp,rm,readFile} from 'node:fs/promises';import {join,resolve} from 'node:path';import {tmpdir} from 'node:os';import {createServer} from 'node:http';import {chromium} from 'playwright-core';import pack from '@sparticuz/chromium';
import {generateFromPrompt} from '../intelligence.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {createAdmission} from '../admission.mjs';import {importArchive} from '../archive-import.mjs';import {cases,brief,transport} from './fixtures/v16-relations-fixtures.mjs';
if(!process.env.XSUS_MAIN_DIR)throw TypeError('Set XSUS_MAIN_DIR');
const sourceRoot=resolve(process.env.XSUS_MAIN_DIR,'assets/js/xsus-web/workspace'),directory=await mkdtemp(join(tmpdir(),'xs-v165-browser-'));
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
const counts={projects:0,ownerViews:0,writes:0,approvals:0,duplicateDenials:0,reportCalls:0,reportGroups:0,removedLinks:0,protectedParents:0,privateViews:0};
const labels={en:{add:'Add record',approve:'Approve request',run:'Run server report',verified:'Server report verified',delete:'Delete record'},sq:{add:'Shto regjistër',approve:'Mirato kërkesën',run:'Ekzekuto raportin',verified:'Raporti u verifikua në server',delete:'Fshi regjistrin'},fr:{add:'Ajouter un dossier',approve:'Approuver la demande',run:'Exécuter le rapport',verified:'Rapport vérifié sur le serveur',delete:'Supprimer le dossier'}};
try{
 for(const [l,c] of Object.entries(cases)){
  const id=(await rt.generate('owner',{name:'QA relations '+l,language:l,prompt:brief(l)})).job.id,files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
  const state=()=>rt.getCollections('owner',id),initial=await state(),[a,b,x]=[...c.parents,c.child].map(title=>initial.collections.find(z=>z.schema.title===title)),context=await browser.newContext(),page=await context.newPage(),error=[];page.on('pageerror',e=>error.push(String(e.message)));page.on('dialog',d=>d.accept());
  const w=labels[l],region=z=>page.locator('[data-collection-id="'+z.id+'"]'),form=z=>region(z).locator('form'),report=i=>region(x).locator('[data-report-id="'+c.reportIds[i]+'"]'),open=async width=>{await page.setViewportSize({width,height:900});await page.goto(origin+'/qa?id='+id+'&lang='+l);await page.locator('.studio-collections > summary').click();await region(x).locator('.studio-backend-reports').waitFor();counts.ownerViews++};
  const action=async (button,expected=200)=>{const [res]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/collections')&&r.request().method()==='POST'),button.click()]);assert.equal(res.status(),expected,await res.text());return res};
  const createParent=async(z,label)=>{await form(z).locator('input').fill(label);await action(form(z).getByRole('button',{name:w.add,exact:true}));counts.writes++;const row=region(z).locator('.studio-ops-rows article').filter({hasText:label});await action(row.getByRole('button',{name:w.approve,exact:true}));counts.approvals++;await row.getByRole('button',{name:w.approve,exact:true}).waitFor({state:'detached'})};
  const selectLink=async(p,q,h)=>{await form(x).locator('[name="'+c.keys[0]+'"]').selectOption({label:p});await form(x).locator('[name="'+c.keys[1]+'"]').selectOption({label:q});await form(x).locator('[name="'+c.keys[2]+'"]').fill(String(h))};
  const createLink=async(p,q,h)=>{await selectLink(p,q,h);await action(form(x).getByRole('button',{name:w.add,exact:true}));counts.writes++;const row=region(x).locator('.studio-ops-rows article').filter({hasText:p}).filter({hasText:q});await action(row.getByRole('button',{name:w.approve,exact:true}));counts.approvals++;await row.getByRole('button',{name:w.approve,exact:true}).waitFor({state:'detached'})};
  await open(390);
  for(const name of ['Workshop A','Workshop B','Workshop C'])await createParent(a,name);
  for(const name of ['Tool X','Tool Y','Tool Z'])await createParent(b,name);
  await createLink('Workshop A','Tool X',10);await createLink('Workshop A','Tool Y',3);await createLink('Workshop B','Tool X',5);
  await selectLink('Workshop A','Tool X',6);await action(form(x).getByRole('button',{name:w.add,exact:true}),409);counts.duplicateDenials++;
  const checkGroups=async (i,expected)=>{const texts=await report(i).locator('[data-report-group]').allTextContents();for(const [j,label,value] of expected.map((v,j)=>[j,...v]))assert(texts[j].startsWith(label+': '+value+' ·'),JSON.stringify(texts));counts.reportGroups+=texts.length};
  for(const width of [390,768,1280]){
   await open(width);await checkGroups(0,[['Workshop A',11],['Workshop B',5],['Workshop C',0]]);await checkGroups(1,[['Tool X',2],['Tool Y',1],['Tool Z',0]]);
   for(let i=0;i<2;i++){const [res]=await Promise.all([page.waitForResponse(r=>r.url().endsWith('/reports/'+c.reportIds[i])),report(i).getByRole('button',{name:w.run,exact:true}).click()]);assert.equal(res.status(),200);await page.getByText(w.verified,{exact:true}).waitFor();counts.reportCalls++}
  }
  const parent=region(b).locator('.studio-ops-rows article').filter({hasText:'Tool X'});assert(await parent.getByRole('button',{name:w.delete,exact:true}).isDisabled());counts.protectedParents++;
  const link=region(x).locator('.studio-ops-rows article').filter({hasText:'Workshop A'}).filter({hasText:'Tool X'});await action(link.getByRole('button',{name:w.delete,exact:true}));await link.waitFor({state:'detached'});counts.removedLinks++;await checkGroups(0,[['Workshop A',3],['Workshop B',5],['Workshop C',0]]);await checkGroups(1,[['Tool X',1],['Tool Y',1],['Tool Z',0]]);
  await open(390);await checkGroups(0,[['Workshop A',3],['Workshop B',5],['Workshop C',0]]);
  const persisted=await state();assert.equal(persisted.collections.find(z=>z.id===x.id).records.length,2);
  assert.deepEqual(error,[]);await context.close();counts.projects++;console.log('PASS',l,JSON.stringify(counts))
 }
 console.log('XSUS_V165_BROWSER '+JSON.stringify(counts));
}finally{await browser.close();for(const s of [harness,server])await new Promise(r=>{s.close(r);s.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})}
