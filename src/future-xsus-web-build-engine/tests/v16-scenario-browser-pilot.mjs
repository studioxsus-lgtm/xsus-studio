import assert from 'node:assert/strict';import {mkdtemp,rm,readFile} from 'node:fs/promises';import {join,resolve} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';import {createServer} from 'node:http';
import {chromium} from 'playwright-core';import pack from '@sparticuz/chromium';
import {generateFromPrompt} from '../intelligence.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {importArchive} from '../archive-import.mjs';
import {story,briefs,transport} from './fixtures/v16-story-fixtures.mjs';
const main=process.env.XSUS_MAIN_DIR;if(!main)throw Error('Set XSUS_MAIN_DIR');
const directory=await mkdtemp(join(tmpdir(),'xs-v161-browser-')),runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt(input,transport)});
const {server}=createPersistentGateway({runtime});await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const harness=createServer(async(req,res)=>{
 try{const u=new URL(req.url,'http://127.0.0.1');
  if(u.pathname==='/qa'){res.writeHead(200,{'Content-Type':'text/html; charset=utf-8'});return res.end(`<!doctype html><meta charset="utf-8"><main></main><script type="module">import {checkedProjectMemory} from '/ui/project-memory.mjs';import {scenarioCoveragePanel} from '/ui/scenario-coverage-view.mjs';import {studioText} from '/ui/studio-language.mjs';const q=new URLSearchParams(location.search),id=q.get('id');document.documentElement.lang=q.get('lang');const r=await fetch('/version/'+id);if(!r.ok)throw Error('version failed');const d=await r.json();const m=checkedProjectMemory(d.memory,{id,revision:1,files:d.files});document.querySelector('main').append(scenarioCoveragePanel(document,m.analysis.scenarioCoverage,k=>studioText(document,k)));</script>`)}
  if(/^\/ui\/[a-z0-9-]+\.mjs$/u.test(u.pathname)){res.writeHead(200,{'Content-Type':'text/javascript; charset=utf-8'});return res.end(await readFile(resolve(main,'assets/js/xsus-web/workspace',u.pathname.slice(4))))}
  if(/^\/version\/[a-f0-9-]{36}$/u.test(u.pathname)){const r=await fetch(origin+'/projects/'+u.pathname.slice(9)+'/versions/1',{headers:{Authorization:'Bearer owner'}});res.writeHead(r.status,{'Content-Type':'application/json'});return res.end(await r.text())}
  res.writeHead(404);res.end()
 }catch{res.writeHead(500);res.end()}
});await new Promise(r=>harness.listen(0,'127.0.0.1',r));const ui='http://127.0.0.1:'+harness.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||await pack.executablePath(),args:['--no-sandbox','--disable-dev-shm-usage'],headless:true});
const counts={projects:0,stories:0,views:0,ownerPanels:0,browserChecks:0,backendChecks:0,withdrawn:0};
try{
 for(const l of Object.keys(story))for(const s of briefs(l)){
  const id=(await runtime.generate('owner',{name:'V16 QA '+l+' '+s.kind,prompt:s.prompt,language:l})).job.id,files=importArchive((await runtime.download('owner',id)).archive).files;
  await runtime.saveVersion('owner',id,files,0);const v=await runtime.getVersion('owner',id,1);assert.equal(v.memory.analysis.scenarioCoverage.covered,s.count);counts.stories+=s.count;
  let revision=0;const mutate=(action,payload,expectedRevision)=>runtime.mutateOperations('owner',id,{action,payload,expectedRevision,sourceRevision:1,requestId:randomUUID()});
  if(s.kind==='business'){const state=await mutate('booking.configure',{capacity:4,timeZone:'UTC',schedule:{days:[0,1,2,3,4,5,6],startHour:10,endHour:22}},0);revision=state.revision;}
  const options={sourceRevision:1,operationsRevision:revision,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},check=await runtime.checkPublication('owner',id,options);assert(check.ready,JSON.stringify(check.issues));const release=await runtime.mutatePublication('owner',id,{...options,action:'publish',approved:true}),root=origin+'/sites/'+id+'/';
  const ctx=await browser.newContext({reducedMotion:'reduce'}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(e.message));await ctx.route(/^https?:\/\//,r=>[origin+'/',ui+'/'].some(x=>r.request().url().startsWith(x))?r.continue():r.abort());
  await page.goto(ui+'/qa?id='+id+'&lang='+l);const panel=page.locator('.studio-scenario-coverage');await panel.waitFor();assert((await panel.locator('summary').textContent()).includes(s.count+'/'+s.count));assert.equal(await panel.locator('li').count(),s.count);counts.ownerPanels++;
  const paths=Object.keys(files).filter(p=>p.endsWith('.html'));
  for(const width of [390,768,1280]){
   await page.setViewportSize({width,height:900});
   for(const path of paths){
    assert.equal((await page.goto(root+path)).status(),200);assert.equal(await page.locator('html').getAttribute('lang'),l);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2));counts.views++;
    if(s.kind==='business'){
     if(v.memory.analysis.scenarioCoverage.stories.some(x=>x.action==='quote'&&x.route===path)){assert.equal(await page.locator('form[data-xs-workflow-form=contact]').count(),1);counts.browserChecks++}
     if(v.memory.analysis.scenarioCoverage.stories.some(x=>x.action==='booking'&&x.route===path)){assert.equal(await page.locator('form[data-xs-workflow-form=booking]').count(),1);counts.browserChecks++}
     assert.equal(await page.locator('form[data-order]').count(),0);counts.browserChecks++;
    }
    if(s.kind==='component'&&path===s.c.path){const box=page.locator('.xs-config-panel'),fields=box.locator('input');for(let i=0;i<Math.max(1,s.c.min);i++)await fields.nth(i).click();const expected=(s.c.baseMinor+s.c.prices.slice(0,Math.max(1,s.c.min)).reduce((a,b)=>a+b,0))/100;assert.equal(await box.locator('output').textContent(),expected.toFixed(2)+' EUR');counts.browserChecks++}
    if(s.kind==='component'&&path==='index.html'){const faq=page.locator('[data-xs-component="faq"] details').first();await faq.locator('summary').click();assert.equal(await faq.getAttribute('open'),'');counts.browserChecks++}
    if(s.kind==='program'&&path===s.c.path){const field=k=>page.locator('[data-xs-program-input='+k+']'),out=k=>page.locator('[data-xs-program-output='+k+']');for(const v of s.c.vectors){await field(s.c.fields[0]).fill(String(v.input[0]));await field(s.c.fields[1]).selectOption(String(v.input[1]));await field(s.c.fields[2]).fill(String(v.input[2]));for(const [i,k] of s.c.outputs.entries()){assert.equal(Number(await out(k).textContent()),v.expected[i]);counts.browserChecks++}}}
    if(s.kind==='backend'&&path===s.c.path){assert(!(await page.content()).includes(s.c.report));counts.browserChecks++}
   }
  }
  if(s.kind==='business'){
   const visitor={name:'QA Visitor',email:'qa@example.invalid'},submit=(kind,data)=>fetch(root+kind,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({release:release.release,requestId:randomUUID(),...data})});
   assert.equal((await submit('contact',{...visitor,message:'Synthetic estimate'})).status,200);const date=new Date(Date.now()+3*86400000).toISOString().slice(0,10),slot=date+'T19:00';
   assert.equal((await submit('booking',{...visitor,slot,quantity:'4'})).status,200);let state=await runtime.getOperations('owner',id);assert.equal(state.contacts[0].message,'Synthetic estimate');assert.equal(state.reservations[0].status,'pending');state=await mutate('booking.status',{id:state.reservations[0].id,status:'confirmed'},state.revision);assert.equal(state.reservations[0].status,'confirmed');assert.equal((await submit('booking',{...visitor,slot,quantity:'1'})).status,409);assert.equal(state.orders.length,0);await assert.rejects(runtime.getOperations('other',id),/Not found/);counts.backendChecks+=8;
  }
  if(s.kind==='backend'){
   const col=(await runtime.getCollections('owner',id)).collections[0],p='/projects/'+id+'/collections',req=(path,token,body)=>fetch(origin+path,{method:body?'POST':'GET',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},body:body?JSON.stringify(body):undefined});
   const d=Object.fromEntries(s.c.fields.map((k,j)=>[k,s.c.rows[0].input[j]]));let st=await runtime.getCollections('owner',id);const create=(values)=>req(p,'owner',{action:'create',payload:{values},collectionId:col.id,requestId:randomUUID(),sourceRevision:1,expectedRevision:st.revision});
   assert.equal((await create({...d,[s.c.fields.at(-1)]:s.c.rows[0].total-1})).status,422);const valid=await create(d);assert.equal(valid.status,200);st=await valid.json();assert.equal(st.collections[0].records[0].values[col.schema.fields.at(-1).key],s.c.rows[0].total);const review=await req(p,'owner',{action:'review',payload:{id:st.collections[0].records[0].id,status:'approved'},collectionId:col.id,requestId:randomUUID(),sourceRevision:1,expectedRevision:st.revision});assert.equal(review.status,200);
   const report=p+'/'+col.id+'/reports/'+s.c.reportId,rr=await req(report,'owner');assert.equal(rr.status,200);assert.equal((await rr.json()).rows[0].value,s.c.rows[0].total);assert.equal((await req(report,null)).status,401);assert.equal((await req(report,'other')).status,404);counts.backendChecks+=8;
  }
  assert.deepEqual(errors,[]);await ctx.close();await runtime.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});for(const path of paths){assert.equal((await fetch(root+path)).status,404);counts.withdrawn++}
  counts.projects++;console.log('PASS',l,s.kind,JSON.stringify(counts))
 }
 assert.equal(counts.projects,12);console.log('XSUS_V161_BROWSER '+JSON.stringify(counts))
}finally{await browser.close();for(const srv of [harness,server])await new Promise(r=>{srv.close(r);srv.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})}
