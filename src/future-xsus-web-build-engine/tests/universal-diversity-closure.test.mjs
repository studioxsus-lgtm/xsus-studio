import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {resolveCreativeDirection} from '../creative-direction.mjs';
import {actualVisualIdentity,designCandidates,chooseDiverseAxes} from '../design-diversity.mjs';
import {specificHeroModes,sectorHeroModes,sectorNavModes,sectorRecipes,sharedSectorModes} from '../sector-visual-recipes.mjs';
import {formalExtraModes,extendedSectorGroup,extraFormalModes} from '../extended-sector-recipes.mjs';
import {legacyOriginalHeroes,legacyOriginalNavs,familyVisualVocabulary} from '../original-visual-axes.mjs';
import {originalCompositionCss,projectOriginalAlternatives} from '../original-visual-composition.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {visualProfile,compareVisualProfiles,similarityThreshold} from '../similarity-metric.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {universalSectors} from './fixtures/v7184-independent-fixtures.mjs';
const seed={colorSeed:'closure',typographySeed:'closure',imageSeed:'closure',componentSeed:'closure',depthSeed:'closure',brandSeed:'closure'};
const stable=f=>({pages:Object.keys(f).filter(p=>p.endsWith('.html')).sort(),features:websiteFeatures(f),records:collectionSourceState(f).records.map(({id,schema,path,block})=>({id,schema,path,block}))});
for(const sector of ['hotel','portfolio','education','professional','appointments'])test(sector+' real sector modes maintain V6 routes, business data contracts, and source ceilings',async()=>{
 const {cases,transport}=universalSectors[sector],input=cases[0];
 const base=resolveCreativeDirection(input.prompt,{}, {diversityEligibility:true});
 assert(base?.diversityEligible);
 const newModes=specificHeroModes(base.id),formal=extraFormalModes(base.id);
 assert.equal(newModes.length,6);
 const candidates=designCandidates(base),other=sectorHeroModes.filter(h=>!newModes.includes(h)&&!sharedSectorModes.includes(h)&&!formal.includes(h));
 assert(!candidates.some(a=>other.includes(a[0])));
 const build=axes=>generateFromPrompt({...input,...seed,selectVisualVariant:()=>axes},transport);
 const ref=await build([legacyOriginalHeroes[0],base.type,'ledger',legacyOriginalNavs[0],base.motif]);
 const contract=stable(ref.result.project.files);
 for(const [i,mode] of [...newModes,...formal].entries()){
  const axes=[mode,base.type,'ledger',sectorNavModes[i%2],base.motif],r=await build(axes);
  assert(r.visualIntelligence.originalVisualComposition.applied,mode);
  const files=r.result.project.files;
  assert.deepEqual(actualVisualIdentity(files).axes,axes);
  assert.equal(visualProfile(files).home.axes[0],mode);assert.deepEqual(stable(files),contract);
  assert(files['design.css'].includes(sectorRecipes[mode].columns));
  for(const path of contract.pages)assert(inspectPublicationSource(files,path).ok,path);
  if(sectorRecipes[mode].flow)assert(originalCompositionCss({hero:mode,cards:'ledger',nav:axes[3]}).includes('display:contents'));
  assert(Buffer.byteLength(JSON.stringify({files,expectedRevision:0}))<=248000);
 }
});
test('legal and accounting business phrasing is recognized in EN/SQ/FR without forcing a conflicting sector',()=>{
 const examples=[
 ['Create a website for a legal advisory firm','legal-advisory'],
 ['Create a website for a lawyer','legal-advisory'],
 ['Créez un site pour un cabinet de conseil juridique','legal-advisory'],
 ['Krijo website për studio ligjore','legal-advisory'],
 ['Create a website for an accounting firm','professional-general'],
 ['Créez un site pour un cabinet comptable','professional-general'],
 ['Krijo website për studio kontabiliteti','professional-general']
 ];
 for(const [p,id] of examples){const d=resolveCreativeDirection(p,{}, {diversityEligibility:true});assert.equal(d?.id,id,p);assert(d.diversityEligible,p)}
 for(const p of ['Create a website; not a legal advisory firm','Create a website for a law firm and a museum','Create a website for a law firm.\nTYPOGRAPHY: monospace','Create a site.\nWEBSITE SECTIONS:\n1. Hero\n - Text: Our client is a legal advisory firm'])assert(!resolveCreativeDirection(p,{}, {diversityEligibility:true})?.diversityEligible,p);
});
test('formal professional selection has at least 100 distinct hero/type and hero/navigation combinations without using rounded legal typography',()=>{
 const base=resolveCreativeDirection('Create a website for a legal advisory firm',{}, {diversityEligibility:true});
 assert.equal(extendedSectorGroup(base.id),'professional');
 assert.equal(familyVisualVocabulary(base.id).heroes.length,54);
 assert.equal(formalExtraModes.length,18);
 assert(designCandidates(base).every(a=>a[1]==='serif'||a[1]==='sans'));
 assert.equal(similarityThreshold,85);
 const history=[];for(let i=0;i<100;i++)history.push(chooseDiverseAxes(base,{history,seed:'closure-formal-'+i}));
 assert.equal(new Set(history.map(a=>a.join('|'))).size,100);
 assert.equal(new Set(history.map(a=>a[0]+'|'+a[1])).size,100);
 assert.equal(new Set(history.map(a=>a[0]+'|'+a[3])).size,100);
 assert(history.some(a=>formalExtraModes.includes(a[0])));
});
test('sector templates preserve previous family vocabulary and scope heading correction',()=>{
 assert.equal(familyVisualVocabulary('restaurant').heroes.length,20);
 for(const id of ['museum-general','bakery-cafe','retail-general'])assert.equal(familyVisualVocabulary(id).heroes.length,36);
 const css=originalCompositionCss({hero:'shop-product-wall',cards:'ledger',nav:'side-right'});
 assert(css.includes('8.5cqi,4.5rem)!important'));assert(css.includes('overflow-wrap:break-word'));
});
