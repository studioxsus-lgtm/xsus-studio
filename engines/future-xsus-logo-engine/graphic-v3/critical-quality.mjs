export function criticalQualityReasons(q){
 const p=q.pixel;
 if(!p)return ['missing_measurements'];
 const reasons=[];
 if(p.edgeInk>0)reasons.push('edge_contact');
 if(p.coverage<.025||p.coverage>.85)reasons.push('invalid_ink_coverage');
 if(p.centerOffset>.22)reasons.push('off_center_ink');
 if(q.fidelity?.acceptable===false)reasons.push('brief_fidelity_failed');
 return reasons;
}
