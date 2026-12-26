import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseComponentDesignPreference,resolveComponentVisualPlan,applyComponentIntelligence,clearComponentPresentation,componentStyles} from '../component-intelligence.mjs';
import {componentState,assertComponentsPreserved} from '../component-synthesis.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {createInteractiveBehaviorPlan} from '../filter-behavior.mjs';
import {tableSortCss} from '../table-sort-runtime.mjs';
import {prepareFunctionalComponentEdits} from '../functional-component-edits.mjs';
import {applyAssistantEdit} from '../assistant-edits.mjs';
import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {componentTransport,componentVisualCases} from './fixtures/v7-component-intelligence-fixtures.mjs';
const gen=(c,extra={})=>generateFromPrompt({name:c.name,prompt:c.prompt,language:c.language,...extra},componentTransport);
test('multilingual explicit styles, per-component overrides, deterministic semantic families and fail-closed declarations',()=>{
 for(const c of componentVisualCases){const pref=parseComponentDesignPreference(c.prompt,c.language);assert.equal(pref.global,c.style);assert.equal(pref.overrides.faq,c.faqStyle);assert(!pref.prompt.includes(c.styleLine));assert(pref.prompt.includes(c.data))}
 for(const [sector,style] of [['museum','editorial'],['retail','cards'],['professional','panel'],['hospitality','soft']])assert.equal(resolveComponentVisualPlan({global:null,overrides:{}},{seed:'stable',sector}).style,style);
 for(let i=0;i<100;i++){const p=resolveComponentVisualPlan({global:null,overrides:{}},{seed:String(i)});assert(componentStyles.includes(p.style));assert.deepEqual(p,resolveComponentVisualPlan({global:null,overrides:{}},{seed:String(i)}))}
 for(const p of ['Component style: url(evil)','Component style: cards\nComponent style: compact','Component style: none\nFAQ style: cards','FAQ style: none'])assert.equal(parseComponentDesignPreference(p,'en').status,'clarification_required',p);
 const pasted='Create a museum website.\nWEBSITE PAGES:\n1. Home\n- Text: Component style: cards';assert.equal(parseComponentDesignPreference(pasted,'en').prompt,pasted);
 assert.equal(resolveComponentVisualPlan({global:'none'},{seed:'x'}).status,'retain');
});
test('all canonical components, exact user data, V6 collections and prior V7 image/type assets preserved across three languages',async()=>{
 for(const c of componentVisualCases){
  const before=await gen(c,{colorSeed:'same',typographySeed:'same',imageSeed:'same'}),r=await gen(c,{colorSeed:'same',typographySeed:'same',imageSeed:'same',componentSeed:'same'});
  assert.equal(before.status,'draft',JSON.stringify(before.questions));assert.equal(r.status,'draft',JSON.stringify(r.questions));
  const f=r.result.project.files,old=before.result.project.files,meta=r.visualIntelligence.componentIntelligence;assert(meta.applied,c.name);assert.equal(meta.style,c.style);
  assert(meta.components.some(b=>b.kind==='faq'&&b.style===c.faqStyle&&b.columns===2));assert(meta.components.some(b=>b.kind==='collection'));
  assert(meta.components.some(b=>b.kind==='choice'&&b.columns===(c.style==='compact'?1:c.style==='cards'?3:2)));
  assert(meta.components.some(b=>b.kind==='wizard'&&b.columns===(c.style==='compact'?1:2)));
  for(const path of Object.keys(old)){
   if(path.endsWith('.html')){assert.equal(clearComponentPresentation(f[path]),old[path],path);assert(componentState(f,path).ok);assert(inspectPublicationSource(f,path).ok);assert.deepEqual(createInteractiveBehaviorPlan(f,path).summary,createInteractiveBehaviorPlan(old,path).summary)}
   else if(path!=='design.css')assert.equal(f[path],old[path],path);
  }
  assertComponentsPreserved(old,f,c.language);assert.deepEqual(collectionSourceState(f).records.map(({index,...x})=>x),collectionSourceState(old).records.map(({index,...x})=>x));
  assert(f['design.css'].includes('/* XSUS V7 component intelligence */'));assert.equal(r.publicationAuthorized,false);assert.equal(applyComponentIntelligence(r.result.project,{status:'selected',style:c.style}).project,r.result.project);
 }
});
test('global manual style clears the generated marker but canonical definitions remain intact; disabled style retains source',async()=>{
 const c=componentVisualCases[0],r=await gen(c,{componentSeed:'x'}),f=r.result.project.files;assert(r.visualIntelligence.componentIntelligence.applied);
 const edited=structuredClone(f);applyAssistantEdit(edited,{kind:'style',style:'composition-minimal'});for(const path of Object.keys(f).filter(x=>x.endsWith('.html'))){assert(!edited[path].includes('xs-component-intelligent'));assert(componentState(edited,path).ok)}
 assertComponentsPreserved(f,edited,'en');
 const off=await gen({...c,prompt:c.base+'\nComponent style: none\n'+c.data},{componentSeed:'x'});assert.equal(off.status,'draft');assert.equal(off.visualIntelligence.componentIntelligence.applied,false);assert(!off.result.project.files['design.css'].includes('/* XSUS V7 component intelligence */'));
});
test('saved styled component real private QA, isolated backend, exact functional editing and persistence',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v77-'));t.after(()=>rm(directory,{recursive:true,force:true}));const c=componentVisualCases[0],config={directory,verifyIdentity:async token=>({id:token}),generate:input=>generateFromPrompt(input,componentTransport)};
 const runtime=await createPersistentRuntime(config),g=await runtime.generate('owner',c),id=g.job.id,opts={sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
 const source=importArchive((await runtime.download('owner',id)).archive).files;assert(source['visits.html'].includes('xs-component-intelligent'));
 const qa=await runtime.checkPublication('owner',id,opts);assert(qa.ready);assert.equal(qa.backendVerification.status,'passed');
 const p=await runtime.previewPublication('owner',id,{...opts,paths:['index.html','visits.html']});assert.equal(p.publicAccess,false);assert(p.pages[1].html.includes('xs-ci-cards'));assert(p.pages[1].behavior.caseCount>20);
 const edited=prepareFunctionalComponentEdits(source,'Enable sorting in table Tickets comparison','en').files;assert.equal(edited['design.css'],source['design.css']+tableSortCss);assert(componentState(edited,'visits.html').blocks.find(b=>b.kind==='table').sortable);assert(inspectPublicationSource(edited,'visits.html').ok);
 const restarted=await createPersistentRuntime(config);assert.deepEqual(importArchive((await restarted.download('owner',id)).archive).files,source);assert.equal((await restarted.getPublication('owner',id)).published,false);await assert.rejects(restarted.download('other',id));
});
test('complex repeated restaurant briefs retain typography, image and component styles together within the source cap',async()=>{
 const {chooseDiverseAxes}=await import('../design-diversity.mjs'),c=componentVisualCases[0],prompt='A family restaurant. Create a website with two pages: Home, Visits. No online payments.\n'+c.data;
 for(let i=0;i<8;i++){
  const seed=String(i),r=await generateFromPrompt({name:'QA restaurant',prompt,language:'en',colorSeed:seed,typographySeed:seed,imageSeed:seed,componentSeed:seed,selectVisualVariant:(family,base)=>chooseDiverseAxes(base,{seed})},componentTransport);
  assert(r.visualIntelligence.componentIntelligence.applied,seed);assert(r.visualIntelligence.imageIntelligence.applied);assert(r.visualIntelligence.typographyIntelligence.applied);
  assert(Buffer.byteLength(JSON.stringify({files:r.result.project.files,expectedRevision:0}))<=248000);
 }
});
