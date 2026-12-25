import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseCreativeRedesign,prepareCreativeRedesign} from '../creative-redesign.mjs';
import {redesignCss} from '../creative-redesign-css.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {createInteractiveBehaviorPlan} from '../filter-behavior.mjs';
import {compareFunctionalImpact} from '../functional-impact.mjs';
import {componentState} from '../component-synthesis.mjs';
import {contrastRatio} from '../brand.mjs';
const transport={interpret:async request=>({contractVersion:'1.0.0',status:'ready',prompt:request.prompt}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
const base='Create a website for a bicycle repair workshop. Three pages: Home, Services, Contact. No online payments.\nAdd a package selector "Packages" on page Services with options "Basic" with "20 EUR" and "Plus" with "35 EUR".\nAdd a calculator "Estimate" on page Home with fields "Hours" and "Rate", multiply them and show result "Total".';
const generate=async()=>{const r=await generateFromPrompt({name:'QA Creative Editor',prompt:base,language:'en'},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));return r.result.project.files};
const strip=s=>s.replace(/<body\b[^>]*>/i,t=>t.replace(/\sclass="[^"]*"/i,''));
const commands=[
 ['sq','Redizajno vetëm faqen "Kreu" me stil kinematografik, kompozim panoramik, tipografi serif dhe navigim në qendër.','panorama'],
 ['en','Redesign only page "Home" with technical style, image on the left and compact navigation.','split-left'],
 ['fr','Redessinez uniquement la page "Accueil" avec style éditorial, composition galerie, typographie serif et navigation centrée.','gallery']
];
for(const [lang,prompt,layout] of commands)test('multilingual scoped creative redesign '+lang,async()=>{
 const original=await generate(),snapshot=structuredClone(original),r=prepareCreativeRedesign(original,prompt,lang);
 assert.deepEqual(original,snapshot);assert.equal(r.operations[0].path,'index.html');assert.equal(r.focus.kind,'page');
 assert(r.files['index.html'].includes('xs-redesign-layout-'+layout));assert.equal(strip(r.files['index.html']),strip(original['index.html']));
 for(const p of Object.keys(original).filter(p=>!['index.html','design.css'].includes(p)))assert.equal(r.files[p],original[p]);
 assert(r.files['design.css'].startsWith(original['design.css']));assert(r.files['design.css'].includes(redesignCss));
 assert.equal(inspectPublicationSource(r.files,'index.html').ok,true);assert.equal(compareFunctionalImpact(original,r.files).changedCount,0);
 assert.deepEqual(createInteractiveBehaviorPlan(original,'index.html'),createInteractiveBehaviorPlan(r.files,'index.html'));
});
test('global design modifies only body classes and appended CSS, and keeps choice, calculator and links exact',async()=>{
 const original=await generate(),r=prepareCreativeRedesign(original,'Redesign the whole website with cinematic style, dark theme and light animations.','en');
 assert.deepEqual(r.operations,[{kind:'creative-redesign',path:'design.css'}]);assert.equal(r.focus,undefined);
 for(const p of Object.keys(original)){if(p.endsWith('.html')){assert(r.files[p].includes('xs-redesign-layout-poster'));assert(r.files[p].includes('xs-redesign-theme-dark'));assert(r.files[p].includes('xs-redesign-motion-on'));assert.equal(strip(r.files[p]),strip(original[p]));assert.equal(inspectPublicationSource(r.files,p).ok,true,p)}else if(p!=='design.css')assert.equal(r.files[p],original[p])}
 assert.equal(compareFunctionalImpact(original,r.files).changedCount,0);assert.equal(componentState(r.files,'services.html').blocks[0].items[1][1],'35 EUR');
 assert.deepEqual(createInteractiveBehaviorPlan(original,'services.html'),createInteractiveBehaviorPlan(r.files,'services.html'));
 for(const [bg,surface,fg,accent] of [['#0b0b0f','#191920','#ffffff','#d4af37'],['#f8f6f1','#ffffff','#15233a','#315a83']])for(const a of [bg,surface])for(const c of [fg,accent])assert(contrastRatio(a,c)>=4.5);
});
test('subsequent focused change preserves other axes and pages; CSS stays singleton',async()=>{
 const original=await generate(),g=prepareCreativeRedesign(original,'Redesign the whole website with modern style, dark theme.','en');
 const p=prepareCreativeRedesign(g.files,'Redesign only page "Home" with serif typography and centered navigation.','en');
 const r=prepareCreativeRedesign(p.files,'Redesign this page with image on the left and no animations.','en',{focus:p.focus});
 assert.equal(r.files['services.html'],g.files['services.html']);assert.equal(r.files['design.css'],g.files['design.css']);
 assert(r.files['index.html'].includes('xs-redesign-layout-split-left'));assert(r.files['index.html'].includes('xs-redesign-type-serif'));assert(r.files['index.html'].includes('xs-redesign-theme-dark'));
 assert.throws(()=>prepareCreativeRedesign(r.files,'Redesign this page with image on the left and no animations.','en',{focus:r.focus}),/No changes/);
});
test('rejects ambiguity, unsupported instructions, unsafe CSS, missing target and absent page context',async()=>{
 const original=await generate();
 for(const bad of ['Redesign the whole website with dark theme and light theme.','Redesign the whole website with modern and editorial style.','Redesign page "Home" with image on the left and image on the right.','Redesign page "Missing" with modern style.','Redesign this page with modern style.','Redesign page "Home" with custom CSS url(evil).','Redesign the whole website with modern style without changing other pages.','Redesign page "Home" with modern style, delete all links.'])assert.throws(()=>prepareCreativeRedesign(original,bad,'en'),/Clarification required/,bad);
 assert.throws(()=>prepareCreativeRedesign({...original,'design.css':original['design.css']+'/* XSUS Creative Editor v1 */'},'Redesign the whole website with modern style.','en'),/Clarification required/);
 assert.equal(parseCreativeRedesign('Change the heading on page Home to "Welcome"','en'),null);
});
test('authenticated proposal must equal exact redesign and requires verification receipt before save',async t=>{
 const {mkdtemp,rm}=await import('node:fs/promises'),{join}=await import('node:path'),{tmpdir}=await import('node:os');
 const {createPersistentRuntime}=await import('../persistent-runtime.mjs'),{createCoreRegeneration}=await import('../core-regeneration.mjs'),{importArchive}=await import('../archive-import.mjs');
 const directory=await mkdtemp(join(tmpdir(),'xsus-redesign-'));let forged=false;
 const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:async input=>{const r=await createCoreRegeneration({transport,name:input.name,language:input.language})({...input,revision:input.expectedRevision});if(forged)r.files['services.html']=r.files['services.html'].replace('</main>','<p>Not authorized</p></main>');return r}});
 t.after(async()=>{await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',{name:'QA Creative Editor',language:'en',prompt:base}),id=created.job.id;const f=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,f,0);
 const req={name:'QA Creative Editor',language:'en',files:f,expectedRevision:1,prompt:'Redesign only page "Home" with cinematic style, dark theme and light animations.',executionAllowed:false};
 forged=true;await assert.rejects(runtime.proposeVersion('owner',id,req),/Invalid creative redesign proposal/);forged=false;
 const r=await runtime.proposeVersion('owner',id,req);assert(r.qualityVerification.required);assert(r.qualityVerification.staticPassed);
 assert.equal((await runtime.listVersions('owner',id)).revision,1);
 await assert.rejects(runtime.saveVersion('owner',id,r.files,1,r.proposalId),/Proposal verification required/);
 const quality=await runtime.previewProposalQuality('owner',id,{proposalId:r.proposalId,sourceRevision:1,files:r.files,paths:r.qualityVerification.pages});
 assert(quality.qualityReceipt);assert(quality.pages.some(p=>p.behavior.caseCount>0));assert(quality.pages.find(p=>p.path==='index.html').html.includes('xs-redesign-theme-dark'));
 await runtime.saveVersion('owner',id,r.files,1,r.proposalId,quality.qualityReceipt);
 assert.equal((await runtime.listVersions('owner',id)).revision,2);
});
test('explicit hero rearrangement needs actual hero artwork and accepts an express preservation request',async()=>{
 const original=await generate();
 assert.throws(()=>prepareCreativeRedesign(original,'Redesign only page "Services" with image on the left.','en'),/Clarification required/);
 const r=prepareCreativeRedesign(original,'Redizajno vetëm faqen "Kreu" me stil elegant, duke ruajtur përmbajtjen dhe funksionet.','sq');
 assert.equal(strip(r.files['index.html']),strip(original['index.html']));
});
test('legacy palette and design commands still work after an AI redesign',async()=>{
 const {editWebsiteContextually}=await import('../contextual-edit.mjs');
 const original=await generate(),r=prepareCreativeRedesign(original,'Redesign the whole website with cinematic style, dark theme and no animations.','en');
 const p=editWebsiteContextually('Change colors to blue',r.files,'en');assert(!p.files['index.html'].includes('xs-redesign-theme-dark'));assert(p.files['index.html'].includes('xs-redesign-layout-poster'));
 const style=editWebsiteContextually('Change design style to minimalist',p.files,'en');assert(!style.files['index.html'].includes('xs-redesign-layout-poster'));
 assert(style.files['index.html'].includes('xs-creative-hero-compact'));
 assert.equal(compareFunctionalImpact(original,style.files).changedCount,0);
});
