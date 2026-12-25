import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {calculationEvidence} from '../calculation-edits.mjs';
import {evaluateCalculationOracle,createCalculationBehaviorPlan} from '../calculation-behavior.mjs';
import {parseNaturalRule} from '../natural-rule-intent.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
const transport={interpret:async request=>({contractVersion:'1.0.0',status:'ready',prompt:request.prompt}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
const prompt='Create a museum website with two pages: Home, Visits. No online payments.\nCalculator: Estimate\nFields: hours=Visit hours; rate=Rate\nFormula: hours * rate\nResult: Total\nFAQ component: Visitor questions\nQuestion: Where are tickets? | Ask on arrival.\nQuestion: Reservations? | Contact us.\nComponent page: Home\nComparison table: Tickets\nColumns: Type | Price\nRow: Adult | 10 EUR\nRow: Child | 5 EUR\nComponent page: Home\nCalculator: Other\nFields: amount=Amount\nFormula: amount * 2\nResult: Total\nCalculator page: visits.html';
const input={name:'Natural Rule QA',language:'en',prompt};
const generate=async(p=prompt)=>{const r=await generateFromPrompt({...input,prompt:p},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));return r.result.project.files};
const propose=(original,cmd,language='en',focus)=>createCoreRegeneration({transport,name:input.name,language})({files:original,prompt:cmd,executionAllowed:false,revision:1,focus});
const program=f=>calculationEvidence(f,'index.html').records.find(r=>r.id==='xs-calculation-1').formula;

import {calculationMultiRuleScript,calculationRuleScript,calculationScript,compileCalculationProgram,validCalculationProgram,trustedCalculationRuntime} from '../source-synthesis.mjs';
import {inspectPublicationSource,publicCsp} from '../publication.mjs';
import {compareFunctionalImpact} from '../functional-impact.mjs';
import {repairWebsite} from '../automatic-repair.mjs';
import {runInNewContext} from 'node:vm';
import {createHash} from 'node:crypto';
const andCommand='Zëvendëso rregullin me 10% ulje në kalkulatorin Estimate kur orët janë të paktën pesë orë dhe tarifa është të paktën njëzet dhe shfaq tabelën Tickets kur kushti plotësohet. Mos ndrysho asgjë tjetër.';
const orCommand='Replace the rule with a surcharge of 5 EUR in calculator Estimate when Visit hours are below 5 or Rate is at least twenty and show table Tickets when true.';
const single='Apply a 15% discount in calculator Estimate when Visit hours are at most 8 and show table Tickets when true.';
const compareValues=[{hours:4,rate:19},{hours:4,rate:20},{hours:5,rate:19},{hours:5,rate:20},{hours:6,rate:20}];
function verifyActual(program,expected){
 let output={textContent:'',getAttribute:k=>({'data-xs-calculation':JSON.stringify(program),'data-xs-empty':'empty','data-xs-undefined':'invalid'}[k])};
 const inputs=['hours','rate'].map(key=>{const listeners=[];return {value:'',get valueAsNumber(){return this.value===''?NaN:Number(this.value)},getAttribute:()=>key,addEventListener:(e,fn)=>listeners.push(fn),dispatchEvent:()=>listeners.forEach(f=>f())}});
 const section={hidden:false,style:{display:'',setProperty(k,v){this.display=v},removeProperty(){this.display=''}},getAttribute:k=>k==='data-xs-component'?'table':program.show.id};
 const box={querySelector:()=>output,querySelectorAll:()=>inputs};
 const doc={querySelectorAll:()=>[box],getElementById:id=>({closest:()=>id===program.show.id?section:box})};
 runInNewContext(calculationMultiRuleScript,{document:doc});
 assert.equal(output.textContent,'empty');
 for(const [i,v] of compareValues.entries()){
  inputs.forEach((f,j)=>{f.value=String(v[['hours','rate'][j]]);f.dispatchEvent()});assert.equal(output.textContent,expected[i][0]);assert.equal(section.hidden,!expected[i][1]);assert.equal(section.style.display,expected[i][1]?'':'none');
 }
 inputs[0].value='';inputs[0].dispatchEvent();assert.equal(output.textContent,'empty');assert.equal(section.hidden,false);
}
test('SQ combined conditions preserve linked table and old calculator page, exact runtime upgrade and actual event behavior',async()=>{
 const original=await generate(),v1=await propose(original,single),r=await propose(v1.files,andCommand,'sq',v1.focus),p=program(r.files);
 assert.deepEqual(p.conditions,[{field:'hours',compare:'>=',threshold:5},{field:'rate',compare:'>=',threshold:20}]);
 assert.equal(p.version,2);assert.equal(p.mode,'all');assert.deepEqual(p.show,program(v1.files).show);assert.equal(r.files['visits.html'],v1.files['visits.html']);assert.equal(r.files['design.css'],v1.files['design.css']);
 assert.equal(v1.files['xs-calculation.js'],calculationRuleScript);assert.equal(r.files['xs-calculation.js'],calculationMultiRuleScript);
 const expected=[['76',false],['80',false],['95',false],['90',true],['108',true]];
 compareValues.forEach((v,i)=>assert.equal(evaluateCalculationOracle(p,v),expected[i][0]));
 verifyActual(p,expected);
 verifyActual(program(v1.files),[['64.6',true],['68',true],['80.75',true],['85',true],['102',true]]);
 assert.equal(inspectPublicationSource(r.files,'index.html').ok,true);assert.equal(inspectPublicationSource({...r.files,'xs-calculation.js':calculationRuleScript},'index.html').ok,false);
 assert(publicCsp.includes(createHash('sha256').update(calculationMultiRuleScript).digest('base64')));
 const impact=compareFunctionalImpact(v1.files,r.files);assert.equal(impact.complete,true);assert.equal(impact.relationships[0].effect,'condition-changed');assert.deepEqual(impact.changes[0].conditionChange.after,{mode:'all',conditions:p.conditions});
 const qa=createCalculationBehaviorPlan(r.files,'index.html');assert.equal(qa.summary.ruleCases,6);assert.equal(qa.summary.caseCount,10);assert.equal(qa.summary.inconclusive,0);assert.equal(qa.records[0].cases.filter(c=>c.visible===true).length,5);
 const missing={...r.files};delete missing['xs-calculation.js'];assert.deepEqual(repairWebsite(missing).files,r.files);
});
test('OR fixed surcharge independently exercises each side and false branch',async()=>{
 const r=await propose(await generate(),orCommand),p=program(r.files);
 assert.equal(p.mode,'any');const expected=[['81',true],['85',true],['95',false],['105',true],['125',true]];
 compareValues.forEach((v,i)=>assert.equal(evaluateCalculationOracle(p,v),expected[i][0]));
 verifyActual(p,expected);
});
test('French conjunction with decimal words, and same field bounded range',async()=>{
 const f=await generate(),r=await propose(f,'Appliquez une réduction de dix pour cent dans le calculateur Estimate lorsque Visit hours est au moins cinq heures et Rate est au moins vingt.','fr');
 assert.equal(program(r.files).mode,'all');assert.equal(evaluateCalculationOracle(program(r.files),{hours:5,rate:20}),'90');
 const range=await propose(f,'Apply a 10% discount in calculator Estimate when hours are at least five hours and hours are at most eight hours.');
 const p=program(range.files);assert.equal(evaluateCalculationOracle(p,{hours:4,rate:20}),'80');assert.equal(evaluateCalculationOracle(p,{hours:5,rate:20}),'90');assert.equal(evaluateCalculationOracle(p,{hours:8,rate:20}),'144');assert.equal(evaluateCalculationOracle(p,{hours:9,rate:20}),'180');assert.equal(createCalculationBehaviorPlan(range.files,'index.html').summary.inconclusive,0);
});
test('invalid unit, missing field, ambiguous third comparison and ambiguous threshold edit fail without source mutation',async()=>{
 const original=await generate(),r=await propose(original,andCommand,'sq'),before=structuredClone(r.files);
 for(const cmd of [
  'Replace the rule with a 10% discount in calculator Estimate when hours are at least five people and rate is at least 20.',
  'Replace the rule with a 10% discount in calculator Estimate when hours are at least 5 and inventory is at least 20.',
  'Replace the rule with a 10% discount in calculator Estimate when hours are at least 5 and rate is at least 20 or hours are less than 10.',
  'Replace the rule with a 10% discount in calculator Estimate when hours are at least 8 and hours are below 5.',
  'Replace the rule with a 10% discount in calculator Estimate when hours are at least 5 or hours are below 5.',
  'Change its threshold to six hours.','Change its condition to at least 6 hours.'
 ]){await assert.rejects(propose(r.files,cmd,'en',r.focus),/Clarification required/,cmd);assert.deepEqual(r.files,before)}
 const changed=await propose(r.files,'Change its discount to 20%.','en',r.focus);assert.deepEqual(program(changed.files).conditions,program(r.files).conditions);assert.equal(evaluateCalculationOracle(program(changed.files),{hours:5,rate:20}),'80');assert.equal(changed.files['xs-calculation.js'],calculationMultiRuleScript);
});
test('explicit multi arithmetic contracts reject unknown field, malformed object, invalid mode or extra predicates',()=>{
 const p=compileCalculationProgram('if(hours >= 5 and rate >= 20, hours * rate * 0.9, hours * rate)',['hours','rate']);
 assert(validCalculationProgram(p));assert(!trustedCalculationRuntime(calculationRuleScript,p));assert(trustedCalculationRuntime(calculationMultiRuleScript,p));assert(!trustedCalculationRuntime(calculationScript,p));
 for(const bad of [{...p,mode:'xor'},{...p,conditions:[...p.conditions,p.conditions[0]]},{...p,conditions:[{...p.conditions[0],threshold:Infinity},p.conditions[1]]},{...p,conditions:[{...p.conditions[0],extra:1},p.conditions[1]]}])assert(!validCalculationProgram(bad));
 assert.throws(()=>compileCalculationProgram('if(hours >= 5 and unknown >= 20, hours * rate * 0.9, hours * rate)',['hours','rate']));
});
test('authenticated proposal exact replay, multi-condition quality plan, save and reload',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-multi-rule-'));
 const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:async r=>createCoreRegeneration({transport,name:r.name,language:r.language})({...r,revision:r.expectedRevision})});
 t.after(async()=>{await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',input),id=created.job.id;const f=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,f,0);
 const req={...input,files:f,expectedRevision:1,language:'sq',prompt:andCommand,executionAllowed:false,verifyProposal:true};
 const proposal=await runtime.proposeVersion('owner',id,req);const qa=await runtime.previewProposalQuality('owner',id,{proposalId:proposal.proposalId,sourceRevision:1,files:proposal.files,paths:proposal.qualityVerification.pages});
 const page=qa.pages.find(x=>x.path==='index.html');assert.equal(page.behavior.ruleCases,6);assert(page.html.includes(calculationMultiRuleScript));assert(page.html.includes('sha256-'+createHash('sha256').update(calculationMultiRuleScript).digest('base64')));
 await runtime.saveVersion('owner',id,proposal.files,1,proposal.proposalId,qa.qualityReceipt);const saved=await runtime.getVersion('owner',id,2);assert.equal(program(saved.files).mode,'all');assert.deepEqual(saved.files,proposal.files);
});
