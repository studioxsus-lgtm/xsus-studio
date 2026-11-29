import {rankCreative} from './creative-ranking.mjs';
export function masterpieceReview(variants){
 const ranking=rankCreative(variants);
 const entries=ranking.map(r=>{
 const missing=['harmony','smallScale','contrast'].filter(k=>!Number.isFinite(r.components?.[k]));
 const weak=Object.entries(r.components??{}).filter(([,v])=>Number.isFinite(v)&&v<.6).map(([k])=>k);
 return {index:r.index,score:r.score,status:!r.eligible?'review_required':missing.length||weak.length||r.score<80?'refinement_recommended':'measured_quality_pass',missing,weak,reasons:r.reasons};
 });
 return {version:'6.0.0',method:'measured-heuristic',recommendedIndex:entries.find(e=>e.status==='measured_quality_pass')?.index??ranking.find(r=>r.eligible)?.index??null,entries};
}
