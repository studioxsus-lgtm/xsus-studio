import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {generateFromPrompt} from '../intelligence.mjs';
import {prepareCreativeRedesign,isCreativeRedesignRequest} from '../creative-redesign.mjs';
import {parseScopedVisualEdit} from '../scoped-visual-edit.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {mediaCompositionCss} from '../media-composition.mjs';
import {scopedAnimationCss} from '../scoped-animation.mjs';
import {compareFunctionalImpact} from '../functional-impact.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {createInteractiveBehaviorPlan} from '../filter-behavior.mjs';
import {editCases} from './fixtures/v19-scoped-visual-edit-fixtures.mjs';
import {motionCases} from './fixtures/v19-scoped-animation-fixtures.mjs';
import {fixtures} from './fixtures/v19-scoped-media-fixtures.mjs';
const seed={colorSeed:'fixed',typographySeed:'fixed',imageSeed:'fixed',componentSeed:'fixed',animationSeed:'fixed',depthSeed:'fixed',brandSeed:'fixed'};
const generate=async(c,prompt=c.prompt)=>{const r=await generateFromPrompt({...c,...seed,prompt},c.transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));return r.result.project.files};
const body=s=>/<body\b[^>]*>/.exec(s)[0],strip=s=>s.replace(/<body\b[^>]*>/i,t=>t.replace(/\sclass="[^"]*"/i,''));
const exact=(before,after,path)=>{assert.deepEqual(Object.keys(after),Object.keys(before));for(const p of Object.keys(before)){if(p==='design.css')assert(after[p].startsWith(before[p]));else if(p===path)assert.equal(strip(before[p]),strip(after[p]));else assert.equal(before[p],after[p])}};
for(const c of editCases)test('atomic two-axis edit and saved page focus in '+c.language,async()=>{
 const original=await generate(c),snapshot=structuredClone(original);
 assert(isCreativeRedesignRequest(c.edit));assert.equal(parseScopedVisualEdit(c.edit,c.language).operations.length,2);
 const r=prepareCreativeRedesign(original,c.edit,c.language);assert.deepEqual(original,snapshot);assert.deepEqual(r.operations,[{kind:'creative-redesign',path:'menu.html'}]);assert.equal(r.focus.path,'menu.html');
 assert(body(r.files['menu.html']).includes('xs-motion-none'));assert(body(r.files['menu.html']).includes('xs-v195-media-framed'));assert(!body(r.files['menu.html']).includes('xs-v195-media-editorial'));
 exact(original,r.files,'menu.html');assert.equal(compareFunctionalImpact(original,r.files).changedCount,0);assert(inspectPublicationSource(r.files,'menu.html').ok);
 assert.deepEqual(createInteractiveBehaviorPlan(original,'reservations.html'),createInteractiveBehaviorPlan(r.files,'reservations.html'));
 const b=prepareCreativeRedesign(r.files,c.followup,c.language,{focus:r.focus});assert(body(b.files['menu.html']).includes('xs-motion-lively'));assert(body(b.files['menu.html']).includes('xs-v195-media-editorial'));exact(r.files,b.files,'menu.html');
 assert.equal(b.files['design.css'].split(mediaCompositionCss('editorial')).length,2);assert.equal(b.files['design.css'].split(scopedAnimationCss).length,2);
 assert.throws(()=>prepareCreativeRedesign(b.files,c.followup,c.language,{focus:b.focus}),/No changes/);
});
test('unknown, mixed pages, unsupported crop, owner media, missing focus and unrelated commands fail closed',async()=>{
 const c=editCases[0],original=await generate(c),copy=structuredClone(original);
 for(const cmd of [
 'Motion on page "Missing": none',
 'Motion on page "Menu": none\nMedia layout on page "Home": framed',
 'Motion on page "Menu": none\nMotion on page "Menu": lively',
 'Media layout on page "Menu": cinematic',
 'Motion on this page: none',
 'Motion on page "Menu": none\nDelete all reservations',
 'Motion on page "Menu": javascript',
 'Media layout on page "Menu": framed\nChange the price to 5'
 ])assert.throws(()=>prepareCreativeRedesign(original,cmd,'en'),/Clarification required/,cmd);
 assert.deepEqual(original,copy);
 const owner={...original,'menu.html':original['menu.html'].replace('xs-ai-stock','xs-owner-photo')};assert.throws(()=>prepareCreativeRedesign(owner,'Media layout on page "Menu": framed','en'),/Clarification required/);
 const corrupted={...original,'menu.html':original['menu.html'].replace(/width="\d+" height="\d+"/,'width="13" height="13"')};assert.throws(()=>prepareCreativeRedesign(corrupted,'Media layout on page "Menu": framed','en'),/Clarification required/);
});
test('legacy saved generated site can get a local motion upgrade; original pages and assets stay intact',async()=>{
 const c=fixtures[0],original=await generate(c),r=prepareCreativeRedesign(original,'Motion on page "Menu": none','en');
 exact(original,r.files,'menu.html');assert(body(r.files['menu.html']).includes('xs-v196-motion'));assert(body(r.files['menu.html']).includes('xs-motion-none'));assert(!body(r.files['index.html']).includes('xs-v196-motion'));
 assert(r.files['design.css'].includes(scopedAnimationCss));
});
test('authenticated proposal requires exact isolated source, browser receipt and saved revision; version history preserved',async t=>{
 const c=editCases[0],directory=await mkdtemp(join(tmpdir(),'xs-v197-'));let forged=false,coreCalls=0;
 const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt({...input,...seed},c.transport),
 regenerate:async input=>{const r=await createCoreRegeneration({transport:{interpret:async()=>{coreCalls++;throw Error('Unexpected interpretation')},plan:async()=>{coreCalls++;throw Error('Unexpected planning')}},name:input.name,language:input.language})({...input,revision:input.expectedRevision});if(forged)r.files['index.html']=r.files['index.html'].replace('</main>','<p>Not authorized</p></main>');return r}});
 t.after(async()=>{await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',{name:c.name,language:c.language,prompt:c.prompt}),id=created.job.id;const f=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,f,0);
 const req={name:c.name,language:c.language,files:f,expectedRevision:1,prompt:c.edit,executionAllowed:false,verifyProposal:true};
 forged=true;await assert.rejects(runtime.proposeVersion('owner',id,req),/Invalid creative redesign proposal/);forged=false;
 const r=await runtime.proposeVersion('owner',id,req);assert(r.qualityVerification.required&&r.qualityVerification.staticPassed,JSON.stringify(r.qualityVerification));assert.equal(coreCalls,0);assert.equal((await runtime.listVersions('owner',id)).revision,1);
 await assert.rejects(runtime.saveVersion('owner',id,r.files,1,r.proposalId),/Proposal verification required/);
 await assert.rejects(runtime.proposeVersion('other',id,req),/Not found/);
 const quality=await runtime.previewProposalQuality('owner',id,{proposalId:r.proposalId,sourceRevision:1,files:r.files,paths:r.qualityVerification.pages});assert(quality.qualityReceipt);assert(quality.pages.find(p=>p.path==='menu.html').html.includes('xs-v195-media-framed'));
 await runtime.saveVersion('owner',id,r.files,1,r.proposalId,quality.qualityReceipt);
 assert.deepEqual((await runtime.getVersion('owner',id,1)).files,f);assert.deepEqual((await runtime.getVersion('owner',id,2)).files,r.files);
 await assert.rejects(runtime.proposeVersion('owner',id,req),/Revision conflict/);
 const b=await runtime.proposeVersion('owner',id,{...req,files:r.files,expectedRevision:2,prompt:c.followup});assert(b.files['menu.html'].includes('xs-motion-lively'));exact(r.files,b.files,'menu.html');
 const v=await runtime.previewProposalQuality('owner',id,{proposalId:b.proposalId,sourceRevision:2,files:b.files,paths:b.qualityVerification.pages});await runtime.saveVersion('owner',id,b.files,2,b.proposalId,v.qualityReceipt);
 assert.deepEqual((await runtime.getVersion('owner',id,1)).files,f);assert.deepEqual((await runtime.getVersion('owner',id,2)).files,r.files);assert.deepEqual((await runtime.getVersion('owner',id,3)).files,b.files);assert.equal((await runtime.getPublication('owner',id)).published,false);
});
