import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';import {join,resolve} from 'node:path';import {tmpdir} from 'node:os';
import {chromium} from 'playwright-core';import pack from '@sparticuz/chromium';
import {generateFromPrompt} from '../intelligence.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {createAdmission} from '../admission.mjs';
import {importArchive} from '../archive-import.mjs';
import {verifyDynamicArchitecture} from '../dynamic-architecture.mjs';
import {productionCases,adverseCases} from './fixtures/v13-production-verification-fixtures.mjs';
import {evaluateV13Verification} from '../v13-production-verification-gate.mjs';
import {transport} from './fixtures/v13-generative-code-fixtures.mjs';
import {payload,cases as rules} from './fixtures/v13-business-logic-fixtures.mjs';
const output=resolve(process.argv[2]??'/tmp/xsus-v1310-report.json'),only=process.argv[3],rows=[],adverse=[];
assert.equal(productionCases.length,100);assert.equal(new Set(productionCases.map(c=>c.prompt)).size,100);
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true}),ctx=await browser.newContext({reducedMotion:'reduce'}),page=await ctx.newPage();
let origin='',errors=[];page.on('pageerror',e=>errors.push(String(e.message)));
await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(origin+'/sites/')?r.continue():r.abort());
const pathOf=files=>Object.keys(files).filter(p=>p.endsWith('.html')).sort();
const close=s=>new Promise(r=>{s.close(r);s.closeAllConnections()});
const write=()=>writeFile(output,JSON.stringify({rows,adverse},null,2));
async function execute(c,runtime,getResult){
 const row={id:c.id,sector:c.sector,language:c.language,kind:c.kind,status:'failed',views:0,transitions:0,calculations:0,submissions:0,backend:0,withdrawn:0,stage:'generate'};
 errors=[];
 let release,id;
 try{
 id=(await runtime.generate('owner',c)).job.id;
 const result=getResult(),files=importArchive((await runtime.download('owner',id)).archive).files,paths=pathOf(files);
 assert.equal(result.status,'draft');assert(!result.publicationAuthorized);assert(!result.businessIntelligence?.paymentsEnabled);
 assert.equal(paths.length,c.pageCount);row.pages=paths;await runtime.saveVersion('owner',id,files,0);
 const version=await runtime.getVersion('owner',id,1);assert.deepEqual(version.files,files);
 assert(version.memory.origin.excluded.includes('payments'));
 const plan=result.result?.plan?.design?.siteArchitecture;
 if(c.kind==='journey'){assert(verifyDynamicArchitecture(files,plan));assert.deepEqual(plan.pages['index.html'][0].links.map(l=>l.label),c.routeLabels.slice(0,2));}
 if(c.kind==='creative')assert.equal(result.visualIntelligence?.adaptiveCanvas?.groups?.length,1);
 row.stage='preflight';const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},proof=await runtime.checkPublication('owner',id,opts);
 assert(proof.ready,JSON.stringify(proof.issues));assert(['passed','not_applicable'].includes(proof.backendVerification.status));row.backend=proof.backendVerification.counts?.passed??0;
 const base=origin+'/sites/'+id+'/';for(const p of paths)assert.equal((await fetch(base+p)).status,404);
 release=await runtime.mutatePublication('owner',id,{...opts,action:'publish',approved:true});
 row.stage='browser';
 for(const width of [390,768,1280]){
  await page.setViewportSize({width,height:900});
  for(const path of paths){
   assert.equal((await page.goto(base+path,{waitUntil:'domcontentloaded'}))?.status(),200);
   assert.equal(await page.locator('html').getAttribute('lang'),c.language);
   assert.match(await page.locator('meta[name=robots]').getAttribute('content'),/\bnoindex\b/);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2),'overflow '+path+' '+width);
   row.views++;
   if(c.kind==='journey'){
    const expected=(plan.pages[path]??[]).flatMap(g=>g.links.map(l=>l.path));assert.equal(await page.locator('.xs-journey-link').count(),expected.length);
    for(let i=0;i<expected.length;i++){await page.goto(base+path);await page.locator('.xs-journey-link').nth(i).click();await page.waitForURL(base+expected[i]);row.transitions++;}
   }
   if(c.kind==='tier'&&path===c.path){
    const field=page.locator('[data-xs-program-input=hours]'),total=page.locator('[data-xs-program-output=total]'),empty=await page.locator('[data-xs-program]').getAttribute('data-xs-program-empty');
    const [a,b]=c.thresholds,[x,y,z]=c.rates;
    for(const n of [0,a,a+1,b,b+1,100]){await field.fill(String(n));const expected=c.progressive?Math.min(n,a)*x+Math.max(0,Math.min(n,b)-a)*y+Math.max(0,n-b)*z:n*(n<=a?x:n<=b?y:z);assert.equal(Number(await total.textContent()),expected);row.calculations++}
    for(const n of ['-1','1.5','101']){await field.fill(n);assert.equal(await total.textContent(),empty);row.calculations++}
   }
   if(c.kind==='tier'&&path==='index.html'){await page.locator('[data-xs-program-input=hours]').fill('2');await page.locator('[data-xs-program-input=quantity]').fill('10');assert.equal(Number(await page.locator('[data-xs-program-output=total]').textContent()),62.1);row.calculations++}
   if(c.kind==='creative'&&path==='index.html'){
    const geo=await page.evaluate(()=>{const g=document.querySelector('.xs-v134-grid'),cards=[...g.children],b=cards.map(e=>e.getBoundingClientRect());return {tracks:getComputedStyle(g).gridTemplateColumns.split(/\s+/).length,widths:b.map(a=>a.width),overflow:cards.some(e=>e.scrollWidth>e.clientWidth+2),overlap:b.some((a,i)=>b.slice(i+1).some(x=>a.x<x.right-.5&&a.right>x.x+.5&&a.y<x.bottom-.5&&a.bottom>x.y+.5))}});assert.equal(geo.tracks,width===390?1:width===768?2:12);assert(!geo.overflow&&!geo.overlap);if(width===1280){row.geometry=geo.widths;assert(geo.widths[c.lead]>Math.min(...geo.widths)*1.5)}
    const fields=page.locator('[data-xs-program-input]');await fields.nth(1).fill('7');await fields.nth(0).fill('2');assert.equal(await page.locator('[data-xs-program-output]').last().textContent(),'19');row.calculations++;
   }
  }
  if(c.kind==='rules'){
   const f=page.locator('form[action*="/collect/"]');const spec=rules[c.language];
   for(const [values,expected] of [[payload(spec,0,null),200],[payload(spec,1,null),422],[payload(spec,1,'QA address',5,12,59),422],[payload(spec,1,'QA address'),200],[payload(spec,0,null,11),422]]){
    await page.goto(base+c.path);const before=await runtime.getCollections('owner',id);
    await f.locator('[name="f_'+c.keys[0]+'"]').selectOption(values[c.keys[0]]);
    for(const k of c.keys.slice(1,5))await f.locator('[name="f_'+k+'"]').fill(values[k]===null?'':String(values[k]));
    await f.locator('[name=consent]').check();const response=page.waitForNavigation();await f.locator('button[type=submit]').click();assert.equal((await response).status(),expected);const after=await runtime.getCollections('owner',id);
    if(expected===422)assert.deepEqual(after,before);else{assert.equal(after.collections[0].records.length,before.collections[0].records.length+1);assert.equal(after.collections[0].records.at(-1).values[c.keys[5]],60)}row.submissions++;
   }
  }
 }
 assert.deepEqual(errors,[]);row.stage='withdraw';
 await runtime.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});release=null;
 for(const p of paths){assert.equal((await fetch(base+p)).status,404);row.withdrawn++}
 assert.deepEqual((await runtime.getVersion('owner',id,1)).files,files);row.status='passed';row.stage='complete';
 }catch(e){row.error=String(e.stack??e).slice(0,2500);if(release)await runtime.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release}).catch(()=>{});}
 return row;
}
try{
 for(let start=0;start<productionCases.length;start+=5){
  const cases=productionCases.slice(start,start+5).filter(c=>!only||c.id.includes(only));if(!cases.length)continue;
  const dir=await mkdtemp(join(tmpdir(),'xs-v1310-'));let last;
  const runtime=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:async input=>{last=await generateFromPrompt(input,transport);return last}});
  const {server}=createPersistentGateway({runtime,admission:createAdmission({maxRssBytes:1024*1024*1024})});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
  try{for(const c of cases){const row=await execute(c,runtime,()=>last);rows.push(row);console.log(JSON.stringify(row));await write()}}
  finally{await close(server);await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})}
 }
 if(!only)for(const [language,prompt] of adverseCases){
  const r=await generateFromPrompt({language,prompt,name:'QA adverse'},transport);
  adverse.push({language,prompt,status:r.status,pass:r.status==='clarification_required'&&!r.publicationAuthorized,questions:r.questions});await write();
 }
 const sum=k=>rows.reduce((n,x)=>n+(x[k]??0),0);
 const summary={requests:rows.length,passed:rows.filter(r=>r.status==='passed').length,views:sum('views'),transitions:sum('transitions'),calculations:sum('calculations'),submissions:sum('submissions'),backend:sum('backend'),withdrawn:sum('withdrawn'),adverse:adverse.filter(r=>r.pass).length};
 const gate=evaluateV13Verification(rows,productionCases,adverse,adverseCases);
 await writeFile(output,JSON.stringify({summary,gate,rows,adverse},null,2));console.log(JSON.stringify({summary,gate}));if(rows.some(r=>r.status!=='passed')||adverse.some(r=>!r.pass)||(!only&&!gate.ready))process.exitCode=1;
}finally{await ctx.close();await browser.close()}
