// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {checkedBehaviorPlan,checkedBehaviorMeasurement,qualityOutcome,checkQualityBatch,measurePrivatePage} from '../../assets/js/xsus-web/workspace/quality-audit-view.mjs';
import {createRegeneration} from '../../assets/js/xsus-web/workspace/regeneration.mjs';
import {tableSortScript} from '../../assets/js/xsus-web/workspace/table-sort-preview-runtime.mjs';
import {createSourceEditor} from '../../assets/js/xsus-web/workspace/source-editor.mjs';
const plan={version:3,calculators:1,filters:1,components:3,caseCount:23,sourceProblems:0,inconclusive:0};
const measure={type:'xsus-behavior-v3',behaviorVersion:3,caseCount:23,passed:23,failed:0,ready:true};
const layout={type:'xsus-layout-v1',qualityVersion:1,ready:true,width:390,scrollWidth:390,errors:0,images:0,brokenImages:0,pendingImages:0,fields:3,unlabelledFields:0,controls:2,smallControls:0,mainCount:1,headingCount:1};
const html='<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="form-action \'none\'"></head><body><main><section data-xs-component="faq"></section></main></body></html>';
const id='11111111-1111-4111-8111-111111111111',input={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
describe('component functional quality',()=>{
 it('requires v3 evidence and full counts',()=>{
  expect(checkedBehaviorPlan(plan)).toEqual(plan);expect(checkedBehaviorPlan({...plan,caseCount:22})).toBeNull();expect(checkedBehaviorPlan({...plan,components:7})).toBeNull();
  expect(checkedBehaviorMeasurement({...measure,behaviorVersion:2},plan)).toBeNull();expect(qualityOutcome(layout,plan,checkedBehaviorMeasurement(measure,plan)).status).toBe('passed');
  expect(qualityOutcome(layout,plan,{caseCount:23,passed:22,failed:1}).issues).toContain('interactive_behavior_failed');
 });
 it('requires components contract for actual component markup',()=>{
  const page={path:'index.html',html,behavior:plan},r={projectId:id,publicAccess:false,submissionsEnabled:false,sourceRevision:1,operationsRevision:0,expectedRelease:null,options:input,pages:[page]};
  expect(checkQualityBatch(r,id,input,['index.html'])[0].behavior).toEqual(plan);
  page.behavior={version:1,calculators:0,caseCount:0,sourceProblems:0,inconclusive:0};expect(()=>checkQualityBatch(r,id,input,['index.html'])).toThrow('Missing functional quality contract');
 });
 it('requires exact opaque preview message',async()=>{
  document.body.innerHTML='<div id="surface"><div id="stage"></div></div>';const stage=document.getElementById('stage'),surface=document.getElementById('surface'),controller=new AbortController();
  const p=measurePrivatePage({document,stage,surface,html,device:{name:'mobile',width:390},signal:controller.signal,behavior:plan,timeoutMs:1000,settleMs:1});
  const frame=stage.querySelector('iframe'),send=(data,source=frame.contentWindow,origin='null')=>window.dispatchEvent(new MessageEvent('message',{source,origin,data}));
  send(layout);send(measure,window);await new Promise(r=>setTimeout(r,5));expect(stage.querySelector('iframe')).toBe(frame);send(measure);expect((await p).behavior.passed).toBe(23);
 });
 it('accepts precise component proposal only on declared pages and CSS append',async()=>{
  const base={'index.html':html,'contact.html':html,'design.css':'body{color:black}','xs-brief.js':'// fixed'};
  const proposed={...base,'index.html':html.replace('faq','table'),'design.css':base['design.css']+'\n.component{color:red}'};
  const editor=createSourceEditor(base),build=files=>createRegeneration({editor,propose:async()=>({files,reviewRequired:true,executable:false,contextualEditing:true,operations:[{kind:'add-table-component',path:'index.html'}]})});
  const r=build(proposed);expect((await r.prepare('Comparison table')).operations[0].kind).toBe('add-table-component');expect(editor.snapshot().files).toEqual(base);expect(r.accept(0).snapshot().files).toEqual(proposed);
  for(const candidate of [{...proposed,'xs-brief.js':'evil()'},{...proposed,'contact.html':html.replace('faq','table')},{...proposed,'design.css':'body{color:red}'}])await expect(build(candidate).prepare('Comparison table')).rejects.toThrow('Invalid component edit proposal');
 });
});
it('accepts only bounded diagnostic codes from component probe',()=>{
 expect(checkedBehaviorMeasurement({...measure,passed:22,failed:1,componentFailures:['table-bounds']},plan).componentFailures).toEqual(['table-bounds']);
 expect(checkedBehaviorMeasurement({...measure,passed:22,failed:1,componentFailures:['unknown']},plan)).toBeNull();
 expect(checkedBehaviorMeasurement({...measure,componentFailures:['table-bounds']},plan)).toBeNull();
});
it('accepts a native selector proposal only on declared page, and validates choice behavior receipts',async()=>{
 const base={'index.html':html,'contact.html':html,'design.css':'body{color:black}'};
 const candidate={...base,'index.html':html.replace('faq','choice').replace('</section>','<label><input type="radio" name="xs-choice-1" checked> Basic</label></section>'),'design.css':base['design.css']+'.xs-choice-detail{display:none}'};
 const editor=createSourceEditor(base),build=files=>createRegeneration({editor,propose:async()=>({files,reviewRequired:true,executable:false,contextualEditing:true,operations:[{kind:'add-choice-component',path:'index.html'}],focus:{kind:'choice',path:'index.html',name:'Packages'}})});
 const r=build(candidate);expect((await r.prepare('Add selector')).operations[0].kind).toBe('add-choice-component');expect(editor.snapshot().files).toEqual(base);
 await expect(build({...candidate,'contact.html':candidate['index.html']}).prepare('Add selector')).rejects.toThrow('Invalid component edit proposal');
 const plan={version:3,calculators:0,filters:0,components:1,caseCount:4,sourceProblems:0,inconclusive:0};
 expect(checkedBehaviorMeasurement({type:'xsus-behavior-v3',behaviorVersion:3,caseCount:4,passed:3,failed:1,ready:true,componentFailures:['choice-switch']},plan).componentFailures).toEqual(['choice-switch']);
});
it('requires exact new business checks and rejects missing or forged receipts',()=>{
 const business={version:3,calculators:0,filters:0,components:1,businessCases:9,caseCount:13,sourceProblems:0,inconclusive:0};
 expect(checkedBehaviorPlan(business)).toEqual(business);
 expect(checkedBehaviorPlan({...business,businessCases:10,caseCount:14})).toBeNull();
 expect(checkedBehaviorPlan({...business,caseCount:4})).toBeNull();
 const good={type:'xsus-behavior-v3',behaviorVersion:3,caseCount:13,passed:13,failed:0,ready:true};
 expect(qualityOutcome(layout,business,checkedBehaviorMeasurement(good,business)).status).toBe('passed');
 expect(checkedBehaviorMeasurement({...good,caseCount:4,passed:4},business)).toBeNull();
 const failed={...good,passed:12,failed:1,componentFailures:['business-order-quantity']};
 expect(qualityOutcome(layout,business,checkedBehaviorMeasurement(failed,business)).issues).toContain('interactive_behavior_failed');
 expect(checkedBehaviorMeasurement({...failed,componentFailures:['unknown-business']},business)).toBeNull();
 expect(checkedBehaviorMeasurement({...failed,caseCount:23,passed:22},plan)).toBeNull();
 const rendered=html.replace('</head>','<meta name="xsus-business-cases" content="9"></head>').replace('data-xs-component="faq"','data-xs-component="wizard"');
 const r={projectId:id,publicAccess:false,submissionsEnabled:false,sourceRevision:1,operationsRevision:0,expectedRelease:null,options:input,pages:[{path:'index.html',html:rendered,behavior:business}]};
 expect(checkQualityBatch(r,id,input,['index.html'])[0].behavior).toEqual(business);
 expect(()=>checkQualityBatch({...r,pages:[{...r.pages[0],html:html}]},id,input,['index.html'])).toThrow('Missing business workflow quality contract');
 expect(()=>checkQualityBatch({...r,pages:[{...r.pages[0],behavior:{...business,businessCases:undefined,caseCount:4}}]},id,input,['index.html'])).toThrow('Missing business workflow quality contract');
});

it('accepts a pinned sorter only when adding a new sortable table on the declared page',async()=>{
 const base={'index.html':html,'contact.html':html,'design.css':'body{color:black}'};
 const table='<section data-xs-component="table"><table data-xs-sortable="1"><thead><tr><th><button data-xs-sort-column="0">Name</button></th><th><button data-xs-sort-column="1">Price</button></th></tr></thead><tbody><tr><td>A</td><td>12</td></tr></tbody></table></section>';
 const changed=html.replace('</main>',table+'</main>').replace('</body>','<script src="xs-table-sort.js" defer></script></body>');
 const candidate={...base,'index.html':changed,'xs-table-sort.js':tableSortScript};
 const ops=[{kind:'add-table-component',path:'index.html'}],editor=createSourceEditor(base),build=(files,operations=ops)=>createRegeneration({editor,propose:async()=>({files,reviewRequired:true,executable:false,contextualEditing:true,operations})});
 const r=build(candidate);expect((await r.prepare('Add a sortable comparison table')).operations).toEqual(ops);expect(editor.snapshot().files).toEqual(base);
 for(const bad of [{...candidate,'xs-table-sort.js':tableSortScript+';fetch("/data")'},{...candidate,'index.html':html},{...candidate,'index.html':changed.replace('data-xs-sortable="1"','data-xs-sortable="0"')},{...candidate,'index.html':changed.replace('<script src="xs-table-sort.js" defer></script>','')},{...candidate,'contact.html':changed}])await expect(build(bad).prepare('Bad')).rejects.toThrow('Invalid component edit proposal');
 await expect(build(candidate,[{kind:'add-faq-component',path:'index.html'}]).prepare('Bad')).rejects.toThrow('Invalid component edit proposal');
});
