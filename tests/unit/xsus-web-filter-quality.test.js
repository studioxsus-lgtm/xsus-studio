// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {checkedBehaviorPlan,checkedBehaviorMeasurement,qualityOutcome,checkQualityBatch,measurePrivatePage} from '../../assets/js/xsus-web/workspace/quality-audit-view.mjs';
import {createRegeneration} from '../../assets/js/xsus-web/workspace/regeneration.mjs';
import {createSourceEditor} from '../../assets/js/xsus-web/workspace/source-editor.mjs';
import {filterScript} from '../../assets/js/xsus-web/workspace/filter-preview-runtime.mjs';
const plan={version:2,calculators:0,filters:1,caseCount:7,sourceProblems:0,inconclusive:0};
const measure={type:'xsus-behavior-v2',behaviorVersion:2,caseCount:7,passed:7,failed:0,ready:true};
const layout={type:'xsus-layout-v1',qualityVersion:1,ready:true,width:390,scrollWidth:390,errors:0,images:0,brokenImages:0,pendingImages:0,fields:2,unlabelledFields:0,controls:2,smallControls:0,mainCount:1,headingCount:1};
const html='<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="form-action \'none\'"></head><body><main data-xs-filter="1"></main></body></html>';
const id='11111111-1111-4111-8111-111111111111',input={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
describe('filter functional audit',()=>{
 it('requires seven cases per intact filter and exact version-2 measurements',()=>{
  expect(checkedBehaviorPlan(plan)).toEqual(plan);expect(checkedBehaviorPlan({...plan,caseCount:0})).toBeNull();expect(checkedBehaviorPlan({...plan,filters:5})).toBeNull();
  expect(checkedBehaviorMeasurement({...measure,behaviorVersion:1},plan)).toBeNull();expect(checkedBehaviorMeasurement({...measure,passed:8},plan)).toBeNull();
  const valid=checkedBehaviorMeasurement(measure,plan);expect(qualityOutcome(layout,plan,valid).status).toBe('passed');expect(qualityOutcome(layout,plan,{caseCount:7,passed:6,failed:1}).issues).toContain('interactive_behavior_failed');
 });
 it('requires v2 contract on filter pages and rejects missing or v1 contract',()=>{
  const page={path:'index.html',html,behavior:plan},r={projectId:id,publicAccess:false,submissionsEnabled:false,sourceRevision:1,operationsRevision:0,expectedRelease:null,options:input,pages:[page]};
  expect(checkQualityBatch(r,id,input,['index.html'])[0].behavior).toEqual(plan);
  page.behavior={version:1,calculators:0,caseCount:0,sourceProblems:0,inconclusive:0};expect(()=>checkQualityBatch(r,id,input,['index.html'])).toThrow('Missing functional quality contract');
  delete page.behavior;expect(()=>checkQualityBatch(r,id,input,['index.html'])).toThrow('Missing functional quality contract');
 });
 it('only opaque expected iframe can pass v2, no pass from geometry alone',async()=>{
  document.body.innerHTML='<div id="surface"><div id="stage"></div></div>';const stage=document.getElementById('stage'),surface=document.getElementById('surface'),controller=new AbortController();
  const p=measurePrivatePage({document,stage,surface,html,device:{name:'mobile',width:390},signal:controller.signal,behavior:plan,timeoutMs:1000,settleMs:1});
  const frame=stage.querySelector('iframe'),send=(data,source=frame.contentWindow,origin='null')=>window.dispatchEvent(new MessageEvent('message',{source,origin,data}));
  send(layout);send(measure,window);send({...measure,caseCount:9});await new Promise(r=>setTimeout(r,5));expect(stage.querySelector('iframe')).toBe(frame);send(measure);expect((await p).behavior.passed).toBe(7);
 });
 it('repair allows only a known reserved filter script addition',async()=>{
  const files={'index.html':html};const editor=createSourceEditor(files),draft={files:{...files,'xs-filter.js':filterScript},reviewRequired:true,executable:false,contextualEditing:true,operations:[{kind:'repair-filter-runtime',path:'xs-filter.js'}],repairReport:{beforeCount:1,afterCount:0,fixes:[{path:'xs-filter.js',code:'repair-filter-runtime'}],method:'static',truncated:false}};
  expect((await createRegeneration({editor,propose:async()=>draft}).prepare('Check and repair website errors')).repairReport.fixes[0].path).toBe('xs-filter.js');
  await expect(createRegeneration({editor,propose:async()=>({...draft,files:{...files,'xs-filter.js':'evil()'}})}).prepare('Check and repair website errors')).rejects.toThrow('Invalid repair report');
 });
});
it('recognizes actual components rather than selector literals in the injected probe on plain pages',()=>{
 const plain=html.replace(' data-xs-filter="1"','').replace('</body>','<script>document.querySelector(\'[data-xs-calculator="1"]\'); document.querySelector(\'[data-xs-filter="1"]\');</script></body>');
 const page={path:'index.html',html:plain,behavior:{version:1,calculators:0,caseCount:0,sourceProblems:0,inconclusive:0}},r={projectId:id,publicAccess:false,submissionsEnabled:false,sourceRevision:1,operationsRevision:0,expectedRelease:null,options:input,pages:[page]};
 expect(checkQualityBatch(r,id,input,['index.html'])[0].behavior.caseCount).toBe(0);
});

it('requires all seven extra pagination cases and rejects missing pagination evidence',()=>{
 const extended={...plan,paginationCases:7,caseCount:14};expect(checkedBehaviorPlan(extended)).toEqual(extended);
 for(const invalid of [{...extended,caseCount:7},{...extended,paginationCases:6},{...extended,paginationCases:14}])expect(checkedBehaviorPlan(invalid)).toBeNull();
 const paginated=html.replace('</main>','<div class="xs-filter-pagination" data-xs-filter-page-size="2"></div></main>');
 const page={path:'index.html',html:paginated,behavior:extended},r={projectId:id,publicAccess:false,submissionsEnabled:false,sourceRevision:1,operationsRevision:0,expectedRelease:null,options:input,pages:[page]};
 expect(checkQualityBatch(r,id,input,['index.html'])[0].behavior).toEqual(extended);page.behavior=plan;expect(()=>checkQualityBatch(r,id,input,['index.html'])).toThrow('Missing pagination quality contract');
});
