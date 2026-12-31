/** @vitest-environment jsdom */
import {describe,it,expect} from 'vitest';
import {createSourceEditor} from '../../assets/js/xsus-web/workspace/source-editor.mjs';
import {createRegeneration} from '../../assets/js/xsus-web/workspace/regeneration.mjs';
import {filterScript,filterScriptV2,filterPaginationCss,filterPaginationSharedChange} from '../../assets/js/xsus-web/workspace/filter-preview-runtime.mjs';
import {checkedFunctionalImpact,functionalImpactLines} from '../../assets/js/xsus-web/workspace/functional-impact.mjs';
const html='<!doctype html><html lang="en"><head><title>Home</title></head><body><main><h1>Home</h1><section class="xs-synth-filter" data-xs-filter="1" aria-labelledby="xs-filter-1"><h2 id="xs-filter-1">Directory</h2><article data-xs-filter-key="c1">First</article><article data-xs-filter-key="c2">Second</article></section></main></body></html>';
const changed=html.replace('</section>','<div class="xs-filter-pagination" data-xs-filter-page-size="2"><button type="button" data-xs-filter-page-action="next">Next</button></div></section>');
const before={'index.html':html,'design.css':'body{color:black}','xs-filter.js':filterScript},after={...before,'index.html':changed,'design.css':before['design.css']+filterPaginationCss,'xs-filter.js':filterScriptV2};
const operation={kind:'filter-pagination',path:'index.html'},ref={path:'index.html',kind:'filter',id:'xs-filter-1',title:'Directory'};
const impact={version:1,method:'static-functional',complete:true,truncated:false,beforeCount:1,afterCount:1,unchangedDefinitionCount:0,changedCount:1,relationshipCount:0,runtimeEffectCount:1,capabilityChangeCount:0,reviewPageCount:1,beforeIssueCount:0,afterIssueCount:0,newIssueCount:0,changes:[{...ref,change:'updated',aspects:['filter-pagination'],paginationChange:{before:null,after:2}}],relationships:[],runtimeEffects:[{...ref,runtime:'xs-filter.js'}],capabilityChanges:[],reviewPages:['index.html']};
describe('advanced filter pagination edits',()=>{
 it('permits only exact reviewed shared runtime transition and CSS append, before explicit acceptance',async()=>{
  expect(filterPaginationSharedChange(before,after,'xs-filter.js')).toBe(true);
  expect(filterPaginationSharedChange(before,after,'design.css')).toBe(true);
  const editor=createSourceEditor(before),reg=createRegeneration({editor,propose:async()=>({files:after,reviewRequired:true,executable:false,contextualEditing:true,operations:[operation],functionalImpact:impact})});
  const p=await reg.prepare('Change page size in list "Directory" to 2');expect(editor.snapshot().files).toEqual(before);expect(p.functionalImpact.changes[0].paginationChange).toEqual({before:null,after:2});expect(functionalImpactLines(p.functionalImpact,x=>x).join('\n')).toContain('Items per page: All entries → 2');expect(reg.accept(0).snapshot().files).toEqual(after);
 });
 it('rejects arbitrary script or CSS, incorrect claimed page size, and mislabelled operation',async()=>{
  for(const candidate of [{...after,'xs-filter.js':filterScriptV2+'evil()'},{...after,'design.css':after['design.css']+'evil{}'}]){
   const ed=createSourceEditor(before),r=createRegeneration({editor:ed,propose:async()=>({files:candidate,reviewRequired:true,executable:false,contextualEditing:true,operations:[operation]})});await expect(r.prepare('Change page size')).rejects.toThrow('Invalid filter edit proposal');expect(ed.snapshot().files).toEqual(before)
  }
  const forged=structuredClone(impact);forged.changes[0].paginationChange.after=3;expect(()=>checkedFunctionalImpact(forged,before,after)).toThrow('Invalid functional impact report');
  const r=createRegeneration({editor:createSourceEditor(before),propose:async()=>({files:after,reviewRequired:true,executable:false,contextualEditing:true,operations:[{kind:'filter-reorder-entry',path:'index.html'}]})});await expect(r.prepare('Move entry')).rejects.toThrow('Invalid filter edit proposal');
 });
 it('accepts known reverse V2 to V1 without removing shared styles',async()=>{
  const disabled={...after,'index.html':html,'xs-filter.js':filterScript};expect(filterPaginationSharedChange(after,disabled,'xs-filter.js')).toBe(true);
  const reg=createRegeneration({editor:createSourceEditor(after),propose:async()=>({files:disabled,reviewRequired:true,executable:false,contextualEditing:true,operations:[operation]})});await expect(reg.prepare('Disable pagination')).resolves.toBeTruthy();
 });
});
