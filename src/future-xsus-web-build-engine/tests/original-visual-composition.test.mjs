import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {legacyOriginalHeroes as originalHeroes,originalCards,legacyOriginalNavs as originalNavs} from '../original-visual-axes.mjs';
import {originalCompositionCss} from '../original-visual-composition.mjs';
import {actualVisualIdentity,chooseDiverseAxes} from '../design-diversity.mjs';
import {resolveCreativeDirection} from '../creative-direction.mjs';
import {visualProfile,compareVisualProfiles,similarityThreshold} from '../similarity-metric.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
const seed={colorSeed:'one',typographySeed:'one',imageSeed:'one',componentSeed:'one',depthSeed:'one',brandSeed:'one'};
const axes=(hero,cards='ledger',nav='side-left')=>[hero,'round',cards,nav,'arches'];
test('20 original whole-site compositions are rendered by trusted source and retain exact V6 collection schemas',async()=>{
 const input=visualCases[0],baseline=await generateFromPrompt({...input,...seed,selectVisualVariant:()=>['split-right','round','tiles','masthead','arches']},visualTransport),original=baseline.result.project.files;
 const sourceContract=f=>({pages:Object.keys(f).filter(p=>p.endsWith('.html')).sort(),features:websiteFeatures(f),schema:collectionSourceState(f).records.map(({id,schema,path})=>({id,schema,path}))});
 let contract=sourceContract(original);const signatures=new Set();
 for(const [i,hero] of originalHeroes.entries()){
  const a=axes(hero,originalCards[i%originalCards.length],originalNavs[i%originalNavs.length]),value=await generateFromPrompt({...input,...seed,selectVisualVariant:()=>a},visualTransport),files=value.result.project.files;
  assert(value.visualIntelligence.originalVisualComposition.applied,hero);assert.equal(value.visualIntelligence.depthIntelligence.applied,false);assert(value.visualIntelligence.imageIntelligence.applied);
  assert.deepEqual(actualVisualIdentity(files).axes,a);assert.equal(visualProfile(files).home.axes[0],hero);assert.deepEqual(sourceContract(files),contract);
  assert(files['design.css'].includes('/* XSUS V7.18.1 original composition grammar */'));
  for(const p of contract.pages){assert(files[p].includes('xs-original-composition'));assert(inspectPublicationSource(files,p).ok,p)}
  assert(Buffer.byteLength(JSON.stringify({files,expectedRevision:0}))<=248000);
  signatures.add(originalCompositionCss({hero,cards:a[2],nav:a[3]}));
 }
 assert.equal(signatures.size,20);
});
test('explicit 3D still works while implicit 3D is omitted, and owner photo opt-out is respected',async()=>{
 const input=visualCases[0],build=prompt=>generateFromPrompt({...input,...seed,prompt,selectVisualVariant:()=>axes('folio')},visualTransport);
 const explicit=await build(input.brief+'.\n3D style: sculpture\n'+input.prompt.slice(input.brief.length+1));assert.equal(explicit.status,'draft');assert(explicit.visualIntelligence.depthIntelligence.applied);
 const off=await build(input.brief+'. No photos.\n'+input.prompt.slice(input.brief.length+1));assert.equal(off.status,'draft');assert(!off.visualIntelligence.imageIntelligence.applied);assert(!off.result.project.files['index.html'].includes('xs-ai-stock'));
});
test('localized composition and similarity control, no user-title replacement',async()=>{
 for(const input of visualCases.slice(0,3)){
  const r=await generateFromPrompt({...input,...seed,selectVisualVariant:()=>axes('window')},visualTransport),f=r.result.project.files;
  assert(r.visualIntelligence.originalVisualComposition.applied);const q=visualProfile(f);assert(q&&q.home.axes[0]==='window');
  const recolor={...f,'design.css':f['design.css'].replace(/--bg:#[a-f0-9]{6}/i,'--bg:#000000')};assert(compareVisualProfiles(q,visualProfile(recolor)).score>=94);assert.equal(similarityThreshold,85);
 }
});
test('new reservations cover home silhouettes, not just decoration tuples',()=>{
 const base=resolveCreativeDirection('A restaurant catering to families with children'),history=[],silhouettes=new Set(),homes=new Set();
 for(let i=0;i<100;i++){const a=chooseDiverseAxes(base,{history,seed:'same brief'});history.push(a);silhouettes.add(a[0]+'|'+a[3]);homes.add(a[0]+'|'+a[3]+'|'+a[1])}
 assert.equal(silhouettes.size,100);assert.equal(homes.size,100);
});
test('a requested hero title is not rewritten as editorial copy',async()=>{
 const input=visualCases[0],prompt=input.brief+'.\nHero title: Welcome\n'+input.prompt.slice(input.brief.length+1),r=await generateFromPrompt({...input,...seed,prompt,selectVisualVariant:()=>axes('window')},visualTransport);
 assert.equal(r.status,'draft');assert.match(r.result.project.files['index.html'],/<h2[^>]*>Welcome<\/h2>/i);
});
test('post-generation refinement ranks actual same-owner profiles, changes only presentation and preserves the exact V6 contract',async t=>{
 const {mkdtemp,rm}=await import('node:fs/promises'),{tmpdir}=await import('node:os'),{join}=await import('node:path'),{randomUUID}=await import('node:crypto');
 const {openJobRegistry}=await import('../job-registry.mjs'),{projectOriginalAlternatives,recomposeOriginalVisualDraft}=await import('../original-visual-composition.mjs');
 const dir=await mkdtemp(join(tmpdir(),'xs-original-refine-'));t.after(()=>rm(dir,{recursive:true,force:true}));const registry=await openJobRegistry({directory:dir}),input=visualCases[0],base=resolveCreativeDirection(input.prompt);
 const running=await registry.create('owner');await registry.transition('owner',running.id,0,'running');const chosen=await registry.selectVisual('owner',running.id,'restaurant',base);
 const generated=await generateFromPrompt({...input,...seed,selectVisualVariant:()=>chosen},visualTransport),original=generated.result.project,identity=actualVisualIdentity(original.files),baseline=visualProfile(original.files);
 // Simulate an already saved design with an identical actual profile, e.g.
 // after a previous owner's edit, not just an identical reservation tuple.
 const old=await registry.create('owner');await registry.transition('owner',old.id,0,'running');await registry.transition('owner',old.id,1,'completed',randomUUID(),{family:'restaurant',axes:chosen},baseline);
 const candidates=projectOriginalAlternatives(identity,baseline);assert(candidates.length>100);
 assert.deepEqual(await registry.suggestVisualRefinements('other',running.id,baseline,candidates),[]);
 const choices=await registry.suggestVisualRefinements('owner',running.id,baseline,candidates);assert(choices.length>0&&choices.length<=3);
 const actual=recomposeOriginalVisualDraft(original,identity.axes,choices[0]);assert(actual);assert(actual.files['index.html'].includes('xs-original-refined'));
 assert.deepEqual(actualVisualIdentity(actual.files).axes,choices[0]);
 assert.deepEqual(visualProfile(actual.files),candidates.find(c=>JSON.stringify(c.axes)===JSON.stringify(choices[0])).profile);
 assert(compareVisualProfiles(baseline,visualProfile(actual.files)).score<similarityThreshold);
 for(const path of Object.keys(original.files)){
  if(path.endsWith('.html'))assert.equal(actual.files[path].replace(/<body\b[^>]*>/i,''),original.files[path].replace(/<body\b[^>]*>/i,''));
  else if(path!=='design.css')assert.equal(actual.files[path],original.files[path]);
 }
 const stable=f=>collectionSourceState(f).records.map(({id,schema,path,block})=>({id,schema,path,block}));assert.deepEqual(stable(actual.files),stable(original.files));assert.deepEqual(websiteFeatures(actual.files),websiteFeatures(original.files));
 assert.equal(await registry.confirmVisualRefinement('other',running.id,chosen,baseline,choices[0],visualProfile(actual.files)),false);
 assert.equal(await registry.confirmVisualRefinement('owner',running.id,chosen,baseline,choices[0],visualProfile(actual.files)),true);
 assert.equal(await registry.confirmVisualRefinement('owner',running.id,chosen,baseline,choices[0],visualProfile(actual.files)),false);
});
