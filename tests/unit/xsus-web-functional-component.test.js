// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {createBrowserPreview} from '../../assets/js/xsus-web/workspace/browser-preview.mjs';
import {tableSortScript} from '../../assets/js/xsus-web/workspace/table-sort-preview-runtime.mjs';
import {createSourceEditor} from '../../assets/js/xsus-web/workspace/source-editor.mjs';
import {createRegeneration} from '../../assets/js/xsus-web/workspace/regeneration.mjs';
import {checkedBehaviorPlan,checkedBehaviorMeasurement,checkQualityBatch} from '../../assets/js/xsus-web/workspace/quality-audit-view.mjs';
const table='<table data-xs-sortable="1"><thead><tr><th aria-sort="none"><button data-xs-sort-column="0">Name</button></th><th aria-sort="none"><button data-xs-sort-column="1">Price</button></th></tr></thead><tbody><tr><td>Adult</td><td>10 EUR</td></tr><tr><td>Child</td><td>5 EUR</td></tr><tr><td>Senior</td><td>8 EUR</td></tr></tbody></table>';
const html='<!doctype html><html lang="en"><head><title>Home</title></head><body><main>'+table+'</main></body></html>';
const base={'index.html':html.replace(' data-xs-sortable="1"',''),'contact.html':'<!doctype html><html lang="en"><head><title>Contact</title></head><body><main>Contact</main></body></html>','design.css':'body{color:black}'};
describe('functional component editor',()=>{
 it('runs real local numeric and text sorting and reverses direction, with stable equal ordering',()=>{
  document.body.innerHTML=table;const run=new Function(tableSortScript);run();
  const buttons=[...document.querySelectorAll('button')],names=()=>[...document.querySelectorAll('tbody tr')].map(r=>r.cells[0].textContent);
  buttons[1].click();expect(names()).toEqual(['Child','Senior','Adult']);expect(buttons[1].closest('th').getAttribute('aria-sort')).toBe('ascending');
  buttons[1].click();expect(names()).toEqual(['Adult','Senior','Child']);expect(buttons[1].closest('th').getAttribute('aria-sort')).toBe('descending');
  buttons[0].click();expect(names()).toEqual(['Adult','Child','Senior']);expect(buttons[1].closest('th').getAttribute('aria-sort')).toBe('none');
 });
 it('only injects exact trusted sorter in opaque proposal preview',()=>{
  for(const [script,enabled] of [[tableSortScript,true],['evil()',true],[tableSortScript,false]]){
   const container=document.createElement('div'),r=createBrowserPreview({document,container,files:{...base,'index.html':html,'xs-table-sort.js':script},componentPreview:enabled});
   const frame=container.querySelector('iframe');expect(r.initial.interactive).toBe(script===tableSortScript&&enabled);expect(frame.getAttribute('sandbox')).toBe(script===tableSortScript&&enabled?'allow-scripts':'');expect(frame.srcdoc).not.toContain('evil()');r.dispose();
  }
 });
 it('allows exact runtime addition, rejects altered runtime and unrelated changes',async()=>{
  const edited={...base,'index.html':html,'xs-table-sort.js':tableSortScript,'design.css':base['design.css']+'\n.table{color:red}'};
  const editor=createSourceEditor(base),setup=files=>createRegeneration({editor,propose:async()=>({files,reviewRequired:true,executable:false,contextualEditing:true,operations:[{kind:'component-table-sort',path:'index.html'}]})});
  const r=setup(edited);await r.prepare('Enable sorting');expect(editor.snapshot().files).toEqual(base);expect(r.accept(0).snapshot().files).toEqual(edited);
  for(const files of [{...edited,'xs-table-sort.js':'evil()'},{...edited,'contact.html':html}])await expect(setup(files).prepare('Enable sorting')).rejects.toThrow('Invalid functional component proposal');
 });
 it('requires sorting behavior receipts with actual per-column cases',()=>{
  const plan={version:3,calculators:0,filters:0,components:1,sortCases:4,caseCount:8,sourceProblems:0,inconclusive:0};expect(checkedBehaviorPlan(plan)).toEqual(plan);expect(checkedBehaviorPlan({...plan,caseCount:4})).toBeNull();
  const id='11111111-1111-4111-8111-111111111111',input={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
  const page={path:'index.html',html:html.replace('<head>',"<head><meta http-equiv=\"Content-Security-Policy\" content=\"form-action 'none'\">"),behavior:plan};
  const r={projectId:id,publicAccess:false,submissionsEnabled:false,sourceRevision:1,operationsRevision:0,expectedRelease:null,options:input,pages:[page]};expect(checkQualityBatch(r,id,input,['index.html'])[0].behavior).toEqual(plan);
  page.behavior={...plan,sortCases:undefined,caseCount:4};expect(()=>checkQualityBatch(r,id,input,['index.html'])).toThrow('Missing sorting quality contract');expect(checkedBehaviorMeasurement({type:'xsus-behavior-v3',behaviorVersion:3,caseCount:8,passed:7,failed:1,ready:true,componentFailures:['table-sort']},plan).componentFailures).toEqual(['table-sort']);
 });
});
it('the unified workspace permits only the explicitly authorized exact sorter removal',async()=>{
 const {createUnifiedWorkspace}=await import('../../assets/js/xsus-web/workspace/unified-workspace.mjs');
 const id='11111111-1111-4111-8111-111111111111',saved={...base,'index.html':html,'xs-table-sort.js':tableSortScript};
 const reply=value=>new Response(JSON.stringify(value),{status:200,headers:{'Content-Type':'application/json'}});
 const proposal={files:base,operations:[{kind:'component-table-sort',path:'index.html'}],removedPaths:['xs-table-sort.js'],mode:'targeted-edit',contextualEditing:true,reviewRequired:true,executable:false,publicationAuthorized:false,baseRevision:1};
 const appFor=async(draft)=>{const a=createUnifiedWorkspace({baseUrl:'https://example.test',getToken:async()=> 'test',fetchImpl:async(url)=>url.pathname.endsWith('/versions')?reply({revision:1}):url.pathname.endsWith('/versions/1')?reply({revision:1,files:saved}):reply(draft)});await a.open(id,{name:'QA',language:'en'});return a};
 const good=await appFor(proposal);await good.workspace.prepare('Disable sorting');expect(good.workspace.snapshot().proposal.changes).toContainEqual({path:'xs-table-sort.js',operation:'remove'});expect(good.workspace.snapshot().source.files).toEqual(saved);
 for(const draft of [{...proposal,removedPaths:[]},{...proposal,operations:[{kind:'headline',path:'index.html'}]},{...proposal,files:{'index.html':base['index.html'],'design.css':base['design.css']},removedPaths:['xs-table-sort.js','contact.html']}]){const bad=await appFor(draft);await expect(bad.workspace.prepare('Disable sorting')).rejects.toThrow('Invalid contextual proposal')}
});
it('repair proposal may restore only exact missing trusted sorter and declared link changes',async()=>{
 const damaged={...base,'index.html':html},repaired={...damaged,'xs-table-sort.js':tableSortScript,'index.html':html.replace('</body>','<script src="xs-table-sort.js" defer></script></body>')};
 const repairReport={method:'static',beforeCount:3,afterCount:0,truncated:false,fixes:[{path:'xs-table-sort.js',code:'repair-table-sort-runtime'},{path:'index.html',code:'repair-table-sort-runtime'}]};
 const draft={files:repaired,operations:[{kind:'repair-table-sort-runtime'}],repairReport,reviewRequired:true,executable:false,contextualEditing:true};
 const editor=createSourceEditor(damaged),good=createRegeneration({editor,propose:async()=>draft});
 expect((await good.prepare('Check and repair website errors')).repairReport).toEqual(repairReport);expect(good.accept(0).snapshot().files).toEqual(repaired);
 for(const files of [{...repaired,'xs-table-sort.js':'untrusted()'},{...repaired,'contact.html':html}]){
  const bad=createRegeneration({editor,propose:async()=>({...draft,files})});
  // Every changed path must be named by a fix; the server additionally replays exact bytes.
  await expect(bad.prepare('Check and repair website errors')).rejects.toThrow('Invalid repair report');
 }
});
it('accepts one bounded mixed proposal and rejects unrelated paths and altered runtimes',async()=>{
 const original={...base,'xs-filter.js':'existing filter','xs-calculation.js':'existing calculator','visits.html':base['contact.html']};
 const candidate={...original,'index.html':html,'visits.html':original['visits.html'].replace('Contact</main>','Exhibitions</main>'),'design.css':original['design.css']+'\n.table{color:red}','xs-table-sort.js':tableSortScript};
 const operations=[{kind:'component-table-sort',path:'index.html'},{kind:'component-faq-answer',path:'index.html'},{kind:'filter-add-entry',path:'visits.html'},{kind:'calculation-formula',path:'index.html'},{kind:'headline',path:'visits.html'}];
 const editor=createSourceEditor(original),make=(files,ops=operations)=>createRegeneration({editor,propose:async()=>({files,operations:ops,reviewRequired:true,executable:false,contextualEditing:true})});
 const good=make(candidate);expect((await good.prepare('Mixed request')).operations).toEqual(operations);
 expect(editor.snapshot().files).toEqual(original);expect(good.accept(0).snapshot().files).toEqual(candidate);
 for(const files of [{...candidate,'xs-filter.js':'bad'},{...candidate,'xs-calculation.js':'bad'},{...candidate,'xs-table-sort.js':'untrusted()'},{...candidate,'contact.html':html},{...candidate,'design.css':'body{color:red}'}])await expect(make(files).prepare('Mixed request')).rejects.toThrow('Invalid functional component proposal');
 await expect(make(candidate,[...operations,{kind:'palette',path:'design.css'}]).prepare('Mixed request')).rejects.toThrow('Invalid functional component proposal');
 expect(editor.snapshot().files).toEqual(original);
});
it('accepts configurator edit operations with saved focus while rejecting unrelated paths and runtime changes',async()=>{
 const original={...base,'xs-configurator.js':'immutable runtime'};
 const candidate={...original,'index.html':html};
 const kinds=['price','base','add','rename','limits','remove'];
 const operations=kinds.map(k=>({kind:'component-configurator-'+k,path:'index.html'})),focus={kind:'configurator',path:'index.html',name:'Estimate'};
 const make=files=>createRegeneration({editor:createSourceEditor(original),propose:async()=>({files,operations,focus,reviewRequired:true,executable:false,contextualEditing:true})});
 const good=make(candidate);const p=await good.prepare('Update configurator');expect(p.operations).toEqual(operations);expect(p.focus).toEqual(focus);expect(good.accept(0).snapshot().files).toEqual(candidate);
 await expect(make({...candidate,'xs-configurator.js':'untrusted()'}).prepare('Update configurator')).rejects.toThrow('Invalid functional component proposal');
 await expect(make({...candidate,'contact.html':html}).prepare('Update configurator')).rejects.toThrow('Invalid functional component proposal');
});
