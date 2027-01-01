import {scoreDesignView,summarizeDesignQuality,checkedHitMeasurement,checkedScopedMedia,checkedReachability} from './design-quality-score.mjs?v=173';
// Evaluate a paired before/after run on identical saved-source and candidate
// previews, each using an empty operational snapshot and the same viewports.
export const measuredRepairKinds=Object.freeze(['overflow','clipping','targets','navigation','heading','small-text','line-height','long-lines','overlap','contrast','pointer']);
function defects(e){
 const v=e.visual,d=e.design;
 return {overflow:Number(e.scrollWidth>e.width+1),clipping:v.clippedText,targets:v.smallTargets,navigation:v.navigationFailures,heading:d.weakHeading,'small-text':d.smallText,'line-height':d.tightLineHeight,'long-lines':d.wideLines,overlap:d.overlapPairs,contrast:v.contrastIssues+v.contrastUncertain,pointer:v.hitBlocked??0};
}
const preserved=(a,b)=>a.images<=b.images&&a.fields<=b.fields&&a.controls<=b.controls&&a.mainCount===b.mainCount&&a.headingCount===b.headingCount&&a.visual.targetsChecked<=b.visual.targetsChecked&&a.visual.contrastChecked+a.visual.contrastUncertain<=b.visual.contrastChecked+b.visual.contrastUncertain&&a.design.headingChecked<=b.design.headingChecked&&a.design.readingChecked<=b.design.readingChecked&&a.design.lineHeightChecked<=b.design.lineHeightChecked&&a.errors>=b.errors&&a.brokenImages>=b.brokenImages&&a.unlabelledFields>=b.unlabelledFields&&a.smallControls>=b.smallControls&&a.visual.contrastIssues>=b.visual.contrastIssues;
export function compareDesignRepair(result,targets){
 if(!result||result.status!=='complete'||!Array.isArray(result.rows)||!Array.isArray(targets)||!targets.length||targets.some(t=>!t||!Array.isArray(t.kinds)||!t.kinds.length||t.kinds.some(k=>!measuredRepairKinds.includes(k))))return null;
 const rows=result.rows,beforeRows=rows.map(r=>({...r,evidence:r.baseline?.evidence}));
 const before=summarizeDesignQuality({...result,rows:beforeRows}),after=summarizeDesignQuality(result);
 if(!before?.completeRun||!after?.completeRun)return null;
 let improved=0,regressed=0;const pairs=[];
 for(const r of rows){
  const a=r.baseline?.evidence,b=r.evidence,x=scoreDesignView(a),y=scoreDesignView(b);
  if(!x||!y||!['passed','failed'].includes(r.baseline?.status)||a.design.truncated||b.design.truncated||a.visual.truncated||b.visual.truncated)return null;
  const aa=defects(a),bb=defects(b),ah=checkedHitMeasurement(a.visual),bh=checkedHitMeasurement(b.visual);
  // Refuse to treat missing or reduced measurement coverage as repair.
  const hitRegressed=!!ah&&(!bh||bh.hitChecked<ah.hitChecked||bh.hitChecked+bh.hitUncertain<ah.hitChecked+ah.hitUncertain||bh.hitScanLimited&&!ah.hitScanLimited);
  if(targets.some(t=>t.path===r.path&&t.kinds.includes('pointer'))&&(!ah||!bh))return null;
  // Failure counts and coverage are checked for every page, even pages outside
  // the repair targets. A score increase cannot hide a new functional error.
  const baselineBehavior=r.baseline?.behavior,afterBehavior=r.behavior;
  const functionsOk=(!baselineBehavior&&!afterBehavior)||(baselineBehavior&&afterBehavior&&baselineBehavior.version===afterBehavior.version&&baselineBehavior.caseCount===afterBehavior.caseCount&&afterBehavior.passed>=baselineBehavior.passed&&afterBehavior.failed===0&&afterBehavior.sourceProblems===0&&afterBehavior.inconclusive===0);
  const am=checkedScopedMedia(a.design),bm=checkedScopedMedia(b.design);
  const mediaRegressed=!!am&&(!bm||bm.scopedMediaChecked<am.scopedMediaChecked||bm.scopedMediaLimited&&!am.scopedMediaLimited||['scopedMediaHidden','scopedMediaCaption','scopedMediaCrop','scopedMediaOverlap'].some(k=>bm[k]>am[k]));
  const ar=checkedReachability(a.reachability),br=checkedReachability(b.reachability),reachRegressed=!!ar&&(!br||br.eligible<ar.eligible||br.checked<ar.checked||br.blocked>ar.blocked||br.limited&&!ar.limited)||Boolean(br?.blocked);
  const regress=reachRegressed||mediaRegressed||hitRegressed||Boolean(bh?.hitBlocked)||!preserved(a,b)||!functionsOk||y.score<x.score||y.contrastCoverage<x.contrastCoverage||y.lineCoverage<x.lineCoverage||measuredRepairKinds.some(k=>bb[k]>aa[k])||r.status!=='passed';
  if(regress)regressed++;if(y.score>x.score)improved++;
  pairs.push({path:r.path,a:aa,b:bb,scoreBefore:x.score,scoreAfter:y.score});
 }
 const findings=[];
 for(const {path,kinds} of targets){
  const local=pairs.filter(r=>r.path===path);if(local.length!==3)return null;
  for(const kind of kinds){const pre=local.reduce((n,r)=>n+r.a[kind],0),post=local.reduce((n,r)=>n+r.b[kind],0);findings.push({path,kind,before:pre,after:post,improved:pre>post});}
 }
 // No improvement -> no saving, even if the candidate is otherwise valid.
 // A partially improved design may be reviewed only with this result visible.
 return {version:1,verified:regressed===0&&improved>0&&findings.every(f=>f.improved),before:before.score,after:after.score,beforeAverage:before.average,afterAverage:after.average,improvedViews:improved,regressedViews:regressed,total:rows.length,targetMet:after.targetMet,findings};
}
// Plan only bounded fixes supported by the renderer. The original measurements
// are advisory; the candidate's independent paired run makes the save decision.
export function suggestDesignRepairs(rows){
 if(!Array.isArray(rows))return [];
 const targets=[];
 for(const path of [...new Set(rows.map(r=>r.path))]){
  const local=rows.filter(r=>r.path===path);if(local.length!==3||new Set(local.map(r=>r.device)).size!==3)continue;
  const scores=local.map(r=>scoreDesignView(r.evidence));if(scores.some(x=>!x))continue;
  const kinds=new Set();
  for(let i=0;i<local.length;i++){
   const score=scores[i],codes=new Set(score.findings.map(f=>f.code));
   for(const [code,kind] of [['overflow','overflow'],['clipping','clipping'],['target_size','targets'],['navigation','navigation']])if(codes.has(code))kinds.add(kind);
   if(local[i].evidence?.visual?.repairableHits>0)kinds.add('pointer');
   if(!score.targetMet&&(!score.hit?.hitBlocked||score.rawScore<score.target)){
    for(const [code,kind] of [['weak_heading','heading'],['small_text','small-text'],['line_height','line-height'],['long_lines','long-lines'],['overlap','overlap']])if(codes.has(code))kinds.add(kind);
    if(codes.has('contrast')||codes.has('uncertain_contrast')&&score.contrastCoverage<85)kinds.add('contrast');
   }
  }
  if(kinds.size)targets.push({path,kinds:measuredRepairKinds.filter(k=>kinds.has(k))});
 }
 return targets
}
