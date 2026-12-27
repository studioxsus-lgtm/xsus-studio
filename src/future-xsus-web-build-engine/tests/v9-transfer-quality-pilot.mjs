import assert from 'node:assert/strict';import {mkdtemp,rm,readFile} from 'node:fs/promises';import {join,resolve} from 'node:path';import {tmpdir} from 'node:os';import {createServer} from 'node:http';import {chromium} from 'playwright-core';import chromiumBinary from '@sparticuz/chromium';
import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {importArchive} from '../archive-import.mjs';import {programAnalysis} from '../program-source.mjs';import {cases,combinedPrompt,generate} from './fixtures/v9-typed-transfer-fixtures.mjs';import {samples as legacy} from './fixtures/program-transfer-fixtures.mjs';
const main=resolve(process.argv[2]??'../../../../xsus-v9f6-main'),dir=await mkdtemp(join(tmpdir(),'xsus-v97-')),rt=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generate(input.prompt,input.language)}),{server}=createPersistentGateway({runtime:rt});
const host=createServer(async(req,res)=>{try{const u=new URL(req.url,'http://127.0.0.1');if(u.pathname==='/'){res.setHeader('content-type','text/html');res.end('<!doctype html><html lang="en"><head><title>QA</title></head><body></body></html>');return}if(!/^\/assets\/js\/xsus-web\/workspace\/[a-zA-Z0-9_-]+\.mjs$/.test(u.pathname)){res.writeHead(404);res.end();return}res.setHeader('content-type','text/javascript');res.end(await readFile(join(main,u.pathname)))}catch{res.writeHead(404);res.end()}});
await Promise.all([new Promise(r=>server.listen(0,'127.0.0.1',r)),new Promise(r=>host.listen(0,'127.0.0.1',r))]);const origin='http://127.0.0.1:'+server.address().port,ui='http://127.0.0.1:'+host.address().port,browser=await chromium.launch({executablePath:await chromiumBinary.executablePath(),args:chromiumBinary.args,headless:true}),results=[];
try{
 for(const [language,prompt] of [...Object.keys(cases).map(lang=>[lang,combinedPrompt(lang)]),['en',legacy.en],['en',cases.en.prompt.replace('2 pages: Home, Estimate','5 pages: Home, About, Services, Contact, Estimate')]]){
  const id=(await rt.generate('owner',{name:'QA transfer autonomy '+language,language,prompt})).job.id,files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
  const rows=programAnalysis(files).programs,a=rows.find(p=>p.link.direction==='send'),b=rows.find(p=>p.link.direction==='receive'),opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
  const paths=[a.path,...Object.keys(files).filter(p=>p.endsWith('.html')&&p!==a.path&&p!==b.path),b.path];
  const page=await browser.newPage({viewport:{width:1440,height:1000}}),errors=[],requests=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});page.on('request',req=>requests.push(req.url()));
  await page.goto(ui);
  // Authenticated HTTP endpoint, not direct renderer. Data stay in the
  // disposable runtime; the host never receives a customer record.
  const endpoint=origin+'/projects/'+id+'/publication/preview';
  let tamper=false;await page.exposeFunction('fetchQA',async(qid,body)=>{
   assert.equal(qid,id);
   const r=await fetch(endpoint,{method:'POST',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify(body)});
   assert.equal(r.status,200,await r.clone().text());const json=await r.json();if(tamper)for(const p of json.pages)if(p.path===a.path)p.html=p.html.replace('class="xs-program-transfer-go"','class="broken-transfer-go"');return json
  });
  const audit=()=>page.evaluate(async({id,opts,paths})=>{
   const {mountQualityAudit}=await import('/assets/js/xsus-web/workspace/quality-audit-view.mjs');return await new Promise(resolve=>{const view=mountQualityAudit({document,fetchBatch:window.fetchQA,onUpdate:r=>{if(r.status!=='running'){resolve(r);view.dispose()}}});view.start({id,input:opts,pages:paths})})
  },{id,opts,paths});const result=await audit();
  console.log(JSON.stringify({language,errors,rows:result.rows.map(r=>({path:r.path,device:r.device,status:r.status,issues:r.issues,checks:r.transferChecks}))}));
  assert(result.passed,JSON.stringify(result));assert.equal(result.rows.length,paths.length*3);assert(result.rows.filter(r=>r.path===a.path).every(r=>r.transferChecks?.length===1&&r.transferChecks[0].failed===0));assert.equal(errors.length,0,errors.join(';'));
  assert(requests.every(url=>url.startsWith(ui)||url==='about:srcdoc'||url.startsWith('data:')),JSON.stringify(requests.filter(url=>!url.startsWith(ui)&&url!=='about:srcdoc'&&!url.startsWith('data:'))));
  assert.equal((await fetch(origin+'/sites/'+id+'/'+a.path)).status,404);assert.equal((await fetch(origin+'/sites/'+id+'/'+b.path)).status,404);results.push({language,views:paths.length*3,transferCases:result.rows.flatMap(r=>r.transferChecks??[]).reduce((n,r)=>n+r.passed,0)});
  if(results.length===1){tamper=true;const bad=await audit();assert.equal(bad.passed,false);assert(bad.rows.filter(r=>r.path===a.path).every(r=>r.status==='failed'&&r.issues.includes('cross_page_transfer_failed')));console.log(JSON.stringify({negativeControl:true,failed:bad.rows.filter(r=>r.status==='failed').length}));}
  await page.close();
 }
 console.log(JSON.stringify(results))
}finally{await browser.close();await Promise.all([new Promise(r=>{server.close(r);server.closeAllConnections()}),new Promise(r=>{host.close(r);host.closeAllConnections()})]);await rt.flushTraffic();await rm(dir,{recursive:true,force:true})}
