import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {resolveCreativeDirection} from '../creative-direction.mjs';
import {actualVisualIdentity,designCandidates} from '../design-diversity.mjs';
import {visualProfile,compareVisualProfiles,similarityThreshold} from '../similarity-metric.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {projectOriginalAlternatives,recomposeOriginalVisualDraft} from '../original-visual-composition.mjs';
import {universalSectors} from './fixtures/v7-universal-sector-fixtures.mjs';
const seed={colorSeed:'one',typographySeed:'one',imageSeed:'one',componentSeed:'one',depthSeed:'one',brandSeed:'one'};
const stable=f=>({pages:Object.keys(f).filter(p=>p.endsWith('.html')).sort(),features:websiteFeatures(f),records:collectionSourceState(f).records.map(({id,schema,path,block})=>({id,schema,path,block}))});
for(const [sector,{cases,transport}] of Object.entries(universalSectors).filter(([name])=>name!=='restaurant')){
 test(sector+' trusted generation supports original compositions without changing business contract',async()=>{
  for(const input of cases){
   const base=resolveCreativeDirection(input.prompt,{}, {diversityEligibility:true});
   const options=designCandidates(base);
   assert(base.diversityEligible, input.language+' '+base?.id);
   assert(new Set(options.map(a=>a[0]+'|'+a[3])).size>=100);
   const build=a=>generateFromPrompt({...input,...seed,selectVisualVariant:()=>a},transport);
   const first=await build(options[0]),second=await build(options.at(-1));
   assert(first.visualIntelligence.originalVisualComposition.applied);
   assert(second.visualIntelligence.originalVisualComposition.applied);
   const files=first.result.project.files,next=second.result.project.files;
   assert.deepEqual(stable(files),stable(next));
   assert.deepEqual(actualVisualIdentity(files).axes,options[0]);
   assert.deepEqual(actualVisualIdentity(next).axes,options.at(-1));
   assert(!first.visualIntelligence.depthIntelligence.applied);
   assert.notDeepEqual(visualProfile(files),visualProfile(next));
   assert.equal(first.publicationAuthorized,false);
  }
 });
}
test('museum refinement projects actual source profiles and preserves every business byte',async()=>{
 const {cases,transport}=universalSectors.museum,input=cases[0];
 const base=resolveCreativeDirection(input.prompt,{}, {diversityEligibility:true}),axes=designCandidates(base)[0];
 const result=await generateFromPrompt({...input,...seed,selectVisualVariant:()=>axes},transport),draft=result.result.project;
 const identity=actualVisualIdentity(draft.files),profile=visualProfile(draft.files);
 const alternatives=projectOriginalAlternatives(identity,profile),choice=alternatives.find(c=>compareVisualProfiles(profile,c.profile).score<similarityThreshold);
 assert(choice);
 const refined=recomposeOriginalVisualDraft(draft,identity.axes,choice.axes);
 assert(refined);
 assert.deepEqual(visualProfile(refined.files),choice.profile);
 assert.deepEqual(stable(draft.files),stable(refined.files));
 for(const path of Object.keys(draft.files)){
  if(path.endsWith('.html'))assert.equal(refined.files[path].replace(/<body\b[^>]*>/i,''),draft.files[path].replace(/<body\b[^>]*>/i,''));
  else if(path!=='design.css')assert.equal(refined.files[path],draft.files[path]);
 }
});
test('explicit style and conflicting sector are not randomized',()=>{
 for(const prompt of ['Create a website for a museum.\nHERO LAYOUT: compact','Create a website for a museum.\nTYPOGRAPHY: monospace','Create a website for a museum and an online shop']){
  const base=resolveCreativeDirection(prompt,{}, {diversityEligibility:true});
  assert(!base?.diversityEligible);
 }
});
