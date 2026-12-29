import {originalHeroes,originalCards,originalNavs,legacyOriginalHeroes,legacyOriginalNavs,legacyOriginalCards,familyVisualVocabulary} from './original-visual-axes.mjs';
// V7 phase 2: bounded, compatible composition search. No business content,
// capability, theme, user data or external assets are generated here.
import {createHash} from 'node:crypto';
import {axisSimilarity,estimateRestaurantSimilarity,estimateSectorSimilarity,similarityThreshold} from './similarity-metric.mjs';
export const diversityKeys=Object.freeze(['hero','type','cards','nav','motif']);
const groups={
 'fine-dining':[['poster','rail','panorama','gallery-wall','split-left'],['serif','sans'],['lines','editorial','tiles'],['masthead','compact'],['orbital','frames','grain','arches']],
 'family-dining':[['split-right','split-left','panorama','gallery-wall','feature-strip'],['round','sans','serif'],['tiles','lines','editorial'],['masthead','compact'],['arches','frames','grain','orbital']],
 'quick-service':[['feature-strip','rail','split-left','split-right','panorama'],['sans','round'],['tiles','lines','editorial'],['compact','masthead'],['momentum','structure','frames','grain']],
 'neighborhood-bistro':[['rail','split-left','gallery-wall','panorama','poster'],['serif','round','sans'],['editorial','lines','tiles'],['compact','masthead'],['grain','frames','arches','orbital']],
 'restaurant-general':[['split-left','split-right','rail','poster','panorama','gallery-wall','feature-strip'],['round','serif','sans'],['lines','tiles','editorial'],['masthead','compact'],['frames','grain','arches','orbital','structure','momentum']]
};
const allowed=[
 ['poster','split-left','split-right','feature-strip','compact','panorama','gallery-wall','rail','inherit',...originalHeroes],
 ['serif','sans','round','mono','inherit'],['lines','tiles','editorial','inherit',...originalCards],['masthead','compact','inherit',...originalNavs],
 ['orbital','arches','frames','circuit','structure','momentum','none','wheels','gauges','grain','petals','shine','blueprint','waves']
];
export function validVisualAxes(a){return Array.isArray(a)&&a.length===5&&a.every((v,i)=>allowed[i].includes(v))}
export function diversityFamily(id){return Object.hasOwn(groups,id)?'restaurant':typeof id==='string'&&/^[a-z][a-z-]{1,39}$/.test(id)&&id!=='custom-positioning'?id:null}
export function designAxes(p){return diversityKeys.map(k=>p[k])}
export function actualVisualIdentity(files){
 const html=files?.['index.html'];if(typeof html!=='string')return null;
 const cls=/<body\b[^>]*\bclass="([^"]*)"/i.exec(html)?.[1]?.split(/\s+/)??[];
 const id=cls.find(c=>c.startsWith('xs-creative-identity-'))?.slice(21);
 const family=diversityFamily(id),axes=diversityKeys.map(k=>cls.find(c=>c.startsWith('xs-creative-'+k+'-'))?.slice(('xs-creative-'+k+'-').length));
 return family&&validVisualAxes(axes)?{family,axes}:null;
}
function options(base){
 if(Object.hasOwn(groups,base.id)){
  // Cohesive new whole-page grammar. 12 hero arrangements, distinct menu
  // geometries and real navigations; reserve motifs only as a final accent.
  const legacy=groups[base.id];return [legacyOriginalHeroes,legacy[1],legacyOriginalCards,legacyOriginalNavs,[legacy[4][0]]];
 }
 // Other grounded sectors vary composition while retaining their characteristic
 // type and motif; the initial restaurant benchmark has a wider palette.
 if(!diversityFamily(base.id))return null;
 // Use the same tested composition grammar for any recognized family.
 // Preserve a compatible typographic family, but allow real serif/sans/
 // rounded contrasts when suitable. Avoid playful rounded type by
 // default in legal, medical and industrial categories.
 const serious=/^(?:legal-advisory|health-practice|professional-general|construction|architecture-craft|technology-product|technology-retail|automotive-workshop)$/;
 const types=serious.test(base.id)?[...new Set([base.type,'serif','sans'])]:[...new Set([base.type,'serif','sans','round'])].filter(t=>t!=='inherit');
 const {heroes,navs}=familyVisualVocabulary(base.id);
 return [heroes,types,legacyOriginalCards,navs,[base.motif==='inherit'?'frames':base.motif]];
}
export function designCandidates(base){
 const values=options(base);if(!values||!validVisualAxes(designAxes(base)))return [];
 let rows=[[]];for(const choices of values)rows=rows.flatMap(row=>choices.map(v=>[...row,v]));
 return rows.filter(validVisualAxes);
}
const distance=(a,b)=>100-axisSimilarity(a,b);
export function chooseDiverseAxes(base,{seed='',history=[]}={}){
 const candidates=designCandidates(base);if(!candidates.length)return designAxes(base);
 const specialized=familyVisualVocabulary(diversityFamily(base.id)).specific.length>0;
 const prior=history.filter(validVisualAxes),used=new Set(prior.map(x=>x.join('|'))),original=!!diversityFamily(base.id)&&candidates.some(a=>originalHeroes.includes(a[0]));
 const silhouette=a=>[a[0],a[3]].join('|'),homeIdentity=a=>[a[0],a[3],a[1]].join('|'),usedSilhouettes=new Set(prior.map(silhouette)),usedHomes=new Set(prior.map(homeIdentity)),heroType=a=>a[0]+'|'+a[1],usedHeroTypes=new Set(prior.map(heroType));
 // Prioritize never-used designs, then structural separation from the nearest
 // earlier project, then total separation. A stable hash breaks equal ranks;
 // it does not depend on translations, copy, colors, or private account IDs.
 let best=null,rank=null;
 for(const axes of candidates){
  const key=axes.join('|'),distances=prior.map(p=>distance(axes,p));
  const predicted=original?prior.map(p=>specialized?estimateSectorSimilarity(axes,p):estimateRestaurantSimilarity(axes,p)):[];
  // Minimize the number of likely close pairs first; then the nearest
  // likely match and average similarity. Color and motif cannot buy an
  // otherwise duplicate layout. Re-evaluation uses actual saved profiles.
  const risk=original?[-predicted.filter(x=>x>=similarityThreshold).length,predicted.length?-Math.max(...predicted):0,-predicted.reduce((a,b)=>a+b,0)]:[];
  const coverage=original?[usedHomes.has(homeIdentity(axes))?0:1,usedSilhouettes.has(silhouette(axes))?0:1]:[];
  const uniqueHeroType=usedHeroTypes.has(heroType(axes))?0:1,uniqueSilhouette=usedSilhouettes.has(silhouette(axes))?0:1;
  const score=[used.has(key)?0:1,...(specialized?[uniqueHeroType&&uniqueSilhouette?1:0,risk[0],uniqueHeroType,...coverage,...risk.slice(1)]:[...coverage,...risk]),distances.length?Math.min(...distances):100,distances.reduce((a,b)=>a+b,0),createHash('sha256').update(String(seed)+'\0'+key).digest().readUInt32BE(0)];
  if(!rank||score.some((v,i)=>v>rank[i]&&score.slice(0,i).every((x,j)=>x===rank[j]))){best=axes;rank=score}
 }
 return best;
}
