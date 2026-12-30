// Named architecture must coexist with real typed handoffs, not just links.
import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {chromium} from 'playwright-core';import pack from '@sparticuz/chromium';
import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createPersistentGateway} from '../persistent-gateway.mjs';import {createAdmission} from '../admission.mjs';
import {generateFromPrompt} from '../intelligence.mjs';import {analyzeDeepPromptOutline} from '../deep-prompt-outline.mjs';import {importArchive} from '../archive-import.mjs';import {programState} from '../program-source.mjs';import {transferBrief,transport} from './fixtures/v15-named-architecture-fixtures.mjs';
const directory=await mkdtemp(join(tmpdir(),'xs-v152-handoff-')),rt=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport)});
const {server}=createPersistentGateway({runtime:rt,admission:createAdmission({maxRssBytes:1024*1024*1024})});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port,browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});
const counts={projects:0,views:0,navigations:0,transfers:0,calculations:0,refusals:0,withdrawn:0};
try{
 for(const language of ['en','sq','fr']){
  const {c,v,text}=transferBrief(language),plan=analyzeDeepPromptOutline(text,language).namedArchitecture,id=(await rt.generate('owner',{name:'QA named handoff '+language,language,prompt:text})).job.id,files=importArchive((await rt.download('owner',id)).archive).files;
  await rt.saveVersion('owner',id,files,0);assert((await rt.getVersion('owner',id,1)).memory.analysis.namedArchitecture.sourceMatches);
  const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},check=await rt.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check.issues));
  const root=origin+'/sites/'+id+'/',release=await rt.mutatePublication('owner',id,{...opts,action:'publish',approved:true}),ctx=await browser.newContext({reducedMotion:'reduce'}),page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e.message)));await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(root)?r.continue():r.abort());
  const src=programState(files,'index.html').records[0].graph,dst=programState(files,c.path).records[0].graph,contact=plan.pages.find(p=>p.title===v.contact).path;
  const field=k=>page.locator('[data-xs-program-input='+k+']'),out=k=>page.locator('[data-xs-program-output='+k+']');
  const view=async()=>{assert.equal(await page.locator('html').getAttribute('lang'),language);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2));counts.views++};
  for(const width of [390,768,1280]){
   await page.setViewportSize({width,height:900});
   for(const vector of c.vectors){
    assert.equal((await page.goto(root+'index.html')).status(),200);await view();
    const named=page.locator('section.xs-named-journey-1');assert.equal(await named.locator('h2').textContent(),v.title);assert.equal(new URL(await named.getByRole('link',{name:v.price,exact:true}).getAttribute('href'),root+'index.html').href,root+c.path);
    for(const [i,k] of c.sourceFields.entries())await field(k).fill(String(vector.source[i]));
    for(const [i,k] of src.outputs.entries()){assert.equal(Number(await out(k.key).textContent()),vector.outputs[i]);counts.calculations++}
    const go=page.locator('.xs-program-transfer-go'),expected=new URL(await go.getAttribute('href'),root+'index.html');await Promise.all([page.waitForURL(expected.href),go.click()]);await view();counts.transfers++;
    for(const [i,k] of c.destFields.slice(0,2).entries()){assert.equal(Number(await field(k).inputValue()),vector.copied[i]);counts.calculations++}await field(c.destFields[2]).fill(String(vector.manual));
    for(const [i,k] of dst.outputs.entries()){assert.equal(Number(await out(k.key).textContent()),vector.final[i]);counts.calculations++}
    await Promise.all([page.waitForURL(root+contact),page.locator('section.xs-named-journey-1').getByRole('link',{name:v.contact,exact:true}).click()]);await view();counts.navigations++;assert.equal(await page.locator('section.xs-named-journey').count(),0);
    const bad=new URLSearchParams(expected.hash.slice(1));bad.set(c.destFields[1],'999999');await page.goto(root+c.path+'#'+bad);for(const k of c.destFields.slice(0,2))assert.equal(await field(k).inputValue(),'');counts.refusals++;
   }
  }
  assert.deepEqual(errors,[]);await ctx.close();await rt.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});for(const p of plan.pages){assert.equal((await fetch(root+p.path)).status,404);counts.withdrawn++}
  counts.projects++;console.log('PASS',language,JSON.stringify(counts));
 }
 assert.equal(counts.projects,3);console.log('XSUS_V152_HANDOFF '+JSON.stringify(counts));
}finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})}
