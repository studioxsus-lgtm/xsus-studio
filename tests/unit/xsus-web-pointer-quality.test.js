import {describe,it,expect} from 'vitest';
import {checkedQualityMeasurement,qualityOutcome} from '../../assets/js/xsus-web/workspace/quality-audit-view.mjs';
import {scoreDesignView} from '../../assets/js/xsus-web/workspace/design-quality-score.mjs';
import {suggestDesignRepairs,compareDesignRepair} from '../../assets/js/xsus-web/workspace/design-repair-verification.mjs';
const d={version:1,readingChecked:8,smallText:0,lineHeightChecked:8,tightLineHeight:0,measureChecked:4,wideLines:0,headingChecked:1,weakHeading:0,layoutPairs:3,overlapPairs:0,truncated:false};
const v={version:1,contrastChecked:10,contrastIssues:0,contrastUncertain:0,clippedText:0,targetsChecked:4,smallTargets:0,navigationChecks:1,navigationFailures:0,truncated:false};
const hits=(blocked=0,repairable=blocked)=>({hitChecked:5,hitBlocked:blocked,hitUncertain:3,repairableHits:repairable,hitScanLimited:false});
const raw=(width,hit)=>({type:'xsus-layout-v1',qualityVersion:1,ready:true,width,scrollWidth:width,errors:0,images:1,brokenImages:0,pendingImages:0,fields:1,unlabelledFields:0,controls:4,smallControls:0,mainCount:1,headingCount:1,visual:{...v,...hit},design:d});
const targets=[{path:'index.html',kinds:['pointer']}];
function result(){return {status:'complete',total:3,rows:[['mobile',390],['tablet',768],['desktop',1280]].map(([device,width])=>({path:'index.html',width,device,...qualityOutcome(checkedQualityMeasurement(raw(width,hits()),width)),baseline:qualityOutcome(checkedQualityMeasurement(raw(width,hits(1)),width))}))}}
describe('V12.7 pointer evidence',()=>{
 it('passes validated counters through into the real quality and lowest-view score',()=>{
  const e=checkedQualityMeasurement(raw(390,hits(1)),390);expect(e.visual.hitBlocked).toBe(1);expect(qualityOutcome(e).issues).toContain('blocked_target');expect(scoreDesignView(e).score).toBe(69);
  expect(qualityOutcome(checkedQualityMeasurement(raw(390,hits()),390)).status).toBe('passed');
  expect(checkedQualityMeasurement(raw(390,{hitChecked:3}),390)).toBeNull();
  expect(checkedQualityMeasurement(raw(390,{...hits(),repairableHits:1}),390)).toBeNull();
  expect(checkedQualityMeasurement(raw(390,{}),390).visual.hitChecked).toBeUndefined();
 });
 it('suggests only known repairs and blocks false paired proof',()=>{
  const r=result();expect(compareDesignRepair(r,targets).verified).toBe(true);
  expect(suggestDesignRepairs(r.rows.map(x=>({...x,evidence:x.baseline.evidence})))).toEqual(targets);
  r.rows[0].evidence=checkedQualityMeasurement(raw(390,hits(1,0)),390);expect(suggestDesignRepairs(r.rows)).toEqual([]);expect(compareDesignRepair(r,targets).verified).toBe(false);
 });
});
