// Real generated source, Chromium and isolated local publication. The two
// upstream cores are controlled fixtures; production is verified separately.
import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
import {chromium} from 'playwright-core';import pack from '@sparticuz/chromium';
import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {createAdmission} from '../admission.mjs';
import {generateFromPrompt} from '../intelligence.mjs';import {analyzeDeepPromptOutline} from '../deep-prompt-outline.mjs';import {importArchive} from '../archive-import.mjs';
import {verifyNamedArchitecture,namedArchitectureRenderPlan} from '../named-architecture.mjs';
import {cases,brief,transport} from './fixtures/v15-named-architecture-fixtures.mjs';import {cases as collections,payload} from './fixtures/v14-natural-collection-fixtures.mjs';
const directory=await mkdtemp(join(tmpdir(),'xs-v152-')),rt=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport)});
const {server}=createPersistentGateway({runtime:rt,admission:createAdmission({maxRssBytes:1024*1024*1024})});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});
const counts={projects:0,views:0,navigations:0,groupAssertions:0,calculations:0,backend:0,withdrawn:0};
try{
 for(const [language,c] of Object.entries(cases))for(const variant of ['branch','linear']){
  const text=brief(language,variant),outline=analyzeDeepPromptOutline(text,language),plan=outline.namedArchitecture,expected=namedArchitectureRenderPlan(plan).pages;
  const id=(await rt.generate('owner',{name:'QA V15.2 '+language+' '+variant,language,prompt:text})).job.id,files=importArchive((await rt.download('owner',id)).archive).files;
  assert(verifyNamedArchitecture(files,plan));await rt.saveVersion('owner',id,files,0);
  assert((await rt.getVersion('owner',id,1)).memory.analysis.namedArchitecture.sourceMatches);
  const title=new Map(plan.pages.map(p=>[p.path,p.title])),pathFor=t=>plan.pages.find(p=>p.title===t).path,price=pathFor(c.price);
  let cs=await rt.getCollections('owner',id);const col=cs.collections[0],fixture=collections[language],url=origin+'/projects/'+id+'/collections';
  const send=async values=>fetch(url,{method:'POST',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify({action:'create',collectionId:col.id,payload:{values:payload(fixture,values)},sourceRevision:1,expectedRevision:cs.revision,requestId:randomUUID()})});
  const valid=fixture.valid[0],response=await send(valid.values);assert.equal(response.status,200);cs=await rt.getCollections('owner',id);
  assert.deepEqual(fixture.outputs.map(k=>cs.collections[0].records[0].values[k]),valid.computed);counts.backend+=2;
  for(const invalid of fixture.invalid){assert.equal((await send(invalid)).status,422);assert.deepEqual(await rt.getCollections('owner',id),cs);counts.backend+=2}
  const state=await rt.mutateOperations('owner',id,{action:'booking.configure',payload:{capacity:4,timeZone:'UTC',schedule:{days:[0,1,2,3,4,5,6],startHour:10,endHour:22}},expectedRevision:0,sourceRevision:1,requestId:randomUUID()});
  const opts={sourceRevision:1,operationsRevision:state.revision,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},check=await rt.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check.issues));
  const root=origin+'/sites/'+id+'/';for(const p of plan.pages)assert.equal((await fetch(root+p.path)).status,404);
  const release=await rt.mutatePublication('owner',id,{...opts,action:'publish',approved:true}),ctx=await browser.newContext({reducedMotion:'reduce'}),page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e.message)));await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(root)?r.continue():r.abort());
  const verify=async path=>{
   assert.equal(await page.locator('html').getAttribute('lang'),language);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2));counts.views++;
   const groups=expected[path]??[],actual=page.locator('section.xs-named-journey');assert.equal(await actual.count(),groups.length);counts.groupAssertions++;
   for(const [i,g] of groups.entries()){
    const section=actual.nth(i);assert.equal(await section.locator('h2').textContent(),g.heading);
    assert.deepEqual(await section.locator('a.xs-journey-link').allTextContents(),g.links.map(l=>l.label));
    for(const [j,l] of g.links.entries())assert.equal(new URL(await section.locator('a.xs-journey-link').nth(j).getAttribute('href'),root+path).href,root+l.path);
    counts.groupAssertions++;
   }
  };
  const nav=async path=>{assert.equal((await page.goto(root+path))?.status(),200);await verify(path)};
  for(const width of [390,768,1280]){
   await page.setViewportSize({width,height:900});
   for(const p of plan.pages)await nav(p.path);
   for(const flow of plan.flows)for(const chain of flow.chains){
    await nav(chain[0]);
    for(const target of chain.slice(1)){
     const section=page.locator('section.xs-named-'+flow.id),link=section.getByRole('link',{name:title.get(target),exact:true});
     assert.equal(await link.count(),1);await Promise.all([page.waitForURL(root+target),link.click()]);await verify(target);counts.navigations++;
    }
    assert.equal(await page.locator('section.xs-named-'+flow.id).count(),0);
   }
   await nav(price);for(const [i,k] of c.fields.entries())await page.locator('[data-xs-program-input='+k+']').fill(String(c.values[i]));
   for(const [i,k] of c.outputs.entries()){assert.equal(Number(await page.locator('[data-xs-program-output='+k+']').textContent()),c.expected[i]);counts.calculations++}
   assert.equal(await page.locator('form[action*="/collect/"]').count(),0);
  }
  assert.deepEqual(errors,[]);await ctx.close();
  await rt.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});for(const p of plan.pages){assert.equal((await fetch(root+p.path)).status,404);counts.withdrawn++}
  counts.projects++;console.log('PASS',language,variant,JSON.stringify(counts))
 }
 assert.equal(counts.projects,6);console.log('XSUS_V152_BROWSER '+JSON.stringify(counts));
}finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})}
