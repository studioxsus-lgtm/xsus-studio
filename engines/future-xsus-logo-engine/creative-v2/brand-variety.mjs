import {brandGeometry} from './brand-geometry.mjs';
import {inks} from './intent.mjs';
import {random} from './procedural.mjs';
import {diningFamilies,diningRequest} from './dining-symbols.mjs';
import {instructions,clauses} from './brief-language.mjs';
import {sculptedDirections} from './sculpted-direction.mjs';

// A local permutation makes a saved slot reproducible without storing other brands.
function shuffled(items,seed){
 const rng=random(seed),order=[...items];
 for(let i=order.length-1;i>0;i--){
  const j=Math.floor(rng()*(i+1));
  [order[i],order[j]]=[order[j],order[i]];
 }
 return order;
}
export function brandVariety(concept,intent,name,prompt){
 const {directions,domain}=concept;
 const unchanged={directions,offset:0};
 if(intent.explicit||intent.glyphs||intent.family||intent.required.length||
    intent.open||intent.mirror||intent.negative||intent.avoidFragments||
    intent.forbidden.some(k=>!Object.hasOwn(inks,k))||directions.some(d=>sculptedDirections.includes(d)))return unchanged;
 const text=clauses(instructions(prompt,name)).wanted;
 const dining=/\b(?:restaurants?|restorant(?:in|it|i|e|et)?|bistro|pizzeria|trattoria)\b/i.test(text);
 if(domain==='general'&&!dining&&!intent.profile)return unchanged;
 const seed=brandGeometry(name).seed;
 // Preserve explicit semantic priorities while varying the rest of the gallery.
 const pinned=intent.traits.mood.length||/innovation|inovacion|trust|growth|libert|intelligen|inteligjen|precision|précision|speed|security|siguri|vitesse|saktësi|connection|connectivit|lidhje|croissance|rritje/i.test(text);
 const offset=pinned||intent.traits.style.length?0:seed%12;
 const requested=dining&&diningRequest(text);
 if(requested)return {directions:[requested],offset};
 if(intent.selected)return unchanged;
 if(dining&&!pinned)return {directions:shuffled(diningFamilies,seed),offset};
 if(!directions.length&&intent.profile&&!pinned&&!intent.traits.style.length){
  // Use established sector-compatible options in the general architecture path.
  return {directions,offset,shuffleGeneral:items=>shuffled(items.filter(k=>k!=='crown'),seed)};
 }
 return {directions:pinned?[...directions.slice(0,1),...shuffled(directions.slice(1),seed)]:shuffled(directions,seed),offset};
}
