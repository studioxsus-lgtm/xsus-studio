import {rankCreative} from './creative-ranking.mjs';
export function finalQualityGate(variants){
 const ranking=rankCreative(variants);
 const eligible=ranking.filter(r=>r.eligible);
 return {acceptable:eligible.length>0,eligibleCount:eligible.length,total:variants.length,recommendedIndex:eligible[0]?.index??null,requiresReview:ranking.filter(r=>!r.eligible).map(r=>({index:r.index,reasons:r.reasons}))};
}
