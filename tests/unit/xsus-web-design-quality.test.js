// @vitest-environment jsdom
import {it,expect} from 'vitest';
import {checkedQualityMeasurement,qualityOutcome} from '../../assets/js/xsus-web/workspace/quality-audit-view.mjs';
import {scoreDesignView,summarizeDesignQuality} from '../../assets/js/xsus-web/workspace/design-quality-score.mjs';
import {renderDesignQuality,designQualityRow,designQualityText} from '../../assets/js/xsus-web/workspace/design-quality-view.mjs';
const d={version:1,readingChecked:8,smallText:0,lineHeightChecked:8,tightLineHeight:0,measureChecked:4,wideLines:0,headingChecked:1,weakHeading:0,layoutPairs:3,overlapPairs:0,truncated:false};
const v={version:1,contrastChecked:10,contrastIssues:0,contrastUncertain:0,clippedText:0,targetsChecked:4,smallTargets:0,navigationChecks:1,navigationFailures:0,truncated:false};
const evidence=(width,x={})=>({type:'xsus-layout-v1',qualityVersion:1,ready:true,width,scrollWidth:width,errors:0,images:1,brokenImages:0,pendingImages:0,fields:1,unlabelledFields:0,controls:4,smallControls:0,mainCount:1,headingCount:1,design:d,visual:v,...x});
it('validates design receipt and does not invent a score for legacy or malformed measurements',()=>{
 const good=checkedQualityMeasurement(evidence(390),390);expect(scoreDesignView(good).score).toBe(100);expect(qualityOutcome(good).status).toBe('passed');
 expect(checkedQualityMeasurement(evidence(390,{design:{...d,smallText:9}}),390)).toBeNull();expect(checkedQualityMeasurement(evidence(390,{visual:undefined}),390)).toBeNull();
 const old=checkedQualityMeasurement(evidence(390,{design:undefined}),390);expect(qualityOutcome(old).status).toBe('passed');expect(scoreDesignView(old)).toBeNull();
});
it('website score uses lowest complete device view with localized findings; no unsupported certification',()=>{
 const rows=[['mobile',390],['tablet',768],['desktop',1280]].map(([device,width])=>({path:'index.html',device,width,evidence:checkedQualityMeasurement(evidence(width),width)}));
 rows[0].evidence=checkedQualityMeasurement(evidence(390,{visual:{...v,contrastIssues:1},design:{...d,smallText:4}}),390);
 const result={status:'complete',rows,total:3},summary=summarizeDesignQuality(result);expect(summary.score).toBe(84);expect(summary.targetMet).toBe(false);expect(summary.average).toBe(95);
 const root=document.createElement('section');
 for(const [lang,title,advice] of [['sq','Cilësia e dizajnit','Përmirëso kontrastin'],['fr','Qualité du design','Améliorez le contraste'],['en','Design quality','Improve confirmed low text contrast']]){
  document.documentElement.lang=lang;renderDesignQuality(document,root,result);expect(root.textContent).toContain(title);expect(root.textContent).toContain('84/100');expect(root.textContent).toContain(advice);expect(designQualityRow(document,rows[0].evidence).textContent).toContain('84/100');expect(designQualityText(document,result)).toContain('84/100');
 }
 renderDesignQuality(document,root,{status:'running',rows:rows.slice(0,1),total:3});expect(root.textContent).not.toContain('84/100');expect(designQualityText(document,{status:'running',rows:rows.slice(0,1),total:3})).toBeNull()
});
it('inconclusive contrast and failed critical layout cap the rating below target',()=>{
 const partial=scoreDesignView(checkedQualityMeasurement(evidence(390,{visual:{...v,contrastChecked:1,contrastUncertain:10}}),390));expect(partial.complete).toBe(false);expect(partial.score).toBeLessThan(85);
 const failed=scoreDesignView(checkedQualityMeasurement(evidence(390,{scrollWidth:600}),390));expect(failed.score).toBe(69);
});
it('V19.9 checks validated illustration evidence, localized defects, and the page quality gate',()=>{
 const m={scopedMediaChecked:1,scopedMediaHidden:0,scopedMediaCaption:0,scopedMediaCrop:0,scopedMediaOverlap:0,scopedMediaLimited:false};
 const good=checkedQualityMeasurement(evidence(390,{design:{...d,...m}}),390);
 expect(qualityOutcome(good).status).toBe('passed');expect(scoreDesignView(good).score).toBe(100);
 for(const key of ['scopedMediaHidden','scopedMediaCaption','scopedMediaCrop','scopedMediaOverlap']){
  const bad=checkedQualityMeasurement(evidence(390,{design:{...d,...m,[key]:1}}),390);
  expect(qualityOutcome(bad).issues).toContain('scoped_media_integrity');expect(scoreDesignView(bad).score).toBe(69);
  expect(checkedQualityMeasurement(evidence(390,{design:{...d,...m,[key]:2}}),390)).toBeNull();
 }
 document.documentElement.lang='sq';expect(designQualityRow(document,good).textContent).toContain('Ilustrime të kontrolluara sipas faqes: 1');
});
