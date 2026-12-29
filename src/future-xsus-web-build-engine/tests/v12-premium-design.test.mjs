import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {resolveCreativeDirection} from '../creative-direction.mjs';
import {actualVisualIdentity,designCandidates} from '../design-diversity.mjs';
import {visualProfile,validVisualProfile,compareVisualProfiles,axisSimilarity} from '../similarity-metric.mjs';
import {premiumRecipes,premiumHeroModes,premiumCardModes,premiumNavModes} from '../premium-layouts.mjs';
import {originalCompositionCss} from '../original-visual-composition.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
import {premiumCases} from './fixtures/v12-premium-cases.mjs';
test('premium vocabulary is opt-in; V7 automatic choices do not acquire premium axes',()=>{
 assert.equal(premiumHeroModes.length,10);assert.equal(premiumCardModes.length,4);assert.equal(premiumNavModes.length,4);
 for(const c of visualCases){
  const axes=designCandidates(resolveCreativeDirection(c.prompt,{}, {diversityEligibility:true}));
  assert(axes.length>0);assert(axes.every(a=>a.every(x=>!x.startsWith('premium-'))));
 }
});
test('all ten premium directions compile actual spatial, card and navigation rules, keep original functional schema',async()=>{
 const profiles=[],geometries=new Set();
 for(const [i,style,hero] of premiumCases){
  const c=visualCases[i],r=await generateFromPrompt({...c,prompt:c.prompt+'\nDESIGN STYLE: '+style,selectVisualVariant:()=>{throw Error('Explicit style must not be randomized')}},visualTransport);
  assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(r.visualIntelligence.creativeConcept?.applied,style);
  const files=r.result.project.files,identity=actualVisualIdentity(files);assert.equal(identity.axes[0],hero);assert(premiumCardModes.includes(identity.axes[2]));assert(premiumNavModes.includes(identity.axes[3]));
  const css=files['design.css'];assert(css.includes('.xs-creative-hero-'+hero));assert(css.includes('.xs-creative-cards-'+identity.axes[2]));assert(css.includes('.xs-creative-nav-'+identity.axes[3]));assert(css.includes('display:contents'));
  assert.equal(Object.keys(files).filter(p=>p.endsWith('.html')).length,3);assert.equal(collectionSourceState(files).records.length,1);assert(r.result.project.validation.valid);assert(!r.publicationAuthorized);
  const profile=visualProfile(files);assert(validVisualProfile(profile));assert.equal(profile.home.axes[0],hero);profiles.push(profile);
  geometries.add(JSON.stringify(premiumRecipes[hero].zones));
 }
 assert.equal(geometries.size,10);
 for(let i=0;i<profiles.length;i++)for(let j=i+1;j<profiles.length;j++)assert(!compareVisualProfiles(profiles[i],profiles[j]).similar,'similar '+i+'/'+j);
});
test('old saved V12.1 recipe remains compilable while exact preferences disable new concept',()=>{
 const old={hero:'type-led',cards:'ledger',nav:'brand-rail'};
 const base=['premium-atelier','serif','premium-plates','premium-pill','arches'];
 const related=['type-led','serif','ledger','brand-rail','arches'],unrelated=['gallery','serif','feature','side-right','arches'];
 assert(axisSimilarity(base,related)>axisSimilarity(base,unrelated));
 const css=originalCompositionCss(old);assert(css.includes('.xs-creative-hero-type-led'));assert(!css.includes('premium-atelier'));
 const x=resolveCreativeDirection('A restaurant.\nDESIGN STYLE: premium and minimalist\nHERO LAYOUT: compact');
 assert(!x.concept);assert.equal(x.hero,'compact');
});
