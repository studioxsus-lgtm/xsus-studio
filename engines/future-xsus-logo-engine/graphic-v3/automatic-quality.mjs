import {rankCreative} from './creative-ranking.mjs';
import {criticalQualityReasons} from './critical-quality.mjs';
import {premiumGalleryGate} from './premium-gallery-gate.mjs';
import {fingerprint} from '../intelligence-v4/fingerprint.mjs';
import {compare} from '../intelligence-v4/signature.mjs';

// The score is a heuristic. A high score cannot override a failed measurement.
export function inspectVariant(variant){
 const q=variant?.quality,p=q?.pixel;
 if(!p||![p.coverage,p.centerOffset,p.edgeInk,p.width,p.height].every(Number.isFinite)||
    p.width<=0||p.height<=0||p.edgeInk<0||p.centerOffset<0||
    typeof q.visual?.acceptable!=='boolean'||typeof q.artistic?.smallScale!=='boolean')
  return {pass:false,score:null,reasons:['missing_measurements']};
 const [rank]=rankCreative([variant]);
 const reasons=new Set(criticalQualityReasons(q));
 if(!p.acceptable)reasons.add('invalid_raster');
 if(!q.visual.acceptable)reasons.add('visual_evidence_failed');
 if(!q.artistic.smallScale)reasons.add('small_scale_failure');
 if(q.artistic.scaleStable===false)reasons.add('unstable_raster_coverage');
 if(q.heuristics?.review?.includes('overlapping_text_bounds'))reasons.add('overlapping_text_bounds');
 if(q.design?.recommended===false)for(const issue of q.design.warnings??[])reasons.add(issue);
 if(!rank.eligible&&!reasons.size)reasons.add('not_eligible');
 if(!Number.isFinite(rank.score)||rank.score<70)reasons.add('low_quality_score');
 return {pass:!reasons.size,score:rank.score,reasons:[...reasons]};
}

export async function automaticQuality(variants,generate){
 if(!Array.isArray(variants)||!variants.length||variants.length>12)throw RangeError('gallery_budget');
 const result=variants.slice(),reports=result.map(inspectVariant);
 const initial=reports.map(r=>r.score);
 const signatures=new Map();
 function mark(v){
  if(!signatures.has(v))signatures.set(v,fingerprint(v.document).mark);
  return signatures.get(v);
 }
 let attempts=0,accepted=0;
 const rejected=()=>reports.flatMap((r,index)=>r.pass?[]:[{index,slot:result[index].document.creative.slot,...r}]);
 const pending=rejected().map(r=>r.index);
 // First give every failing slot a chance. Good variants remain untouched.
 const budget=Math.min(6,pending.length*2);
 while(pending.length&&attempts<budget){
  const index=pending.shift(),old=result[index];
  const slot=old.document.creative.slot;
  const next=await generate(slot,++attempts);
  if(!next){pending.push(index);continue}
  const review=inspectVariant(next);
  const c=next.document?.creative;
  if(!review.pass||c?.slot!==slot||c.name!==old.document.creative.name||
     c.seed!==old.document.creative.seed||c.brief!==old.document.creative.brief){
   pending.push(index);continue;
  }
  const trial=result.map((v,i)=>i===index?next:v);
  const premium=premiumGalleryGate(trial);
  if(premium?.acceptable===false||(premiumGalleryGate(result)&&!premium)||
    result.some((v,i)=>i!==index&&reports[i].pass&&compare(mark(v),mark(next)).near)){
   pending.push(index);continue;
  }
  result[index]=next;reports[index]=review;accepted++;
 }
 const failures=rejected();
 return {variants:result,report:{stage:'automatic_quality',acceptable:!failures.length,
  minimumScore:70,attempts,accepted,initial,scores:reports.map(r=>r.score),rejected:failures}};
}
