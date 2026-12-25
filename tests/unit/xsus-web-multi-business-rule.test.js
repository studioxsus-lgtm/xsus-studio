import {test,expect} from 'vitest';
import {calculationScript,calculationRuleScript,calculationMultiRuleScript,calculationRuntimeUpgrade} from '../../assets/js/xsus-web/workspace/calculation-preview-runtime.mjs';
import {checkedFunctionalImpact,functionalImpactLines} from '../../assets/js/xsus-web/workspace/functional-impact.mjs';
import {checkedBehaviorPlan} from '../../assets/js/xsus-web/workspace/quality-audit-view.mjs';
import {createSourceEditor} from '../../assets/js/xsus-web/workspace/source-editor.mjs';
import {createRegeneration} from '../../assets/js/xsus-web/workspace/regeneration.mjs';
test('exact new runtime upgrades legacy calculators and rejects arbitrary replacement or downgrade',async()=>{
 expect(calculationRuntimeUpgrade(calculationScript,calculationMultiRuleScript)).toBe(true);
 expect(calculationRuntimeUpgrade(calculationRuleScript,calculationMultiRuleScript)).toBe(true);
 expect(calculationRuntimeUpgrade(calculationMultiRuleScript,calculationRuleScript)).toBe(false);
 expect(calculationRuntimeUpgrade('unknown',calculationMultiRuleScript)).toBe(false);
 const before={'index.html':'<html><title>Home</title><body>Old</body></html>','xs-calculation.js':calculationRuleScript};
 const after={...before,'index.html':before['index.html'].replace('Old','New'),'xs-calculation.js':calculationMultiRuleScript};
 const editor=createSourceEditor(before),reg=createRegeneration({editor,propose:async()=>({files:after,reviewRequired:true,executable:false,contextualEditing:true,operations:[{kind:'calculation-rule',path:'index.html'}]})});
 await reg.prepare('two conditions');expect(editor.snapshot().files).toEqual(before);expect(reg.accept(0).snapshot().files).toEqual(after);
 const bad=createRegeneration({editor:createSourceEditor(before),propose:async()=>({files:{...after,'xs-calculation.js':calculationMultiRuleScript+'alert(1)'},reviewRequired:true,executable:false,contextualEditing:true,operations:[{kind:'calculation-rule',path:'index.html'}]})});
 await expect(bad.prepare('two conditions')).rejects.toThrow('Invalid calculation rule proposal');
});
test('multi-condition impact displays both thresholds and validates every predicate',()=>{
 const a={path:'index.html',kind:'calculator',id:'calc',title:'Estimate'},table={path:'index.html',kind:'table',id:'table',title:'Tickets'};
 const before={'index.html':'<h2 id="calc">Estimate</h2><h2 id="table">Tickets</h2>'},after={'index.html':before['index.html']+'<p>New rule</p>'};
 const old={field:'hours',compare:'>=',threshold:5},combined={mode:'all',conditions:[old,{field:'rate',compare:'>=',threshold:20}]};
 const r={version:1,method:'static-functional',complete:true,truncated:false,beforeCount:2,afterCount:2,unchangedDefinitionCount:1,changedCount:1,relationshipCount:1,runtimeEffectCount:0,capabilityChangeCount:0,reviewPageCount:1,beforeIssueCount:0,afterIssueCount:0,newIssueCount:0,changes:[{...a,change:'updated',aspects:['condition'],conditionChange:{before:old,after:combined}}],relationships:[{controller:a,target:table,effect:'condition-changed',condition:combined,previousCondition:old}],runtimeEffects:[],capabilityChanges:[],reviewPages:['index.html']};
 expect(functionalImpactLines(checkedFunctionalImpact(r,before,after),x=>x).join('\n')).toContain('hours >= 5 AND rate >= 20');
 const invalid=structuredClone(r);invalid.changes[0].conditionChange.after.conditions[1].threshold=Infinity;expect(()=>checkedFunctionalImpact(invalid,before,after)).toThrow('Invalid functional impact report');
});
test('multi-rule quality plan requires additional boundary cases',()=>{
 const r={version:3,calculators:1,filters:0,components:1,ruleCases:6,caseCount:14,sourceProblems:0,inconclusive:0};
 expect(checkedBehaviorPlan(r)).toEqual(r);expect(checkedBehaviorPlan({...r,caseCount:13})).toBeNull();expect(checkedBehaviorPlan({...r,ruleCases:7})).toBeNull();expect(checkedBehaviorPlan({...r,ruleCases:undefined})).toBeNull();
});
