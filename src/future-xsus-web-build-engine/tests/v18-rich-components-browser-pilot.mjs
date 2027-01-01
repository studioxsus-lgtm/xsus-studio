import assert from 'node:assert/strict';
import {mkdtemp,rm,mkdir,writeFile} from 'node:fs/promises';
import {join,dirname} from 'node:path';import {pathToFileURL} from 'node:url';import {tmpdir} from 'node:os';
import {chromium} from 'playwright-core';import pack from '@sparticuz/chromium';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {createAdmission} from '../admission.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {importArchive} from '../archive-import.mjs';
const {cases,brief,transport}=await import(process.argv.includes('--v18-blocks')?'./fixtures/v18-rich-block-fixtures.mjs':'./fixtures/v18-rich-components-fixtures.mjs');
const directory=await mkdtemp(join(tmpdir(),'xs-v185-browser-'));
const rt=await createPersistentRuntime({directory:join(directory,'db'),verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport)});
const {server}=createPersistentGateway({runtime:rt,admission:createAdmission({maxRssBytes:1024*1024*1024})});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH??await pack.executablePath(),args:pack.args,headless:true});
const counts={projects:0,publicViews:0,offlineViews:0,privateBehavior:0,sorts:0,faq:0,quotes:0,withdrawn:0};
try{
 for(const [language,c] of Object.entries(cases)){
  const id=(await rt.generate('owner',{name:'QA V18.5 '+language,language,prompt:brief(language)})).job.id,files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
  const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},check=await rt.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check.issues));
  const root=origin+'/sites/'+id+'/',release=await rt.mutatePublication('owner',id,{...opts,action:'publish',approved:true});
  const exportDir=join(directory,language);for(const [path,source] of Object.entries(files)){const target=join(exportDir,path);await mkdir(dirname(target),{recursive:true});await writeFile(target,source)}
  const ctx=await browser.newContext({reducedMotion:'reduce'}),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e.message)));await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(root)?r.continue():r.abort());
  const view=async kind=>{assert.equal(await page.locator('html').getAttribute('lang'),language);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2));counts[kind+'Views']++};
  for(const width of [390,768,1280]){
   await page.setViewportSize({width,height:900});assert.equal((await page.goto(root+'index.html')).status(),200);await view('public');
   assert.equal((await page.goto(root+c.path)).status(),200);await view('public');
   for(const kind of ['public','offline']){
    if(kind==='offline'){await page.goto(pathToFileURL(join(exportDir,c.path)).href);await view('offline')}
    const tb=page.locator('[data-xs-component="table"] table'),buttons=tb.locator('thead button'),firstCells=()=>tb.locator('tbody tr td:first-child').allTextContents();
    assert.deepEqual(await firstCells(),c.rows.map(r=>r[0]));
    // Explicit independent lexical, integer and same-unit price expectations.
    const expected=[[1,0,2,3],[1,2,3,0],[1,2,3,0],language==='en'?[0,2,1,3]:language==='sq'?[0,2,1,3]:[0,2,1,3]];
    const reverse=[[3,2,0,1],[0,3,1,2],[0,3,1,2],[3,1,0,2]];
    for(let i=0;i<4;i++){for(const asc of [true,false]){
     await buttons.nth(i).click();assert.deepEqual(await firstCells(),(asc?expected:reverse)[i].map(j=>c.rows[j][0]));
     assert.equal(await tb.locator('thead th').nth(i).getAttribute('aria-sort'),asc?'ascending':'descending');assert.equal(await tb.locator('thead th[aria-sort="none"]').count(),3);counts.sorts++;
    }}
    const faq=page.locator('[data-xs-component="faq"] details');assert.equal(await faq.count(),3);
    for(let i=0;i<3;i++){await faq.nth(i).locator('summary').focus();await page.keyboard.press('Enter');assert.equal(await faq.nth(i).getAttribute('open'),'');assert.equal(await page.locator('[data-xs-component="faq"] details[open]').count(),1);counts.faq++}
    await faq.nth(2).locator('summary').click();assert.equal(await page.locator('[data-xs-component="faq"] details[open]').count(),0);counts.faq++;
    const box=page.locator('.xs-config-panel'),fields=box.locator('input'),total=box.locator('output'),count=box.locator('[data-xs-config-count]'),incomplete=await box.getAttribute('data-xs-config-incomplete');const chosen=new Set();
    const checkTotal=async()=>{const expected=chosen.size<c.min?incomplete:((c.baseMinor+[...chosen].reduce((a,i)=>a+c.prices[i],0))/100).toFixed(2)+' '+c.currency;assert.equal(await total.textContent(),expected);assert.equal(Number(await count.textContent()),chosen.size);counts.quotes++};
    await checkTotal();for(let i=0;i<c.max;i++){await fields.nth(i).click();chosen.add(i);await checkTotal()}await box.locator('[data-xs-config-reset]').click();chosen.clear();await checkTotal();
   }
   const privatePage=(await rt.previewPublication('owner',id,{...opts,expectedRelease:release.release,paths:[c.path]})).pages[0];await page.goto('about:blank');
   const behavior=await page.evaluate(html=>new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('private behavior timeout')),8000);addEventListener('message',e=>{if(e.data?.type==='xsus-behavior-v3'){clearTimeout(timeout);resolve(e.data)}},{once:false});const f=document.createElement('iframe');f.sandbox='allow-scripts';f.srcdoc=html;document.body.appendChild(f)}),privatePage.html);assert.equal(behavior.passed,20,JSON.stringify(behavior));assert.equal(behavior.failed,0);counts.privateBehavior+=behavior.passed;
  }
  assert.deepEqual(errors,[]);await ctx.close();await rt.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});
  for(const path of Object.keys(files).filter(p=>p.endsWith('.html'))){assert.equal((await fetch(root+path)).status,404);counts.withdrawn++}
  counts.projects++;console.log('PASS',language,JSON.stringify(counts));
 }
 console.log('XSUS_V185_BROWSER '+JSON.stringify(counts));
}finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})}
