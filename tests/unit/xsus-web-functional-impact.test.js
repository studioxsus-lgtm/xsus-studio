import {describe,it,expect} from 'vitest';
import {checkedFunctionalImpact,functionalImpactLines} from '../../assets/js/xsus-web/workspace/functional-impact.mjs';
import {createSourceEditor} from '../../assets/js/xsus-web/workspace/source-editor.mjs';
import {createRegeneration} from '../../assets/js/xsus-web/workspace/regeneration.mjs';
const a={path:'index.html',kind:'calculator',id:'xs-calculation-1',title:'Estimate'},faq={path:'index.html',kind:'faq',id:'xs-component-1',title:'Visitor questions'},table={path:'index.html',kind:'table',id:'xs-component-2',title:'Tickets'},filter={path:'visits.html',kind:'filter',id:'xs-filter-1',title:'Exhibitions'};
const c3={field:'hours',compare:'>=',threshold:3},c5={field:'hours',compare:'>=',threshold:5};
const before={'index.html':'<html><title>Home</title><body><h2 id="xs-calculation-1">Estimate</h2><h2 id="xs-component-1">Visitor questions</h2><h2 id="xs-component-2">Tickets</h2></body></html>','visits.html':'<html><title>Visits</title><body><h2 id="xs-filter-1">Exhibitions</h2></body></html>','xs-calculation.js':'known'};
const after={...before,'index.html':before['index.html'].replace('</body>','<p>New rule</p></body>'),'visits.html':before['visits.html'].replace('</body>','<p>New entry</p></body>')};
const report={version:1,method:'static-functional',complete:true,truncated:false,beforeCount:4,afterCount:4,unchangedDefinitionCount:2,changedCount:2,relationshipCount:2,runtimeEffectCount:0,capabilityChangeCount:0,reviewPageCount:2,beforeIssueCount:0,afterIssueCount:0,newIssueCount:0,
 changes:[{...a,change:'updated',aspects:['formula','condition','visibility-link'],conditionChange:{before:c3,after:c5}},{...filter,change:'updated',aspects:['filter-entries']}],
 relationships:[{controller:a,target:faq,effect:'detached',condition:c3},{controller:a,target:table,effect:'attached',condition:c5}],runtimeEffects:[],capabilityChanges:[],reviewPages:['index.html','visits.html']};
describe('functional impact before approval',()=>{
 it('retains the validated report in one unsaved proposal and describes both affected components',async()=>{
  const editor=createSourceEditor(before),reg=createRegeneration({editor,propose:async()=>({files:after,reviewRequired:true,executable:false,contextualEditing:true,operations:[{kind:'calculation-rule',path:'index.html'},{kind:'filter-add-entry',path:'visits.html'}],functionalImpact:report})});
  const result=await reg.prepare('Rule and filter');expect(result.functionalImpact).toEqual(report);expect(editor.snapshot().files).toEqual(before);
  const text=functionalImpactLines(result.functionalImpact,x=>x).join('\n');
  expect(text).toContain('Condition: hours >= 3 → hours >= 5');expect(text).toContain('Visibility link removed: Estimate → Visitor questions');expect(text).toContain('Visibility link added: Estimate → Tickets');expect(text).toContain('Affected functional pages: index.html, visits.html');expect(text).toContain('Runtime testing is separate.');
  expect(reg.accept(0).snapshot().files).toEqual(after);
 });
 it('rejects forged paths, nonexistent targets, contradictory counts, unsupported conditions, and unauthorized runtime effects',()=>{
  const mutations=[r=>r.relationships[0].target.id='missing',r=>r.reviewPages=['index.html','unknown.html'],r=>r.changedCount=3,r=>r.unchangedDefinitionCount=3,r=>r.relationships[0].condition.compare='eval',r=>r.relationships[0].condition.threshold=Infinity,r=>r.newIssueCount=1,r=>{r.runtimeEffectCount=1;r.runtimeEffects=[{...a,runtime:'xs-calculation.js'}]},r=>r.changes[0].aspects=['unknown']];
  for(const mutate of mutations){const r=structuredClone(report);mutate(r);expect(()=>checkedFunctionalImpact(r,before,after)).toThrow('Invalid functional impact report')}
 });
 it('discloses incomplete coverage instead of claiming verification and permits older server responses',()=>{
  expect(checkedFunctionalImpact(undefined,before,after)).toBeNull();
  const r={...report,beforeIssueCount:1,afterIssueCount:0,complete:false};const verified=checkedFunctionalImpact(r,before,after);
  expect(functionalImpactLines(verified,x=>x).join('\n')).toContain('Functional analysis is incomplete');
  expect(()=>checkedFunctionalImpact({...r,complete:true},before,after)).toThrow('Invalid functional impact report');
 });
});
it('displays the exact numeric adjustment change before approval and rejects impossible percentages',()=>{
 const r=structuredClone(report);
 r.changes[0].adjustmentChange={before:{kind:'discount',unit:'percent',amount:20},after:{kind:'discount',unit:'percent',amount:15}};
 const checked=checkedFunctionalImpact(r,before,after);
 expect(checked.changes[0].adjustmentChange).toEqual(r.changes[0].adjustmentChange);
 expect(functionalImpactLines(checked,x=>x).join('\n')).toContain('Business adjustment: Discount 20% → Discount 15%');
 r.changes[0].adjustmentChange.after.amount=101;expect(()=>checkedFunctionalImpact(r,before,after)).toThrow('Invalid functional impact report');
});
