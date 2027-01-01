import test from 'node:test';import assert from 'node:assert/strict';
import {checkedDesignMeasurement,scoreDesignView,summarizeDesignQuality} from '../design-quality-score.mjs';
import {privateLayoutScript} from '../publication-quality.mjs';
const d={version:1,readingChecked:12,smallText:0,lineHeightChecked:12,tightLineHeight:0,measureChecked:6,wideLines:0,headingChecked:1,weakHeading:0,layoutPairs:4,overlapPairs:0,truncated:false};
const v={version:1,contrastChecked:20,contrastIssues:0,contrastUncertain:0,clippedText:0,targetsChecked:6,smallTargets:0,navigationChecks:1,navigationFailures:0,truncated:false};
const ev=(width=390,x={})=>({ready:true,width,scrollWidth:width,errors:0,images:1,brokenImages:0,pendingImages:0,fields:1,unlabelledFields:0,controls:6,smallControls:0,mainCount:1,headingCount:1,visual:v,design:d,...x});
test('rubric measures high quality without confusing an absent receipt with success',()=>{
 const s=scoreDesignView(ev());assert.equal(s.score,100);assert(s.complete&&s.targetMet);assert.equal(s.categories.reduce((n,c)=>n+c.points,0),100);assert.equal(s.findings.length,0);
 assert.equal(scoreDesignView({...ev(),design:undefined}),null);assert.equal(scoreDesignView(ev(390,{pendingImages:1})),null);assert.equal(scoreDesignView(ev(390,{ready:false})),null);assert.match(privateLayoutScript,/readingChecked/);
});
test('measurable typography, composition, contrast and controls lower the score with real reasons',()=>{
 const s=scoreDesignView(ev(390,{scrollWidth:700,smallControls:3,design:{...d,smallText:7,tightLineHeight:9,wideLines:3,weakHeading:1,overlapPairs:2},visual:{...v,contrastIssues:8,smallTargets:4,clippedText:2,navigationFailures:1}}));
 assert(s.score<69);assert(!s.targetMet);assert(s.complete);for(const code of ['overflow','clipping','overlap','small_text','line_height','weak_heading','long_lines','contrast','target_size','navigation'])assert(s.findings.some(f=>f.code===code),code);
 assert.equal(scoreDesignView(ev(390,{scrollWidth:400})).score,69);assert.equal(scoreDesignView(ev(390,{visual:{...v,contrastIssues:1}})).score,84);
});
test('uncertain or truncated measurements cannot meet the target; no arbitrary image requirement',()=>{
 const s=scoreDesignView(ev(390,{visual:{...v,contrastChecked:1,contrastUncertain:25}}));assert(!s.complete&&!s.targetMet&&s.score<=84);assert.equal(s.contrastCoverage,4);
 assert.equal(scoreDesignView(ev(390,{design:{...d,truncated:true}})).cap,84);
 assert.equal(scoreDesignView(ev(390,{design:{...d,headingChecked:0}})).targetMet,false);
 const noMedia=scoreDesignView(ev(390,{images:0,fields:0,controls:0,visual:{...v,targetsChecked:0,navigationChecks:0}}));assert.equal(noMedia.score,100);assert.equal(noMedia.categories.find(c=>c.key==='interaction').points,null);
});
test('rejects malformed or forged counters and ignores unknown content',()=>{
 for(const a of [{...d,smallText:13},{...d,headingChecked:2},{...d,layoutPairs:1001},{...d,wideLines:-1},{...d,truncated:'false'}])assert.equal(checkedDesignMeasurement(a),null);
 assert.equal(checkedDesignMeasurement({...d,privateText:'secret'}).privateText,undefined);assert.equal(scoreDesignView(ev(390,{visual:{...v,contrastIssues:21}})),null);
});
test('website grade is lowest complete view, never average-only or an incomplete batch',()=>{
 const rows=[['mobile',390],['tablet',768],['desktop',1280]].map(([device,width])=>({path:'index.html',device,width,evidence:ev(width)}));
 rows[0].evidence=ev(390,{visual:{...v,contrastIssues:1}});
 const r=summarizeDesignQuality({status:'complete',rows,total:3});assert.equal(r.score,84);assert.equal(r.average,95);assert(!r.targetMet);assert(r.completeRun);
 const partial=summarizeDesignQuality({status:'running',rows:rows.slice(0,2),total:3});assert.equal(partial.score,null);assert(!partial.completeRun);
 const dup=summarizeDesignQuality({status:'complete',rows:[rows[0],rows[0],rows[2]],total:3});assert.equal(dup.score,null);
 const absent=summarizeDesignQuality({status:'complete',rows:rows.map(x=>({...x,evidence:undefined})),total:3});assert.equal(absent,null);
});
test('V20.5 below-fold obstruction is a critical defect; bounded uncertain coverage cannot masquerade as success',()=>{
 const r={version:1,eligible:4,scanned:4,checked:4,blocked:0,uncertain:0,scopeLimited:false,limited:false};
 assert.equal(scoreDesignView(ev(390,{reachability:r})).score,100);
 const bad=scoreDesignView(ev(390,{reachability:{...r,blocked:1}}));assert.equal(bad.score,69);assert(!bad.targetMet);assert(bad.findings.some(f=>f.code==='deep_blocked_target'));
 const incomplete=scoreDesignView(ev(390,{reachability:{...r,checked:2,uncertain:2}}));assert(!incomplete.complete&&incomplete.score<=84);
 const limited=scoreDesignView(ev(390,{reachability:{...r,eligible:49,scanned:48,checked:48,limited:true}}));assert(!limited.complete&&limited.score<=84);
 for(const invalid of [{...r,blocked:5},{...r,checked:3},{...r,eligible:5},{...r,limited:true}])assert.equal(scoreDesignView(ev(390,{reachability:invalid})),null);
 assert.equal(scoreDesignView(ev()).score,100);assert.match(privateLayoutScript,/reachabilityMeasure/);
});
