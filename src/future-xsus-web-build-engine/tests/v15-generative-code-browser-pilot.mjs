import assert from 'node:assert/strict';
import {mkdtemp,rm,mkdir,writeFile} from 'node:fs/promises';
import {join,dirname} from 'node:path';import {pathToFileURL} from 'node:url';import {tmpdir} from 'node:os';
import {chromium} from 'playwright-core';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {createAdmission} from '../admission.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {importArchive} from '../archive-import.mjs';
import {programState} from '../program-source.mjs';
import {cases,brief,constantBrief,transport} from './fixtures/v15-generative-code-fixtures.mjs';
const directory=await mkdtemp(join(tmpdir(),'xs-v153-real-'));
const rt=await createPersistentRuntime({directory:join(directory,'db'),verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport)});
const {server}=createPersistentGateway({runtime:rt,admission:createAdmission({maxRssBytes:1024*1024*1024})});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const spec=process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox','--disable-dev-shm-usage']}:{executablePath:await (await import('@sparticuz/chromium')).default.executablePath(),args:(await import('@sparticuz/chromium')).default.args};
const browser=await chromium.launch({...spec,headless:true});
const counts={projects:0,publicViews:0,offlineViews:0,choices:0,layouts:0,calculations:0,invalid:0,navigations:0,withdrawn:0};
try{
 for(const [language,variant] of Object.keys(cases).flatMap(l=>[[l,'formula'],[l,'constant']])){
  const {c,text}=variant==='formula'?{c:cases[language],text:brief(language)}:constantBrief(language);
  const input={name:'QA V15.3 '+language+' '+variant,language,prompt:text};
  const id=(await rt.generate('owner',input)).job.id,files=importArchive((await rt.download('owner',id)).archive).files;
  // Exact source bytes and private project memory survive saving/reopening.
  await rt.saveVersion('owner',id,files,0);assert((await rt.getVersion('owner',id,1)).memory.analysis.namedArchitecture.sourceMatches);
  const rec=programState(files,c.path).records[0];assert.equal(rec.graph.layout,c.layout);
  const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},check=await rt.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check.issues));
  const root=origin+'/sites/'+id+'/',release=await rt.mutatePublication('owner',id,{...opts,action:'publish',approved:true});
  const exportDir=join(directory,language+'-'+variant);for(const [path,source] of Object.entries(files)){const target=join(exportDir,path);await mkdir(dirname(target),{recursive:true});await writeFile(target,source)}
  const ctx=await browser.newContext({reducedMotion:'reduce'}),page=await ctx.newPage(),errors=[];
  page.on('pageerror',e=>errors.push(String(e.message)));await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(root)?r.continue():r.abort());
  const field=k=>page.locator('[data-xs-program-input='+k+']'),out=k=>page.locator('[data-xs-program-output='+k+']');
  const view=async(width,kind)=>{assert.equal(await page.locator('html').getAttribute('lang'),language);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2));counts[kind+'Views']++};
  for(const width of [390,768,1280]){
   await page.setViewportSize({width,height:900});
   assert.equal((await page.goto(root+'index.html')).status(),200);await view(width,'public');
   await Promise.all([page.waitForURL(root+c.path),page.locator('.xs-named-journey-1').getByRole('link',{name:c.price,exact:true}).click()]);counts.navigations++;await view(width,'public');
   for(const kind of ['public','offline']){
    if(kind==='offline'){await page.goto(pathToFileURL(join(exportDir,c.path)).href);await view(width,kind)}
    const actual=await field(c.fields[1]).locator('option').evaluateAll(o=>o.slice(1).map(x=>({label:x.textContent,value:Number(x.value)})));assert.deepEqual(actual,rec.graph.inputs[1].domain.options);counts.choices++;
    const style=await page.locator('.xs-program-inputs').evaluate(e=>({cols:getComputedStyle(e).gridTemplateColumns.split(' ').length,gap:getComputedStyle(e).gap,rootFont:parseFloat(getComputedStyle(document.documentElement).fontSize)}));
    if(c.layout==='columns')assert.equal(style.cols,width<640?1:2);
    else if(c.layout==='stack')assert.equal(style.cols,1);
    else assert.equal(parseFloat(style.gap),style.rootFont*.5);
    counts.layouts++;
    for(const v of c.vectors){
     await field(c.fields[0]).fill(String(v.input[0]));await field(c.fields[1]).selectOption(String(v.input[1]));await field(c.fields[2]).fill(String(v.input[2]));
     for(const [i,k] of c.outputs.entries()){assert.equal(Number(await out(k).textContent()),v.expected[i]);counts.calculations++}
    }
    await field(c.fields[1]).selectOption('');for(const k of c.outputs)assert.equal(await out(k).textContent(),await page.locator('.xs-program').getAttribute('data-xs-program-empty'));counts.invalid++;
    await field(c.fields[1]).selectOption(String(c.vectors[0].input[1]));await field(c.fields[0]).fill('999999');for(const k of c.outputs)assert.equal(await out(k).textContent(),await page.locator('.xs-program').getAttribute('data-xs-program-empty'));counts.invalid++;
   }
   await page.goto(root+c.path);const contact=page.locator('.xs-named-journey-1').getByRole('link',{name:c.contact,exact:true}),target=new URL(await contact.getAttribute('href'),root+c.path).href;await Promise.all([page.waitForURL(target),contact.click()]);assert.equal(await page.locator('.xs-named-journey').count(),0);await view(width,'public');counts.navigations++;
  }
  assert.deepEqual(errors,[]);await ctx.close();await rt.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});
  for(const path of Object.keys(files).filter(p=>p.endsWith('.html'))){assert.equal((await fetch(root+path)).status,404);counts.withdrawn++}
  counts.projects++;console.log('PASS',language,variant,JSON.stringify(counts));
 }
 assert.equal(counts.projects,6);console.log('XSUS_V153_BROWSER '+JSON.stringify(counts));
}finally{await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})}
