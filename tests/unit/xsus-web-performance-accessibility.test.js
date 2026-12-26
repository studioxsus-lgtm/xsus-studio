// @vitest-environment jsdom
import {it,expect} from 'vitest';
import {checkedAccessibility,checkedPerformance,summarizePerformanceAccessibility} from '../../assets/js/xsus-web/workspace/performance-accessibility-contract.mjs';
import {renderPerformanceAccessibility,performanceAccessibilityRow} from '../../assets/js/xsus-web/workspace/performance-accessibility-view.mjs';
import {checkedQualityMeasurement,qualityOutcome} from '../../assets/js/xsus-web/workspace/quality-audit-view.mjs';
const a={version:1,controls:8,unnamedControls:0,disabledControls:1,focusable:8,focusAvailable:false,focusChecked:0,focusFailures:0,indicatorChecked:0,indicatorMissing:0,indicatorUncertain:0,focusLimited:false,skipLink:true,skipTarget:true,duplicateIds:0,headingJumps:0,imagesWithoutAlt:0,reducedMotion:true,activeMotion:0};
const p={version:1,mode:'private-srcdoc',domReadyMs:15,loadMs:19,fontReadyMs:11,firstContentfulPaintMs:null,elements:89,imagePixels:140000,images:1};
const base={type:'xsus-layout-v1',qualityVersion:1,ready:true,width:390,scrollWidth:390,errors:0,images:1,brokenImages:0,pendingImages:0,fields:1,unlabelledFields:0,controls:2,smallControls:0,mainCount:1,headingCount:1};
it('rejects invalid counts, recognizes inactive sandbox focus as unmeasured, retains legacy quality receipts',()=>{
 expect(checkedAccessibility(a)).toEqual(a);expect(checkedAccessibility({...a,focusChecked:2})).toBeNull();expect(checkedAccessibility({...a,focusAvailable:true})).toBeNull();expect(checkedAccessibility({...a,skipLink:false})).toBeNull();expect(checkedAccessibility({...a,unknownText:'private text'})).not.toHaveProperty('unknownText');
 expect(checkedPerformance(p)).toEqual(p);expect(checkedPerformance({...p,loadMs:-1})).toBeNull();expect(checkedPerformance({...p,mode:'network'})).toBeNull();expect(checkedPerformance({...p,domReadyMs:25})).toBeNull();
 const old=checkedQualityMeasurement(base,390);expect(qualityOutcome(old).status).toBe('passed');expect(old).not.toHaveProperty('accessibility');
 const fresh=checkedQualityMeasurement({...base,accessibility:a,performance:p},390);expect(fresh.accessibility.focusAvailable).toBe(false);expect(fresh.performance.firstContentfulPaintMs).toBeNull();
 expect(checkedQualityMeasurement({...base,accessibility:{...a,focusFailures:9},performance:p},390)).toBeNull();
});
it('shows actual localized timing/skip counts, missing focus and no invented field speed',()=>{
 const rows=[{path:'index.html',device:'mobile',evidence:{accessibility:a,performance:p}},{path:'index.html',device:'tablet',evidence:{accessibility:a,performance:{...p,loadMs:25}}}];
 const result={status:'complete',rows,total:2},q=summarizePerformanceAccessibility(result);expect(q.performance.medianLoad).toBe(22);expect(q.performance.maxLoad).toBe(25);expect(q.performance.paintMeasured).toBe(0);expect(q.accessibility.skipTargets).toBe(2);expect(q.accessibility.focusUnavailable).toBe(2);expect(q.accessibility.complete).toBe(false);
 const root=document.createElement('section');document.documentElement.lang='sq';renderPerformanceAccessibility(document,root,result);expect(root.textContent).toContain('Performanca dhe aksesueshmëria');expect(root.textContent).toContain('22 ms');expect(root.textContent).toContain('Fokusi nuk matet në parapamje joaktive');expect(root.textContent).toContain('jo vonesa e rrjetit publik');expect(root.textContent).not.toContain('Nuk u gjetën probleme në kontrollet e matura');
 expect(performanceAccessibilityRow(document,rows[0].evidence).textContent).toContain('19 ms');
 renderPerformanceAccessibility(document,root,{status:'complete',rows:[{evidence:base}],total:1});expect(root.textContent).toContain('E pamatur')
});
it('reported accessible focus is based on measured active frame; missing outline and names remain findings',()=>{
 const active={...a,focusAvailable:true,focusChecked:8,indicatorChecked:8,indicatorMissing:1,unnamedControls:1};
 const q=summarizePerformanceAccessibility({status:'complete',rows:[{evidence:{accessibility:active,performance:p}}],total:1});expect(q.accessibility.indicatorMissing).toBe(1);expect(q.accessibility.unnamed).toBe(1);expect(q.accessibility.complete).toBe(true);
 document.documentElement.lang='en';const root=document.createElement('div');renderPerformanceAccessibility(document,root,{status:'complete',rows:[{evidence:{accessibility:active,performance:p}}],total:1});expect(root.textContent).toContain('Review the accessibility findings below');expect(root.textContent).not.toContain('No issues found');
});
