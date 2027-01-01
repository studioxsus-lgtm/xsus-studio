// Real generated saved projects, exact authenticated proposals, browser
// preview checks before approval, no public internet publication.
import assert from 'node:assert/strict';
import {mkdtemp,rm,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {chromium} from 'playwright-core';
import pack from '@sparticuz/chromium';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {importArchive} from '../archive-import.mjs';
import {illustrationCases as editCases} from './fixtures/v19-illustration-edit-fixtures.mjs';
import {stockImagePlan,stockImageFigure} from '../image-intelligence.mjs';
import {createHash} from 'node:crypto';
const seed={colorSeed:'fixed',typographySeed:'fixed',imageSeed:'fixed',componentSeed:'fixed',animationSeed:'fixed',depthSeed:'fixed',brandSeed:'fixed'};
const dir=await mkdtemp(join(tmpdir(),'xs-v198-')),out=resolve(process.argv[2]??'/tmp/xsus-v198-preview');await mkdir(out,{recursive:true});
const runtime=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt({...input,...seed},editCases.find(c=>c.name===input.name).transport),regenerate:input=>createCoreRegeneration({transport:{interpret:async()=>{throw Error('Unexpected interpretation')},plan:async()=>{throw Error('Unexpected planning')}},name:input.name??'QA',language:input.language})({...input,revision:input.expectedRevision}),publicOrigin:'https://verified.example.test'});
const browser=await chromium.launch({executablePath:await pack.executablePath(),args:pack.args,headless:true});
const ctx=await browser.newContext();await ctx.route(/^https?:\/\//,r=>r.abort());
const page=await ctx.newPage(),errors=[];page.on('pageerror',e=>errors.push(String(e.message)));
let views=0,proposals=0,reduced=0,backend=0,unchanged=0;
const opts=revision=>({sourceRevision:revision,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false});
async function render(html,width,mode='no-preference'){
 await page.emulateMedia({reducedMotion:mode});await page.setViewportSize({width,height:900});await page.setContent(html,{waitUntil:'load'});await page.evaluate(()=>document.fonts.ready);
 return await page.evaluate(()=>{
  const h=document.querySelector('main>h1'),f=document.querySelector('figure.xs-v193-scoped'),im=f?.querySelector('img'),cap=f?.querySelector('figcaption'),rect=e=>e?.getBoundingClientRect(),body=document.body;
  return {overflow:document.documentElement.scrollWidth-document.documentElement.clientWidth,heading:h?.textContent?.trim(),motion:[...body.classList].find(x=>x.startsWith('xs-motion-')),composition:[...body.classList].find(x=>x.startsWith('xs-v195-media-')),animation:h&&getComputedStyle(h).animationName,src:im?.getAttribute('src'),alt:im?.alt,naturalWidth:im?.naturalWidth,naturalHeight:im?.naturalHeight,caption:cap?.textContent?.trim(),imageWidth:im&&Math.round(rect(im).width),imageHeight:im&&Math.round(rect(im).height),sideBySide:im&&cap&&rect(cap).left>=rect(im).right-1,stacked:im&&cap&&rect(cap).top>=rect(im).bottom-1,fit:im&&getComputedStyle(im).objectFit};
 });
}
const key=(path,width)=>path+':'+width;
const compact=r=>({...r,src:undefined});
try{
 for(const c of editCases){
  const id=(await runtime.generate('owner',{name:c.name,language:c.language,prompt:c.prompt})).job.id,original=importArchive((await runtime.download('owner',id)).archive).files;
  await runtime.saveVersion('owner',id,original,0);
  let current=original,revision=1;
  const before=await runtime.previewPublication('owner',id,{...opts(1),paths:['index.html','menu.html','reservations.html']});
  const baseline=new Map();
  for(const p of before.pages)for(const width of [390,768,1280]){const r=await render(p.html,width);assert(r.overflow<=1);baseline.set(key(p.path,width),r);views++}
  for(const [i,prompt] of [c.edit,c.followup].entries()){
   const req={name:c.name,language:c.language,files:current,expectedRevision:revision,prompt,executionAllowed:false,verifyProposal:true};
   const proposal=await runtime.proposeVersion('owner',id,req);assert(proposal.qualityVerification.required&&proposal.qualityVerification.staticPassed,JSON.stringify(proposal.qualityVerification));assert.equal(proposal.functionalImpact.changedCount,0);
   await assert.rejects(runtime.saveVersion('owner',id,proposal.files,revision,proposal.proposalId),/Proposal verification required/);
   assert.equal((await runtime.listVersions('owner',id)).revision,revision);
   const preview=await runtime.previewProposalQuality('owner',id,{proposalId:proposal.proposalId,sourceRevision:revision,files:proposal.files,paths:proposal.qualityVerification.pages});assert(preview.qualityReceipt&&!preview.publicAccess&&!preview.submissionsEnabled);
   for(const p of preview.pages)for(const width of [390,768,1280]){
    const r=await render(p.html,width),b=baseline.get(key(p.path,width));assert(r.overflow<=1);assert.equal(r.heading,b.heading);assert.equal(r.caption,b.caption);
    if(p.path==='menu.html'){
     const plan=stockImagePlan(i?'quick-service':'fine-dining',c.language,b.naturalWidth===384?'compact':'original');
     assert.equal(r.alt,plan.alt);assert.equal(r.naturalWidth,plan.width);assert.equal(r.naturalHeight,plan.height);
     assert.equal(createHash('sha256').update(Buffer.from(r.src.split(',')[1],'base64')).digest('hex'),plan.sha256);
     assert.notEqual(r.src,b.src);assert.equal(r.motion,i?'xs-motion-none':b.motion);assert.equal(r.composition,i?'xs-v195-media-framed':b.composition);assert.equal(r.fit,'contain');
     if(i||width<800)assert(r.stacked,JSON.stringify(compact(r)));else assert(r.sideBySide,JSON.stringify(compact(r)));
     if(i){const rr=await render(p.html,width,'reduce');assert.equal(rr.animation,'none');reduced++}
     if(width===1280)await page.screenshot({path:join(out,c.name.replaceAll(' ','-')+'-version-'+(revision+1)+'.png'),animations:'disabled'});
    }else{assert.equal(r.src,b.src);assert.deepEqual(compact(r),compact(b),JSON.stringify({name:c.name,path:p.path,width,b:compact(b),r:compact(r)}));unchanged++}
    views++;
   }
   await runtime.saveVersion('owner',id,proposal.files,revision,proposal.proposalId,preview.qualityReceipt);
   revision++;current=proposal.files;proposals++;
   assert.deepEqual((await runtime.getVersion('owner',id,1)).files,original);assert.deepEqual((await runtime.getVersion('owner',id,revision)).files,current);
   const proof=await runtime.checkPublication('owner',id,opts(revision));assert(proof.ready&&proof.backendVerification.status==='passed',JSON.stringify(proof));backend+=proof.backendVerification.counts.passed;
   assert.equal((await runtime.getPublication('owner',id)).published,false);
  }
  console.log('PASS',c.language,views,proposals,backend,unchanged);
 }
 assert.equal(views,81);assert.equal(reduced,9);assert.equal(proposals,6);assert.equal(unchanged,36);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({views,reduced,proposals,backend,unchanged}));
}finally{await ctx.close();await browser.close();await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})}
