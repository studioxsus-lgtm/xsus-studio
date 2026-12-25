import {test,expect} from 'vitest';
import {createSourceEditor} from '../../assets/js/xsus-web/workspace/source-editor.mjs';
import {createRegeneration} from '../../assets/js/xsus-web/workspace/regeneration.mjs';
import {calculationRuleScript,calculationMultiRuleScript} from '../../assets/js/xsus-web/workspace/calculation-preview-runtime.mjs';
const before={'index.html':'<html><title>Home</title><body><h2 id="xs-calculation-1">Estimate</h2><output data-xs-calculation="BROKEN">Error</output></body></html>','contact.html':'<html><title>Contact</title><body>Contact</body></html>','xs-calculation.js':calculationRuleScript};
const after={...before,'index.html':before['index.html'].replace('BROKEN','[1]'),'xs-calculation.js':calculationMultiRuleScript};
const ops=[{kind:'repair-calculation-program',path:'index.html'},{kind:'repair-calculation-runtime',path:'xs-calculation.js'}];
const report={method:'static',beforeCount:3,afterCount:0,truncated:false,fixes:[{path:'index.html',code:'repair-calculation-program',componentId:'xs-calculation-1'},{path:'xs-calculation.js',code:'repair-calculation-runtime'}],historyRevision:12,runtimeUpgraded:true};
const receipt='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const quality={version:1,required:true,sourceRevision:13,pages:['contact.html','index.html'],staticPassed:true,issueCount:0,issues:[]};
const build=(options={})=>{const editor=createSourceEditor(before),reg=createRegeneration({editor,propose:async()=>({files:after,reviewRequired:true,executable:false,contextualEditing:true,operations:ops,repairReport:report,proposalId:receipt,qualityVerification:quality,...options})});return {editor,reg}};
test('historical formula recovery discloses revision and component, plus exact known runtime upgrade',async()=>{
 const {editor,reg}=build();const p=await reg.prepare('Repair website errors');expect(p.repairReport).toEqual(report);expect(p.qualityVerification).toEqual(quality);expect(editor.snapshot().files).toEqual(before);
});
test('refuse missing history, unknown component, unverified revision, missing quality plan or arbitrary runtime',async()=>{
 for(const bad of [{repairReport:{...report,historyRevision:undefined}},{repairReport:{...report,historyRevision:11}},{repairReport:{...report,runtimeUpgraded:false}},{repairReport:{...report,fixes:[{...report.fixes[0],componentId:'xs-calculation-9'},report.fixes[1]]}},{qualityVerification:undefined},{files:{...after,'xs-calculation.js':'unsafe()'}}]){
  const {reg,editor}=build(bad);await expect(reg.prepare('Repair website errors')).rejects.toThrow();expect(editor.snapshot().files).toEqual(before)
 }
});
