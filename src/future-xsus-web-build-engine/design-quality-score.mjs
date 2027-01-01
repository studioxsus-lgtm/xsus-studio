// V7.15: deterministic scoring from checked measurements of one actual viewport.
// Shared verbatim with the Studio client; no rating is inferred from a missing
// receipt. This rubric assesses measurable presentation quality, not artistic
// taste, originality, WCAG certification, or backend functionality.
export const designTarget=85;
const count=(n,max=1000)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
// Optional extension keeps older receipts readable. A partial or implausible
// new measurement is rejected instead of being interpreted as a pass.
export const hitFields=['hitChecked','hitBlocked','hitUncertain','repairableHits','hitScanLimited'];
export function checkedHitMeasurement(v){
 if(!v||!hitFields.some(k=>Object.hasOwn(v,k)))return null;
 if(!['hitChecked','hitBlocked','hitUncertain','repairableHits'].every(k=>count(v[k],400))||typeof v.hitScanLimited!=='boolean'||v.hitChecked+v.hitUncertain>400||v.hitBlocked>v.hitChecked||v.repairableHits>v.hitBlocked)return null;
 return Object.fromEntries(hitFields.map(k=>[k,v[k]]));
}
export function checkedReachability(raw){
 if(!raw||raw.version!==1||typeof raw.limited!=='boolean'||typeof raw.scopeLimited!=='boolean'||!count(raw.eligible,400)||!['scanned','checked','blocked','uncertain'].every(k=>count(raw[k],48))||raw.scanned!==Math.min(raw.eligible,48)||raw.limited!==(raw.scopeLimited||raw.eligible>48)||raw.checked+raw.uncertain!==raw.scanned||raw.blocked>raw.checked)return null;
 return {version:1,eligible:raw.eligible,scanned:raw.scanned,checked:raw.checked,blocked:raw.blocked,uncertain:raw.uncertain,scopeLimited:raw.scopeLimited,limited:raw.limited};
}
export const scopedMediaFields=['scopedMediaChecked','scopedMediaHidden','scopedMediaCaption','scopedMediaCrop','scopedMediaOverlap','scopedMediaLimited'];
export function checkedScopedMedia(raw){
 if(!raw||!scopedMediaFields.some(k=>Object.hasOwn(raw,k)))return null;
 const n=raw.scopedMediaChecked;
 if(!count(n,12)||!n||typeof raw.scopedMediaLimited!=='boolean'||raw.scopedMediaLimited&&n!==12||scopedMediaFields.slice(1,5).some(k=>!count(raw[k],n)))return null;
 return Object.fromEntries(scopedMediaFields.map(k=>[k,raw[k]]));
}
export function checkedDesignMeasurement(raw){
 const keys=['readingChecked','smallText','lineHeightChecked','tightLineHeight','measureChecked','wideLines','headingChecked','weakHeading','layoutPairs','overlapPairs'];
 if(!raw||raw.version!==1||typeof raw.truncated!=='boolean'||keys.some(k=>!count(raw[k]))||raw.smallText>raw.readingChecked||raw.lineHeightChecked>raw.readingChecked||raw.tightLineHeight>raw.lineHeightChecked||raw.measureChecked>raw.readingChecked||raw.wideLines>raw.measureChecked||raw.headingChecked>1||raw.weakHeading>raw.headingChecked||raw.overlapPairs>raw.layoutPairs)return null;
 const media=checkedScopedMedia(raw);if(scopedMediaFields.some(k=>Object.hasOwn(raw,k))&&!media)return null;
 return {version:1,...Object.fromEntries(keys.map(k=>[k,raw[k]])),truncated:raw.truncated,...(media??{})}
}
const clamp=v=>Math.max(0,Math.min(1,v));
const ratio=(checked,fail)=>checked?clamp((checked-fail)/checked):null;
const boolean=v=>v?1:0;
const category=(key,weight,criteria)=>{
 const applicable=criteria.filter(([_,v])=>v!==null),total=applicable.reduce((n,[w])=>n+w,0);
 return {key,weight,points:total?Math.round(weight*applicable.reduce((n,[w,v])=>n+w*clamp(v),0)/total):null}
};
export function scoreDesignView(evidence){
 const d=checkedDesignMeasurement(evidence?.design),v=evidence?.visual;
 if(!evidence?.ready||!d||!v||v.version!==1||evidence.pendingImages)return null;
 // Only valid bounded measurements accepted; all counters are checked again
 // here because the engine can also score stored/local browser evidence.
 const fields=['width','scrollWidth','errors','images','brokenImages','pendingImages','fields','unlabelledFields','controls','smallControls','mainCount','headingCount'];
 const visualFields=['contrastChecked','contrastIssues','contrastUncertain','clippedText','targetsChecked','smallTargets','navigationChecks','navigationFailures'];
 if(fields.some(k=>!count(evidence[k],100000))||visualFields.some(k=>!count(v[k],100000))||typeof v.truncated!=='boolean'||evidence.width<1||evidence.scrollWidth<evidence.width||evidence.errors>1000||evidence.brokenImages>evidence.images||evidence.unlabelledFields>evidence.fields||evidence.smallControls>evidence.controls||v.contrastChecked+v.contrastUncertain>2000||v.contrastIssues>v.contrastChecked||v.smallTargets>v.targetsChecked||v.navigationFailures>v.navigationChecks)return null;
 const media=checkedScopedMedia(d),mediaDefects=media?media.scopedMediaHidden+media.scopedMediaCaption+media.scopedMediaCrop+media.scopedMediaOverlap:0;
 const hit=checkedHitMeasurement(v);if(hitFields.some(k=>Object.hasOwn(v,k))&&!hit)return null;
 const reach=checkedReachability(evidence.reachability);if(evidence.reachability!==undefined&&!reach)return null;
 const contrastTotal=v.contrastChecked+v.contrastUncertain,contrastCoverage=contrastTotal?Math.round(100*v.contrastChecked/contrastTotal):0;
 const lineCoverage=d.readingChecked?Math.round(100*d.lineHeightChecked/d.readingChecked):100;
 const categories=[
  category('layout',30,[[15,boolean(evidence.scrollWidth<=evidence.width+1)],[7,boolean(v.clippedText===0)],[8,ratio(d.layoutPairs,d.overlapPairs)]]),
  category('typography',25,[[9,ratio(d.readingChecked,d.smallText)],[6,ratio(d.lineHeightChecked,d.tightLineHeight)],[4,ratio(d.measureChecked,d.wideLines)],[6,d.headingChecked?boolean(!d.weakHeading):0]]),
  // Uncertain contrast contributes no affirmative points; do not pretend
  // image/gradient backgrounds were measured by the opaque-color probe.
  category('contrast',20,[[20,contrastTotal?(v.contrastChecked-v.contrastIssues)/contrastTotal:0]]),
  category('interaction',15,[[8,ratio(v.targetsChecked,v.smallTargets)],[4,ratio(evidence.fields,evidence.unlabelledFields)],[3,ratio(v.navigationChecks,v.navigationFailures)]]),
  category('integrity',10,[[5,boolean(evidence.mainCount===1&&evidence.headingCount===1)],[2,boolean(evidence.errors===0)],[3,ratio(evidence.images,evidence.brokenImages)]])
 ];
 const findings=[];
 const add=(code,n)=>{if(n)findings.push({code,count:n})};
 add('overflow',evidence.scrollWidth>evidence.width+1?1:0);add('clipping',v.clippedText);add('overlap',d.overlapPairs);add('small_text',d.smallText);add('line_height',d.tightLineHeight);add('long_lines',d.wideLines);add('weak_heading',d.weakHeading);add('missing_heading',d.headingChecked?0:1);add('contrast',v.contrastIssues);add('uncertain_contrast',v.contrastUncertain);add('target_size',v.smallTargets);add('unlabelled_fields',evidence.unlabelledFields);add('navigation',v.navigationFailures);add('broken_images',evidence.brokenImages);add('browser_errors',evidence.errors);add('semantic_structure',evidence.mainCount!==1||evidence.headingCount!==1?1:0);
 add('scoped_media_hidden',media?.scopedMediaHidden??0);add('scoped_media_caption',media?.scopedMediaCaption??0);add('scoped_media_crop',media?.scopedMediaCrop??0);add('scoped_media_overlap',media?.scopedMediaOverlap??0);add('scoped_media_limited',media?.scopedMediaLimited?1:0);
 add('blocked_target',hit?.hitBlocked??0);add('hit_scan_limited',hit?.hitScanLimited?1:0);
 add('deep_blocked_target',reach?.blocked??0);add('deep_scan_limited',reach?.limited?1:0);add('deep_unmeasured',reach?.uncertain??0);
 add('scan_limited',d.truncated||v.truncated?1:0);add('insufficient_contrast',contrastCoverage<50?1:0);add('insufficient_line_height',lineCoverage<50?1:0);
 const total=categories.reduce((n,c)=>n+(c.points===null?0:c.weight),0),earned=categories.reduce((n,c)=>n+(c.points??0),0);
 if(!total)return null;
 const provisional=Math.round(earned*100/total),complete=(!reach||!reach.limited&&(!reach.scanned||reach.checked/reach.scanned>=.8))&&!media?.scopedMediaLimited&&!d.truncated&&!v.truncated&&!hit?.hitScanLimited&&contrastCoverage>=50&&lineCoverage>=50&&d.headingChecked===1;
 const critical=Boolean(reach?.blocked||mediaDefects||hit?.hitBlocked||evidence.scrollWidth>evidence.width+1||v.clippedText||d.overlapPairs||v.navigationFailures||evidence.unlabelledFields||evidence.brokenImages||evidence.errors||evidence.mainCount!==1||evidence.headingCount!==1);
 const cap=critical?69:!complete||v.contrastIssues||evidence.smallControls?84:100;
 const score=Math.min(provisional,cap);
 return {version:1,target:designTarget,score,rawScore:provisional,cap,complete,targetMet:complete&&score>=designTarget,categories,contrastCoverage,lineCoverage,findings,...(media?{scopedMedia:media}:{}),...(hit?{hit}: {}),...(reach?{reachability:reach}:{})};
}
// Never report a complete website rating from a partial viewport run.
// Worst view is the conservative site score; average is additional context.
export function summarizeDesignQuality(result){
 const rows=Array.isArray(result?.rows)?result.rows:[],total=result?.total;
 if(!count(total,300)||total<1||rows.length>total)return null;
 const scores=rows.map(r=>scoreDesignView(r.evidence)),valid=scores.filter(Boolean);
 if(!valid.length)return null;
 const widths={mobile:390,tablet:768,desktop:1280},paths=new Set(rows.map(r=>r.path));
 const completeRun=result.status==='complete'&&rows.length===total&&valid.length===total&&paths.size*3===total&&new Set(rows.map(r=>r.path+'\0'+r.device)).size===total&&rows.every(r=>typeof r.path==='string'&&/^[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.html$/.test(r.path)&&Object.hasOwn(widths,r.device)&&widths[r.device]===r.width&&r.evidence.width>=r.width-40&&r.evidence.width<=r.width);
 const measuredReach=valid.filter(s=>s.reachability).map(s=>s.reachability);
 const reachability=measuredReach.length?{measuredViews:measuredReach.length,eligible:measuredReach.reduce((n,r)=>n+r.eligible,0),checked:measuredReach.reduce((n,r)=>n+r.checked,0),blocked:measuredReach.reduce((n,r)=>n+r.blocked,0),uncertain:measuredReach.reduce((n,r)=>n+r.uncertain,0),limitedViews:measuredReach.filter(r=>r.limited).length}:null;
 const min=Math.min(...valid.map(s=>s.score)),average=Math.round(valid.reduce((n,s)=>n+s.score,0)/valid.length);
 const complete=completeRun&&valid.every(s=>s.complete);
 return {version:1,target:designTarget,measured:valid.length,total,completeRun,complete,score:completeRun?min:null,average:completeRun?average:null,targetMet:complete&&valid.every(s=>s.targetMet),belowTarget:valid.filter(s=>!s.targetMet).length,...(reachability?{reachability}:{}),findings:([...new Set(valid.flatMap(s=>s.findings.map(f=>f.code)))])};
}
