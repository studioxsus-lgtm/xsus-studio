import {it,expect} from 'vitest';
import {componentRepairTypes,componentLink} from '../../assets/js/xsus-web/workspace/component-repair-contract.mjs';
import {checkedGeneratedRepair} from '../../assets/js/xsus-web/workspace/generated-repair-contract.mjs';
import {createSourceEditor} from '../../assets/js/xsus-web/workspace/source-editor.mjs';
import {createRegeneration} from '../../assets/js/xsus-web/workspace/regeneration.mjs';
const page=(kind)=>'<html lang="en"><head><title>QA</title></head><body><main><h1>QA</h1><section data-xs-component="'+kind+'">Preserved component</section></main></body></html>';
const damaged={'index.html':page('wizard'),'prices.html':page('configurator'),'design.css':'body{color:black}'};
const repaired={...damaged},fixes=[];
for(const [i,t] of componentRepairTypes.entries()){
 const path=i===0?'index.html':'prices.html';
 repaired[path]=damaged[path].replace('</body>',componentLink(path,t)+'</body>');
 repaired[t.file]=t.script;repaired['design.css']+=t.css;
 fixes.push({path:t.file,code:'repair-'+t.kind+'-runtime'},{path:'design.css',code:'repair-'+t.kind+'-style'},{path,code:'repair-'+t.kind+'-reference'});
}
const report={method:'static',beforeCount:12,afterCount:0,truncated:false,generatedRecovery:true,fixes};
const qualityVerification={version:1,required:true,sourceRevision:2,pages:['index.html','prices.html'],staticPassed:true,issues:[],issueCount:0};
it('accepts only missing approved component runtime and exact reference/style changes',()=>{
 expect(checkedGeneratedRepair(report,damaged,repaired)).toBe(true);
 for(const forged of [
 {...repaired,'xs-wizard.js':'void 0'},
 {...repaired,'xs-configurator.js':repaired['xs-configurator.js']+'\n// custom'},
 {...repaired,'prices.html':repaired['prices.html'].replace('Preserved component','Changed')},
 {...repaired,'index.html':repaired['index.html'].replace('xs-wizard.js','unknown.js')},
 {...repaired,'design.css':repaired['design.css']+'body{display:none}'}
 ])expect(()=>checkedGeneratedRepair(report,damaged,forged)).toThrow('Invalid generated repair evidence');
 expect(()=>checkedGeneratedRepair(report,{...damaged,'xs-wizard.js':'modified'},repaired)).toThrow();
});
it('requires a quality gate before accepting a generated component repair',async()=>{
 const candidate={reviewRequired:true,executable:false,contextualEditing:true,files:repaired,operations:[{kind:'repair-generated-code'}],repairReport:report,proposalId:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',qualityVerification};
 const editor=createSourceEditor(damaged);const r=createRegeneration({editor,propose:async()=>candidate});
 const p=await r.prepare('Check and repair website errors');expect(p.repairReport.fixes.length).toBe(6);expect(p.qualityVerification.required).toBe(true);expect(editor.snapshot().files).toEqual(damaged);
 for(const bad of [{...candidate,qualityVerification:undefined},{...candidate,repairReport:{...report,generatedRecovery:undefined}},{...candidate,files:{...repaired,'xs-configurator.js':'unsafe()'}}]){
  await expect(createRegeneration({editor,propose:async()=>bad}).prepare('Check and repair website errors')).rejects.toThrow();
 }
});
