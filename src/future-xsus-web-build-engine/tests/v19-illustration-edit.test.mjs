import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {importArchive} from '../archive-import.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {prepareCreativeRedesign,isCreativeRedesignRequest} from '../creative-redesign.mjs';
import {stockImagePlan,stockImageFigure} from '../image-intelligence.mjs';
import {compareFunctionalImpact} from '../functional-impact.mjs';
import {illustrationCases} from './fixtures/v19-illustration-edit-fixtures.mjs';
const seed={colorSeed:'fixed',typographySeed:'fixed',imageSeed:'fixed',componentSeed:'fixed',animationSeed:'fixed',depthSeed:'fixed',brandSeed:'fixed'};
const generate=async c=>{const r=await generateFromPrompt({...c,...seed},c.transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));return r.result.project.files};
const figure=s=>s.match(/<figure\b[^>]*\bxs-v193-scoped\b[^>]*>[\s\S]*?<\/figure>/)?.[0];
const strip=s=>s.replace(/<body\b[^>]*>/i,t=>t.replace(/\sclass="[^"]*"/i,'')).replace(figure(s)??'','');
const exact=(a,b)=>{for(const p of Object.keys(a)){if(p==='design.css')assert(b[p].startsWith(a[p]));else if(p==='menu.html')assert.equal(strip(a[p]),strip(b[p]));else assert.equal(a[p],b[p])}};
for(const c of illustrationCases)test('replace pinned illustration and then edit three axes: '+c.language,async()=>{
 const original=await generate(c),before=structuredClone(original);
 const old=figure(original['menu.html']),variant=old.includes('width="384"')?'compact':'original';
 const expected=stockImageFigure(stockImagePlan('fine-dining',c.language,variant),{scoped:true});
 assert(isCreativeRedesignRequest(c.edit));
 const r=prepareCreativeRedesign(original,c.edit,c.language);assert.equal(figure(r.files['menu.html']),expected);assert.notEqual(old,expected);assert.deepEqual(original,before);exact(original,r.files);assert.equal(compareFunctionalImpact(original,r.files).changedCount,0);
 const next=prepareCreativeRedesign(r.files,c.followup,c.language,{focus:r.focus});assert.equal(figure(next.files['menu.html']),stockImageFigure(stockImagePlan('quick-service',c.language,variant),{scoped:true}));assert(next.files['menu.html'].includes('xs-v195-media-framed'));assert(next.files['menu.html'].includes('xs-motion-none'));exact(r.files,next.files);assert.equal(compareFunctionalImpact(r.files,next.files).changedCount,0);
});
test('refuse incompatible, untrusted, missing, duplicate or unscoped instructions',async()=>{
 const original=await generate(illustrationCases[0]);
 for(const cmd of ['Image on page "Menu": sculpture','Image on page "Menu": https://example.com/image.jpg','Image on page "Menu": none','Image on page "Missing": pizza','Image on this page: sandwich','Image on page "Menu": sandwich\nImage on page "Menu": pizza','Image on page "Menu": sandwich\nMotion on page "Home": none','Image on page "Menu": sandwich\nDelete reservations','Image on page "Menu": sandwich\nMedia layout on page "Menu": cinematic']){
 assert.throws(()=>prepareCreativeRedesign(original,cmd,'en'),/Clarification required/,cmd)}
 for(const mutated of [original['menu.html'].replace('xs-ai-stock','xs-owner-photo'),original['menu.html'].replace(/width="\d+" height="\d+"/,'width="13" height="13"'),original['menu.html'].replace(figure(original['menu.html']),figure(original['menu.html']).repeat(2))])assert.throws(()=>prepareCreativeRedesign({...original,'menu.html':mutated},'Image on page "Menu": sandwich','en'),/Clarification required/);
});
test('ambient to detail requires explicit compatible composition; changing order is equivalent',async()=>{
 const original=await generate(illustrationCases[0]);
 assert.throws(()=>prepareCreativeRedesign(original,'Image on page "Home": plated dish','en'),/Clarification required/);
 const a=prepareCreativeRedesign(original,'Image on page "Home": plated dish\nMedia layout on page "Home": framed','en');
 const b=prepareCreativeRedesign(original,'Media layout on page "Home": framed\nImage on page "Home": plated dish','en');
 assert.deepEqual(a.files,b.files);assert(a.files['index.html'].includes('xs-v193-detail'));assert(a.files['index.html'].includes('xs-v195-media-framed'));assert.equal(a.files['menu.html'],original['menu.html']);assert.equal(compareFunctionalImpact(original,a.files).changedCount,0);
});
test('source language wins over request language; existing image is a no-op',async()=>{
 const original=await generate(illustrationCases[1]),r=prepareCreativeRedesign(original,'Change image on page "Menuja" to plated dish','en');
 const variant=figure(original['menu.html']).includes('width="384"')?'compact':'original';
 assert.equal(figure(r.files['menu.html']),stockImageFigure(stockImagePlan('fine-dining','sq',variant),{scoped:true}));
 assert.throws(()=>prepareCreativeRedesign(r.files,'Change image on page "Menuja" to plated dish','en'),/No changes/);
});

test('persist only exact verified illustration proposal, not forged asset or unrelated edits',async t=>{
 const c=illustrationCases[0],dir=await mkdtemp(join(tmpdir(),'xs-v198-')),regen=createCoreRegeneration({transport:{interpret:async()=>{throw Error('Unexpected interpretation')},plan:async()=>{throw Error('Unexpected planning')}},name:c.name,language:c.language});
 let forge=0;
 const runtime=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt({...input,...seed},c.transport),regenerate:async input=>{
  const r=await regen({...input,revision:input.expectedRevision});
  if(forge===1)r.files['index.html']=r.files['index.html'].replace('</main>','<p>Unauthorized</p></main>');
  if(forge===2){const f=figure(r.files['menu.html']),variant=f.includes('width="384"')?'compact':'original';r.files['menu.html']=r.files['menu.html'].replace(f,stockImageFigure(stockImagePlan('quick-service','en',variant),{scoped:true}))}
  return r;
 }});
 t.after(async()=>{await runtime.flushTraffic();await rm(dir,{recursive:true,force:true})});
 const id=(await runtime.generate('owner',{name:c.name,language:c.language,prompt:c.prompt})).job.id,original=importArchive((await runtime.download('owner',id)).archive).files;
 await runtime.saveVersion('owner',id,original,0);
 const req={name:c.name,language:c.language,files:original,expectedRevision:1,prompt:c.edit,executionAllowed:false,verifyProposal:true};
 for(forge of [1,2])await assert.rejects(runtime.proposeVersion('owner',id,req),/Invalid creative redesign proposal/);
 forge=0;
 const r=await runtime.proposeVersion('owner',id,req);assert(r.qualityVerification.required&&r.qualityVerification.staticPassed);
 await assert.rejects(runtime.proposeVersion('other',id,req),/Not found/);
 await assert.rejects(runtime.saveVersion('owner',id,r.files,1,r.proposalId),/Proposal verification required/);
 const quality=await runtime.previewProposalQuality('owner',id,{proposalId:r.proposalId,sourceRevision:1,files:r.files,paths:r.qualityVerification.pages});assert(quality.qualityReceipt);
 await runtime.saveVersion('owner',id,r.files,1,r.proposalId,quality.qualityReceipt);
 assert.deepEqual((await runtime.getVersion('owner',id,1)).files,original);assert.deepEqual((await runtime.getVersion('owner',id,2)).files,r.files);
 await assert.rejects(runtime.proposeVersion('owner',id,req),/Revision conflict/);assert.equal((await runtime.getPublication('owner',id)).published,false);
});
