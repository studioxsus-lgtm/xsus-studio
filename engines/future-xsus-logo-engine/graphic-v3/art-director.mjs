import {masterpieceReview} from './masterpiece-review.mjs';
const advice={balance:'adjust_optical_center',coverage:'adjust_ink_occupancy',edges:'increase_safe_margin',contrast:'review_palette_legibility',layout:'review_lockup_spacing',harmony:'refine_geometric_harmony',smallScale:'simplify_small_scale_details',scaleConsistency:'review_scale_consistency',contourEconomy:'review_contour_complexity'};
export function designCritique(variants){
 const review=masterpieceReview(variants);
 return {...review,entries:review.entries.map(e=>({...e,actions:[...new Set([...e.weak.map(k=>advice[k]).filter(Boolean),...e.missing.map(k=>'measure_'+k),...e.reasons.map(k=>'review_'+k)])]}))};
}
export function artDirectionRequested(prompt){
 return /premium|minimalist|minimaliste|luksoz|profesional|professional|professionnel/iu.test(prompt);
}
export async function directArt(variants,regenerate,{budget=3}={}){
 const result=[...variants];let attempts=0,accepted=0;
 const order=designCritique(variants).entries.filter(e=>e.status!=='measured_quality_pass').reverse();
 const level=e=>e.status==='measured_quality_pass'?2:e.status==='refinement_recommended'?1:0;
 for(const e of order){
 if(attempts>=Math.min(3,Math.max(0,budget)))break;
 const replacement=await regenerate(e.index,++attempts);
 if(!replacement)continue;
 const family=replacement.document?.creative?.architecture;
 if((family?.startsWith('synthesis-art-')||family?.startsWith('interlaced-'))&&result.some((v,i)=>i!==e.index&&v.document?.creative?.architecture===family))continue;
 const b=designCritique([replacement]).entries[0];
 if(level(b)===0)continue;
 if(e.missing.some(k=>!b.missing.includes(k))||level(b)>level(e)||((b.score??-1)>=(e.score??-1)+3)){
 if(level(b)>=level(e)&&b.missing.every(k=>e.missing.includes(k))&&b.weak.every(k=>e.weak.includes(k))&&(b.score??-1)>=(e.score??-1)){result[e.index]=replacement;accepted++;}
 }
 }
 return {variants:result,attempts,accepted};
}
