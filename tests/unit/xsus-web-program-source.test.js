// @vitest-environment jsdom
import {it,expect} from 'vitest';
import {programScript,compileProgramArtifact,validProgramArtifact} from '../../assets/js/xsus-web/workspace/program-preview-runtime.mjs';
import {createBrowserPreview} from '../../assets/js/xsus-web/workspace/browser-preview.mjs';
import {checkedBehaviorPlan,checkedBehaviorMeasurement,checkQualityBatch} from '../../assets/js/xsus-web/workspace/quality-audit-view.mjs';
const id='xs-program-1',graph={title:'Quote',inputs:[{key:'hours',label:'Hours'},{key:'rate',label:'Rate'}],outputs:[{key:'total',label:'Total',program:['$base',10,'+']},{key:'base',label:'Base',program:['$hours','$rate','*']}]};
const esc=s=>s.replace(/&/g,'&amp;').replace(/"/g,'&quot;');
const files={'index.html':'<!doctype html><html lang="en"><head><title>Quote</title></head><body><main><h1>Quote</h1><section data-xs-program="'+esc(JSON.stringify(graph))+'" aria-labelledby="'+id+'"><h2 id="'+id+'">Quote</h2></section></main><script src="xs-program.js" defer></script></body></html>','xs-program.js':compileProgramArtifact([{id,graph}]),'design.css':'body{color:black}'};
it('runs only trusted interpreter with canonical source, not generated or injected scripts',()=>{
 document.body.replaceChildren();const container=document.createElement('div');document.body.append(container);
 expect(validProgramArtifact(document,files)).toBe(true);
 const p=createBrowserPreview({document,container,files});const frame=container.querySelector('iframe');
 expect(p.initial.interactive).toBe(true);expect(frame.getAttribute('sandbox')).toBe('allow-scripts');expect(frame.srcdoc).toContain(programScript);
 expect(frame.srcdoc).not.toContain('=>check(check');p.dispose();
 for(const altered of [{...files,'xs-program.js':files['xs-program.js']+'\nalert(1)'},{...files,'index.html':files['index.html'].replace('<script src="xs-program.js" defer></script>','')}]){expect(validProgramArtifact(document,altered)).toBe(false);const bad=createBrowserPreview({document,container,files:altered});expect(bad.initial.interactive).toBe(false);expect(container.querySelector('iframe').srcdoc).not.toContain('alert(1)');bad.dispose()}
});
it('requires exact generated program QA counts and actual sandbox result',()=>{
 const summary={version:1,calculators:0,programs:1,programCases:8,caseCount:8,sourceProblems:0,inconclusive:0};
 expect(checkedBehaviorPlan(summary)).toEqual(summary);
 expect(checkedBehaviorPlan({...summary,caseCount:0})).toBeNull();expect(checkedBehaviorPlan({...summary,programCases:0})).toBeNull();
 expect(checkedBehaviorMeasurement({type:'xsus-behavior-v1',behaviorVersion:1,ready:true,caseCount:8,passed:8,failed:0},summary)).toEqual({caseCount:8,passed:8,failed:0});
 expect(checkedBehaviorMeasurement({type:'xsus-behavior-v1',behaviorVersion:1,ready:true,caseCount:0,passed:0,failed:0},summary)).toBeNull();
 const input={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},html='<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="form-action \'none\'"><meta name="xsus-program-cases" content="8"></head><body><section data-xs-program="{}"></section></body></html>';
 const batch={projectId:'qa',publicAccess:false,submissionsEnabled:false,sourceRevision:1,operationsRevision:0,expectedRelease:null,options:input,pages:[{path:'index.html',html,behavior:summary}]};
 expect(checkQualityBatch(batch,'qa',input,['index.html'])).toHaveLength(1);
 expect(()=>checkQualityBatch({...batch,pages:[{path:'index.html',html,behavior:{version:1,calculators:0,caseCount:0,sourceProblems:0,inconclusive:0}}]},'qa',input,['index.html'])).toThrow('Missing generated program');
 expect(()=>checkQualityBatch({...batch,pages:[{path:'index.html',html:html.replace('content="8"','content="0"'),behavior:summary}]},'qa',input,['index.html'])).toThrow('Missing generated program');
});
