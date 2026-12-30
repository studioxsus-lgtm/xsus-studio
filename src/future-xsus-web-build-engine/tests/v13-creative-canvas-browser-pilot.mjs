// Isolated real Chromium verification: actual generated source, local HTTP,
// publication interpreter, responsive geometry and interactive program.
// Future/Hyper transport is a controlled fixture. No external test publication.
import assert from 'node:assert/strict';import {mkdtemp,rm,mkdir} from 'node:fs/promises';import {join,resolve} from 'node:path';import {tmpdir} from 'node:os';
import {chromium} from 'playwright-core';import pack from '@sparticuz/chromium';
import {generateFromPrompt} from '../intelligence.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';import {createAdmission} from '../admission.mjs';import {importArchive} from '../archive-import.mjs';
import {fixture,cases,transport} from './fixtures/v13-creative-canvas-fixtures.mjs';
const dir=await mkdtemp(join(tmpdir(),'xs-v134-pilot-')),out=resolve(process.argv[2]??'/tmp/xsus-v134-images');await mkdir(out,{recursive:true});
let groups;
const runtime=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:async input=>{const r=await generateFromPrompt(input,transport);groups=r.visualIntelligence?.adaptiveCanvas?.groups;return r}});
const {server}=createPersistentGateway({runtime,admission:createAdmission({maxRssBytes:1024*1024*1024})});
await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true}),ctx=await browser.newContext({reducedMotion:'reduce'});await ctx.route(/^https?:\/\//,r=>r.request().url().startsWith(origin+'/sites/')?r.continue():r.abort());
const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e.message)));
let views=0,calculations=0,withdrawn=0;const actual={};
try{
 for(const language of Object.keys(cases))for(const lead of [0,1]){
  const prompt=fixture(language,{lead}),id=(await runtime.generate('owner',{name:'QA Creative Canvas '+language+' '+lead,language,prompt})).job.id,files=importArchive((await runtime.download('owner',id)).archive).files,paths=Object.keys(files).filter(p=>p.endsWith('.html')).sort();
  assert.equal(paths.length,2);assert.equal(groups.length,1);const expected=groups[0].spans;
  await runtime.saveVersion('owner',id,files,0);
  const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},proof=await runtime.checkPublication('owner',id,opts);assert(proof.ready,JSON.stringify(proof));
  const base=origin+'/sites/'+id+'/';for(const p of paths)assert.equal((await fetch(base+p)).status,404);
  const release=await runtime.mutatePublication('owner',id,{...opts,action:'publish',approved:true});
  for(const path of paths)for(const width of [390,768,1280]){
   await page.setViewportSize({width,height:900});assert.equal((await page.goto(base+path))?.status(),200);
   assert.equal(await page.locator('html').getAttribute('lang'),language);assert.match(await page.locator('meta[name=robots]').getAttribute('content'),/\bnoindex\b/);
   assert(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth+2),'overflow '+language+' '+path+' '+width);
   if(path==='index.html'){
    const geometry=await page.evaluate(()=>{
     const grid=document.querySelector('.xs-v134-grid'),cards=[...grid.children],rect=el=>{const r=el.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}},r=rect(grid),boxes=cards.map(rect);
     return {tracks:getComputedStyle(grid).gridTemplateColumns.split(/\s+/).length,grid:r,boxes,headings:cards.map(c=>c.querySelector('h3').innerText),spans:cards.map(c=>Number(c.className.match(/xs-v134-span-(\d+)/)?.[1])),overflow:cards.some(c=>c.scrollWidth>c.clientWidth+2),overlap:boxes.some((a,i)=>boxes.slice(i+1).some(b=>a.x<b.right-.5&&a.right>b.x+.5&&a.y<b.bottom-.5&&a.bottom>b.y+.5)),lockedTracks:getComputedStyle(document.querySelector('.xs-flex-stack .xs-flex-cards')).gridTemplateColumns.split(/\s+/).length,display:getComputedStyle(grid).display};
    });
    assert.equal(geometry.display,'grid');assert.deepEqual(geometry.spans,expected);assert.deepEqual(geometry.headings,cases[language].titles);assert(!geometry.overflow&&!geometry.overlap,JSON.stringify(geometry));assert.equal(geometry.lockedTracks,1);
    assert.deepEqual(geometry.tracks,width===390?1:width===768?2:12,JSON.stringify(geometry));
    assert(geometry.boxes.every(b=>b.w>0&&b.h>0&&b.x>=geometry.grid.x-1&&b.right<=geometry.grid.right+1),JSON.stringify(geometry));
    if(width===1280){
     const large=geometry.boxes[lead],short=geometry.boxes[1-lead];assert(large.w>short.w*1.6,JSON.stringify(geometry));
     actual[language+'-'+lead]=geometry.boxes.map(b=>Math.round(b.w/geometry.grid.w*100));
     await page.locator('.xs-v134-grid').screenshot({path:join(out,language+'-'+lead+'.png'),animations:'disabled'});
    }
    const fields=page.locator('[data-xs-program-input]'),result=page.locator('[data-xs-program-output]').last(),empty=await page.locator('[data-xs-program]').getAttribute('data-xs-program-empty');
    await fields.nth(1).fill('7');await fields.nth(0).fill('2');assert.equal(await result.textContent(),'19');calculations++;
    await fields.nth(0).fill('3');assert.equal(await result.textContent(),'26');calculations++;
    await fields.nth(0).fill('101');assert.equal(await result.textContent(),empty);calculations++;
   }
   views++;
  }
  await runtime.mutatePublication('owner',id,{action:'unpublish',approved:true,expectedRelease:release.release});
  for(const p of paths){assert.equal((await fetch(base+p)).status,404);withdrawn++}
  assert.deepEqual((await runtime.getVersion('owner',id,1)).files,files);console.log('PASS',language,lead,views,calculations,actual[language+'-'+lead]);
 }
 for(const language of Object.keys(cases))assert.notDeepEqual(actual[language+'-0'],actual[language+'-1']);
 assert.equal(views,36);assert.equal(calculations,54);assert.equal(withdrawn,12);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({views,calculations,withdrawn,actual,errors:errors.length}));
}finally{await ctx.close();await browser.close();await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})}
