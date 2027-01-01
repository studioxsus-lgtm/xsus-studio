import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {pathToFileURL} from 'node:url';import {createHash,randomUUID} from 'node:crypto';
import {chromium} from 'playwright-core';import pack from '@sparticuz/chromium';
import {generateFromPrompt} from '../intelligence.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {createCoreRegeneration} from '../core-regeneration.mjs';import {importArchive} from '../archive-import.mjs';import {collectionSourceState} from '../collection-source.mjs';import {stockImagePlan} from '../image-intelligence.mjs';import {cases} from './fixtures/v20-visual-batch-fixtures.mjs';
if(!process.env.XSUS_MAIN_CHECKOUT)throw Error('Provide XSUS_MAIN_CHECKOUT with the current main checkout');
const main=join(process.env.XSUS_MAIN_CHECKOUT,'assets/js/xsus-web/workspace'),{createRegeneration}=await import(pathToFileURL(join(main,'regeneration.mjs'))),{createSourceEditor}=await import(pathToFileURL(join(main,'source-editor.mjs')));
const seed={colorSeed:'fixed',typographySeed:'fixed',imageSeed:'fixed',componentSeed:'fixed',animationSeed:'fixed',depthSeed:'fixed',brandSeed:'fixed'};
const directory=await mkdtemp(join(tmpdir(),'xs-v203-browser-')),runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt({...input,...seed},cases.find(c=>c.name===input.name).transport),regenerate:input=>createCoreRegeneration({transport:{interpret:async()=>{throw Error('Unexpected interpretation')},plan:async()=>{throw Error('Unexpected planning')}},name:input.name??'QA',language:input.language})({...input,revision:input.expectedRevision}),publicOrigin:'https://verified.example.test'});
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true}),ctx=await browser.newContext(),page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e.message)));await ctx.route(/^https?:\/\//,r=>r.abort());
const count={projects:0,baselineViews:0,proposalViews:0,changedViews:0,preservedViews:0,reducedMotion:0,clientChecks:0,recordsPreserved:0,backendChecks:0};
const paths=['index.html','menu.html','reservations.html'];
const opts=revision=>({sourceRevision:revision,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false});
async function render(html,width,mode='no-preference'){
 await page.emulateMedia({reducedMotion:mode});await page.setViewportSize({width,height:900});await page.setContent(html,{waitUntil:'load'});await page.evaluate(()=>document.fonts.ready);
 return await page.evaluate(()=>{
  const h=document.querySelector('main>h1'),f=document.querySelector('figure.xs-v193-scoped'),im=f?.querySelector('img'),cap=f?.querySelector('figcaption'),rect=e=>e?.getBoundingClientRect(),body=document.body;
  return {overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,heading:h?.textContent?.trim(),motion:[...body.classList].find(x=>x.startsWith('xs-motion-')),composition:[...body.classList].find(x=>x.startsWith('xs-v195-media-')),animation:h&&getComputedStyle(h).animationName,src:im?.getAttribute('src'),alt:im?.alt,naturalWidth:im?.naturalWidth,naturalHeight:im?.naturalHeight,caption:cap?.textContent?.trim(),fit:im&&getComputedStyle(im).objectFit,stacked:im&&cap&&rect(cap).top>=rect(im).bottom-1,collection:document.querySelectorAll('.xs-data-collection').length,forms:[...document.querySelectorAll('form')].map(e=>[...e.elements].map(x=>[x.name,x.type,x.disabled])),bodyText:document.querySelector('main')?.textContent?.replace(/\s+/gu,' ').trim()};
 });
}
const key=(path,width)=>path+':'+width;
try{
 for(const c of cases){
  const id=(await runtime.generate('owner',{name:c.name,language:c.language,prompt:c.prompt})).job.id,original=importArchive((await runtime.download('owner',id)).archive).files;
  await runtime.saveVersion('owner',id,original,0);
  const state=await runtime.getCollections('owner',id),col=state.collections[0],schema=collectionSourceState(original).records[0].schema;
  const values=Object.fromEntries(schema.fields.map(f=>[f.key,f.type==='text'?'QA PRIVATE RECORD':3]));
  await runtime.mutateCollections('owner',id,{action:'create',collectionId:col.id,sourceRevision:1,expectedRevision:state.revision,requestId:randomUUID(),payload:{values}});
  const persisted=await runtime.getCollections('owner',id);
  const before=await runtime.previewPublication('owner',id,{...opts(1),paths}),baseline=new Map();
  for(const p of before.pages)for(const width of [390,768,1280]){const r=await render(p.html,width);assert(r.overflow<=1);baseline.set(key(p.path,width),r);count.baselineViews++}
  const editor=createSourceEditor(original),r=createRegeneration({editor,propose:input=>runtime.proposeVersion('owner',id,{...input,language:c.language,expectedRevision:1,verifyProposal:true})});
  const pending=await r.prepare(c.batch);assert.deepEqual(pending.operations.map(o=>o.path),['index.html','menu.html']);assert.equal(pending.focus,undefined);assert.deepEqual(editor.snapshot().files,original);assert(pending.qualityVerification.required&&pending.qualityVerification.staticPassed);count.clientChecks++;
  await assert.rejects(runtime.saveVersion('owner',id,pending.files,1,pending.proposalId),/Proposal verification required/);
  const preview=await runtime.previewProposalQuality('owner',id,{proposalId:pending.proposalId,sourceRevision:1,files:pending.files,paths:pending.qualityVerification.pages});assert(preview.qualityReceipt&&!preview.publicAccess&&!preview.submissionsEnabled);
  for(const p of preview.pages)for(const width of [390,768,1280]){
   const v=await render(p.html,width),b=baseline.get(key(p.path,width));assert(v.overflow<=1);assert.equal(v.heading,b.heading);assert.equal(v.caption,b.caption);assert.equal(v.collection,b.collection);assert.deepEqual(v.forms,b.forms);assert(!v.bodyText.includes('QA PRIVATE RECORD'));
   if(p.path==='reservations.html'){assert.deepEqual(v,b);count.preservedViews++}
   else{
    const plan=stockImagePlan(p.path==='index.html'?'fine-dining':'quick-service',c.language,b.naturalWidth===384?'compact':'original');
    assert.equal(v.alt,plan.alt);assert.equal(v.naturalWidth,plan.width);assert.equal(v.naturalHeight,plan.height);assert.equal(createHash('sha256').update(Buffer.from(v.src.split(',')[1],'base64')).digest('hex'),plan.sha256);
    assert.notEqual(v.src,b.src);assert.equal(v.motion,p.path==='index.html'?'xs-motion-none':'xs-motion-cinematic');assert.equal(v.composition,'xs-v195-media-framed');assert.equal(v.fit,'contain');assert(v.stacked);
    if(p.path==='index.html')assert.equal(v.animation,'none');
    const reduced=await render(p.html,width,'reduce');assert.equal(reduced.animation,'none');count.reducedMotion++;count.changedViews++;
   }
   count.proposalViews++;
  }
  await runtime.saveVersion('owner',id,pending.files,1,pending.proposalId,preview.qualityReceipt);assert.deepEqual((await runtime.getVersion('owner',id,1)).files,original);assert.deepEqual((await runtime.getVersion('owner',id,2)).files,pending.files);assert.deepEqual((await runtime.getCollections('owner',id)).collections,persisted.collections);count.recordsPreserved++;
  const proof=await runtime.checkPublication('owner',id,opts(2));assert(proof.ready&&proof.backendVerification.status==='passed',JSON.stringify(proof));count.backendChecks+=proof.backendVerification.counts.passed;
  assert.equal((await runtime.getPublication('owner',id)).published,false);count.projects++;console.log('PASS',c.language,JSON.stringify(count));
 }
 assert.deepEqual(errors,[]);console.log('XSUS_V203_BROWSER',JSON.stringify(count));
}finally{await ctx.close();await browser.close();await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})}
