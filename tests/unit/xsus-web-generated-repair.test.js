import {it,expect} from 'vitest';
import {compileProgramArtifact} from '../../assets/js/xsus-web/workspace/program-preview-runtime.mjs';
import {programLayoutCss} from '../../assets/js/xsus-web/workspace/program-edit-contract.mjs';
import {checkedGeneratedRepair,programCss} from '../../assets/js/xsus-web/workspace/generated-repair-contract.mjs';
import {createSourceEditor} from '../../assets/js/xsus-web/workspace/source-editor.mjs';
import {createRegeneration} from '../../assets/js/xsus-web/workspace/regeneration.mjs';
const id='xs-program-1',collection='xs-collection-1234567890abcdef12345678',graph={title:'Quote',inputs:[{key:'hours',label:'Hours'},{key:'rate',label:'Rate'}],outputs:[{key:'base',label:'Base',program:['$hours','$rate','*']},{key:'total',label:'Total',program:['$base',10,'+']}],layout:'stack'},schema={version:1,title:'Requests',access:'private',fields:[{key:'name',label:'Name',type:'text',required:true}],unique:[],limit:20},esc=s=>s.replace(/&/g,'&amp;').replace(/"/g,'&quot;');
const js=compileProgramArtifact([{id,graph}]),script='<script src="xs-program.js" defer></script>',style='<link rel="stylesheet" href="design.css">',good={'index.html':'<!doctype html><html lang="en"><head><title>QA</title>'+style+'</head><body><main><h1>QA</h1><section class="xs-program xs-program-stack" aria-labelledby="'+id+'" data-xs-program="'+esc(JSON.stringify(graph))+'"><h2 id="'+id+'">Quote</h2></section><section class="xs-data-collection" id="'+collection+'" data-xs-collection="'+esc(JSON.stringify(schema))+'"><h2>Requests</h2></section><p>Unchanged</p></main>'+script+'</body></html>','design.css':'body{color:black}'+programCss+programLayoutCss,'xs-program.js':js};
const bad={...good,'index.html':good['index.html'].replace(/ data-xs-program="[^"]*"/,'').replace(/data-xs-collection="[^"]*"/,'data-xs-collection="broken"').replace(script,'').replace(style,''),'design.css':good['design.css'].replace(programLayoutCss,''),'xs-program.js':'/* damaged */'};
const report={method:'static',beforeCount:9,afterCount:0,truncated:false,historyRevision:1,generatedRecovery:true,fixes:[
 {path:'index.html',code:'repair-program-definition',componentId:id},{path:'index.html',code:'repair-collection-definition',componentId:collection},{path:'index.html',code:'repair-program-reference'},{path:'index.html',code:'repair-program-style-reference'},{path:'xs-program.js',code:'repair-program-runtime'},{path:'design.css',code:'repair-program-style'}]};
const qualityVerification={version:1,required:true,sourceRevision:2,pages:['index.html'],staticPassed:true,issues:[],issueCount:0};
it('accepts only scoped generated repairs with canonical JS and complete known style additions',()=>{
 expect(checkedGeneratedRepair(report,bad,good)).toBe(true);
 for(const forged of [{...good,'index.html':good['index.html'].replace('Unchanged','Forged')},{...good,'xs-program.js':js+'\nfetch("https://example.invalid")'},{...good,'design.css':good['design.css']+'\nbody{display:none}'},{...good,'index.html':good['index.html'].replace('<h2>Requests</h2>','<h2>Other</h2>')}])expect(()=>checkedGeneratedRepair(report,bad,forged)).toThrow('Invalid generated repair evidence');
});
it('requires history proof and browser quality gate for a generated-code repair',async()=>{
 const base={reviewRequired:true,executable:false,contextualEditing:true,files:good,operations:[{kind:'repair-generated-code'}],repairReport:report,proposalId:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',qualityVerification};
 const editor=createSourceEditor(bad);const r=createRegeneration({editor,propose:async()=>base});const plan=await r.prepare('Check and repair website errors');expect(plan.repairReport.generatedRecovery).toBe(true);expect(plan.qualityVerification.required).toBe(true);expect(editor.snapshot().files).toEqual(bad);
 for(const forged of [{...base,qualityVerification:undefined},{...base,repairReport:{...report,historyRevision:undefined}},{...base,repairReport:{...report,generatedRecovery:undefined}}]){
  const other=createRegeneration({editor,propose:async()=>forged});await expect(other.prepare('Check and repair website errors')).rejects.toThrow();
 }
});
it('missing runtime can be recompiled without history, but only with required quality verification',async()=>{
 const before={...good};delete before['xs-program.js'];const repairReport={method:'static',beforeCount:2,afterCount:0,truncated:false,generatedRecovery:true,fixes:[{path:'xs-program.js',code:'repair-program-runtime'}]};
 const proposal={reviewRequired:true,executable:false,contextualEditing:true,files:good,operations:[{kind:'repair-generated-code',path:'xs-program.js'}],repairReport,proposalId:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',qualityVerification};
 const r=createRegeneration({editor:createSourceEditor(before),propose:async()=>proposal});const p=await r.prepare('Check and repair website errors');expect(p.changes).toEqual([{path:'xs-program.js',operation:'add'}]);expect(p.repairReport.historyRevision).toBeUndefined();
});
it('restores a damaged collection ID only when the rest of the block matches exactly',async()=>{
 const damaged={...good,'index.html':good['index.html'].replace(' id="'+collection+'"',' id="xs-collection-000000000000000000000000"')};
 const repairReport={method:'static',beforeCount:1,afterCount:0,truncated:false,historyRevision:1,generatedRecovery:true,fixes:[{path:'index.html',code:'repair-collection-identity',componentId:collection}]};
 expect(checkedGeneratedRepair(repairReport,damaged,good)).toBe(true);
 expect(()=>checkedGeneratedRepair(repairReport,damaged,{...good,'index.html':good['index.html'].replace('Requests</h2>','Changed</h2>')})).toThrow('Invalid generated repair evidence');
 const result={reviewRequired:true,executable:false,contextualEditing:true,files:good,operations:[{kind:'repair-generated-code',path:'index.html'}],repairReport,proposalId:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',qualityVerification};
 const r=createRegeneration({editor:createSourceEditor(damaged),propose:async()=>result});
 expect((await r.prepare('Check and repair website errors')).repairReport.fixes[0].code).toBe('repair-collection-identity');
});
it('limits generated control repairs to exact derived slots and unchanged runtime',()=>{
 const field='<input type="number" data-xs-program-input="hours" step="any" min="-1000000000000" max="1000000000000">';
 const total='<output aria-live="polite" data-xs-program-output="total">Enter values.</output>';
 const after={...good,'index.html':good['index.html'].replace('data-xs-program="'+esc(JSON.stringify(graph))+'"','data-xs-program="'+esc(JSON.stringify(graph))+'" data-xs-program-empty="Enter values."').replace('Quote</h2>','Quote</h2><label>Hours'+field+'</label><article><strong>Total</strong>'+total+'</article>')};
 const before={...after,'index.html':after['index.html'].replace(field,field.replace('step="any"','step="1"')).replace(total,'')};
 const report={generatedRecovery:true,fixes:[{path:'index.html',componentId:id,code:'repair-program-controls'}]};
 expect(checkedGeneratedRepair(report,before,after)).toBe(true);
 for(const forged of [{...after,'index.html':after['index.html'].replace('Quote</h2>','Forged</h2>')},{...after,'index.html':after['index.html'].replace('max="1000000000000"','max="2"')},{...after,'xs-program.js':js+'/* arbitrary */'}])expect(()=>checkedGeneratedRepair(report,before,forged)).toThrow();
});
