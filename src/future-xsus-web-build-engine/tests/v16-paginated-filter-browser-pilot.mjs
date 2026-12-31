import assert from 'node:assert/strict';
import {mkdtemp,rm,mkdir,writeFile} from 'node:fs/promises';
import {join,dirname} from 'node:path';import {pathToFileURL} from 'node:url';import {tmpdir} from 'node:os';
import {chromium} from 'playwright-core';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {createAdmission} from '../admission.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {importArchive} from '../archive-import.mjs';
import {filterSourceState,filterScriptV2} from '../filter-synthesis.mjs';
import {examples,brief,transport} from './fixtures/v16-paginated-filter-fixtures.mjs';
const directory=await mkdtemp(join(tmpdir(),'xs-v166-real-'));
const rt=await createPersistentRuntime({directory:join(directory,'db'),verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport)});
const {server}=createPersistentGateway({runtime:rt,admission:createAdmission({maxRssBytes:1024*1024*1024})});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const spec=process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}:{executablePath:await (await import('@sparticuz/chromium')).default.executablePath(),args:(await import('@sparticuz/chromium')).default.args};
const browser=await chromium.launch({...spec,headless:true});
const counts={projects:0,publicViews:0,offlineViews:0,privateBehavior:0,states:0,withdrawn:0};
try{
 for(const language of Object.keys(examples)){
  const id=(await rt.generate('owner',{name:'QA V16.6 '+language,language,prompt:brief(language)})).job.id,files=importArchive((await rt.download('owner',id)).archive).files;
  const path=Object.keys(files).find(p=>p.endsWith('.html')&&files[p].includes('data-xs-filter="1"'));assert(path);assert.equal(filterSourceState(files,path).blocks[0].pageSize,2);assert.equal(files['xs-filter.js'],filterScriptV2);
  await rt.saveVersion('owner',id,files,0);
  const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},check=await rt.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check.issues));
  const root=origin+'/sites/'+id+'/',release=await rt.mutatePublication('owner',id,{...opts,action:'publish',approved:true});
  const exportDir=join(directory,language);for(const [file,source] of Object.entries(files)){const target=join(exportDir,file);await mkdir(dirname(target),{recursive:true});await writeFile(target,source)}
  const ctx=await browser.newContext({reducedMotion:'reduce'}),page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e.message)));await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(root)?r.continue():r.abort());
  const view=async(kind)=>{assert.equal(await page.locator('html').getAttribute('lang'),language);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2));counts[kind+'Views']++};
  for(const width of [390,768,1280]){
   await page.setViewportSize({width,height:900});
   assert.equal((await page.goto(root+'index.html')).status(),200);await view('public');
   assert.equal((await page.goto(root+path)).status(),200);await view('public');
   for(const kind of ['public','offline']){
    if(kind==='offline'){await page.goto(pathToFileURL(join(exportDir,path)).href);await view('offline')}
    const box=page.locator('[data-xs-filter="1"]'),q=box.locator('[data-xs-filter-query]'),category=box.locator('[data-xs-filter-category]'),cards=box.locator('[data-xs-filter-key]'),status=box.locator('[data-xs-filter-page-status]'),count=box.locator('[data-xs-filter-count]'),prev=box.locator('[data-xs-filter-page-action="previous"]'),next=box.locator('[data-xs-filter-page-action="next"]'),reset=box.locator('[data-xs-filter-page-action="reset"]');
    const state=async(indices,total,pages,current)=>{assert.deepEqual(await cards.evaluateAll(els=>els.flatMap((e,i)=>e.hidden||getComputedStyle(e).display==='none'?[]:[i])),indices);assert.equal(await count.textContent(),total+' / 6');assert.equal(await status.textContent(),current+' / '+pages);assert.equal(await prev.isDisabled(),current<=1);assert.equal(await next.isDisabled(),current>=pages);counts.states++};
    await state([0,1],6,3,1);await next.click();await state([2,3],6,3,2);await next.click();await state([4,5],6,3,3);await next.evaluate(b=>b.click());await state([4,5],6,3,3);await prev.click();await state([2,3],6,3,2);
    await category.selectOption('c1');await state([0,2],4,2,1);await next.click();await state([4,5],4,2,2);
    await q.fill(examples[language][5][0].split('|')[0]);await state([0],1,1,1);await q.fill('__missing__');await state([],0,0,0);await reset.click();await state([0,1],6,3,1);assert(await q.evaluate(e=>e===document.activeElement));
   }
   const privatePage=(await rt.previewPublication('owner',id,{...opts,expectedRelease:release.release,paths:[path]})).pages[0];assert.equal(privatePage.behavior.caseCount,14);await page.goto('about:blank');
   const behavior=await page.evaluate(html=>new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('private behavior timeout')),8000);addEventListener('message',e=>{if(e.data?.type==='xsus-behavior-v2'){clearTimeout(timeout);resolve(e.data)}},{once:false});const f=document.createElement('iframe');f.sandbox='allow-scripts';f.srcdoc=html;document.body.appendChild(f)}),privatePage.html);
   assert.equal(behavior.passed,14,JSON.stringify(behavior));assert.equal(behavior.failed,0);counts.privateBehavior+=behavior.passed;
  }
  assert.deepEqual(errors,[]);await ctx.close();await rt.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});
  for(const path of Object.keys(files).filter(p=>p.endsWith('.html'))){assert.equal((await fetch(root+path)).status,404);counts.withdrawn++}
  counts.projects++;console.log('PASS',language,JSON.stringify(counts));
 }
 console.log('XSUS_V166_BROWSER '+JSON.stringify(counts));
}finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})}
