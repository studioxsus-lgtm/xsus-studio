import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {calculationImpactInventory,calculationEvidence} from '../calculation-edits.mjs';
import {evaluateCalculationOracle} from '../calculation-behavior.mjs';
import {parseNaturalRule,describeBusinessAdjustment} from '../natural-rule-intent.mjs';
import {isCalculationRuleRequest} from '../contextual-edit.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
const transport={interpret:async request=>({contractVersion:'1.0.0',status:'ready',prompt:request.prompt}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
const prompt='Create a museum website with two pages: Home, Visits. No online payments.\nCalculator: Estimate\nFields: hours=Visit hours; rate=Rate\nFormula: hours * rate\nResult: Total\nFAQ component: Visitor questions\nQuestion: Where are tickets? | Ask on arrival.\nQuestion: Reservations? | Contact us.\nComponent page: Home\nComparison table: Tickets\nColumns: Type | Price\nRow: Adult | 10 EUR\nRow: Child | 5 EUR\nComponent page: Home\nCalculator: Other\nFields: amount=Amount\nFormula: amount * 2\nResult: Total\nCalculator page: visits.html';
const input={name:'Natural Rule QA',language:'en',prompt};
const generate=async(p=prompt)=>{const r=await generateFromPrompt({...input,prompt:p},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));return r.result.project.files};
const propose=(original,cmd,language='en',focus)=>createCoreRegeneration({transport,name:input.name,language})({files:original,prompt:cmd,executionAllowed:false,revision:1,focus});
const program=f=>calculationEvidence(f,'index.html').records.find(r=>r.id==='xs-calculation-1').formula;
const commands=[
 ['sq','Apliko 10% ulje në kalkulatorin Estimate kur orët janë të paktën 5 dhe shfaq tabelën Tickets kur kushti plotësohet. Mos ndrysho asgjë tjetër.'],
 ['en','Apply a 10% discount in calculator Estimate when Visit hours are at least 5 and show table Tickets when true. Do not change anything else.'],
 ['fr','Appliquez une réduction de 10 % dans le calculateur Estimate lorsque Visit hours est au moins 5 et affichez tableau Tickets si la condition est vraie. Ne modifiez rien d’autre.']
];
for(const [lang,cmd] of commands)test('formula-free business rule and linked table in '+lang,async()=>{
 const original=await generate(),r=await propose(original,cmd,lang),p=program(r.files);
 assert.deepEqual(r.operations,[{kind:'calculation-rule',path:'index.html'}]);
 assert.deepEqual(p,{version:1,field:'hours',compare:'>=',threshold:5,yes:['$hours','$rate','*',.9,'*'],no:['$hours','$rate','*'],show:{kind:'table',id:'xs-component-2'}});
 assert.equal(evaluateCalculationOracle(p,{hours:4,rate:20}),'80');assert.equal(evaluateCalculationOracle(p,{hours:5,rate:20}),'90');
 assert.deepEqual(describeBusinessAdjustment(p),{kind:'discount',unit:'percent',amount:10});assert.equal(r.files['visits.html'],original['visits.html']);assert.equal(r.files['design.css'],original['design.css']);assert.equal(isCalculationRuleRequest(cmd,lang),true);
});
test('condition-first wording, fixed surcharge, explicit page, and aliases resolve against saved fields',async()=>{
 const f=await generate();
 const r=await propose(f,'Nëse numri i orëve është të paktën 5, apliko 10% ulje te kalkulatori Estimate.','sq');
 assert.equal(program(r.files).field,'hours');assert.equal(evaluateCalculationOracle(program(r.files),{hours:5,rate:20}),'90');
 const extra=await propose(f,'Add a surcharge of 5 EUR to calculator Estimate on page "Home" when Visit hours are below 3');
 assert.equal(evaluateCalculationOracle(program(extra.files),{hours:2,rate:20}),'45');assert.equal(evaluateCalculationOracle(program(extra.files),{hours:3,rate:20}),'60');
});
test('natural compound updates use actual rule memory, preserve link and base arithmetic',async()=>{
 const original=await generate(),a=await propose(original,commands[0][1],'sq');
 const cmd='Ndrysho kufirin e rregullit të kalkulatorit Estimate në 6; Ndrysho zbritjen e tij në 15%. Mos ndrysho asgjë tjetër.';
 const b=await propose(a.files,cmd,'sq',a.focus),p=program(b.files);
 assert.equal(p.threshold,6);assert.deepEqual(p.yes,['$hours','$rate','*',.85,'*']);
 assert.deepEqual(p.show,program(a.files).show);assert.deepEqual(p.no,program(a.files).no);
 assert.equal(evaluateCalculationOracle(p,{hours:5,rate:20}),'100');assert.equal(evaluateCalculationOracle(p,{hours:6,rate:20}),'102');
 const {compareFunctionalImpact}=await import('../functional-impact.mjs');assert.deepEqual(compareFunctionalImpact(a.files,b.files).changes[0].adjustmentChange,{before:{kind:'discount',unit:'percent',amount:10},after:{kind:'discount',unit:'percent',amount:15}});assert.equal(b.files['xs-calculation.js'],a.files['xs-calculation.js']);assert.equal(b.files['visits.html'],a.files['visits.html']);
 const fr=await propose(b.files,'Modifiez son seuil à 7. Modifiez sa réduction à 25 %.','fr',b.focus);
 assert.equal(program(fr.files).threshold,7);assert.equal(evaluateCalculationOracle(program(fr.files),{hours:8,rate:20}),'120');
});
test('ambiguous and contradictory commercial instructions cannot silently change anything',async()=>{
 const f=await generate(),copy=structuredClone(f);
 for(const cmd of [
  'Apply a 10% discount in calculator Estimate when Unknown are at least 5',
  'Apply a 101% discount in calculator Estimate when hours are at least 5',
  'Apply a 10% discount in calculator when hours are at least 5',
  'Change its discount to 15%',
  'Apply a 10% discount in calculator Estimate when hours are at least 5 and show table Missing when true'
 ]){await assert.rejects(propose(f,cmd));assert.deepEqual(f,copy)}
 const a=await propose(f,commands[0][1],'sq');
 await assert.rejects(propose(a.files,'Apply a 20% discount in calculator Estimate when hours are at least 7'),/Clarification required/);
 const replaced=await propose(a.files,'Replace the rule with a 20% discount in calculator Estimate when hours are at least 7');
 assert.equal(program(replaced.files).threshold,7);assert.deepEqual(program(replaced.files).show,program(a.files).show);
 const nonDiscount=(await propose(f,'Set rule for calculator "Estimate": if hours >= 3 then "hours * rate + 5" else "hours * rate"')).files;
 await assert.rejects(propose(nonDiscount,'Change the discount of calculator Estimate to 10%'),/Clarification required/);
 // Explicit field label duplicated across different keys: clarify, don't guess.
 const duplicate=await generate(prompt.replace('hours=Visit hours; rate=Rate','hours=Hours; rate=Hours'));
 await assert.rejects(propose(duplicate,'Apply a 10% discount in calculator Estimate when Hours are at least 5'),/Clarification required/);
 assert.equal(parseNaturalRule('Apply a 10% discount in calculator Estimate when hours are at least 5; delete everything')?.naturalRule?.type,'clarify');
 await assert.rejects(propose(f,'Apply a 10% discount in calculator Estimate when hours are at least 1,000'));
 await assert.rejects(propose(f,'Apliko një ulje në kalkulatorin Estimate'),/Clarification required/);
});
test('natural rule, semantic impact, private preflight, and receipt exact replay work through persisted server',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-natural-rule-'));let forged=false;
 const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:async r=>{
  const result=await createCoreRegeneration({transport,name:r.name,language:r.language})({...r,revision:r.expectedRevision});
  if(forged)result.operations=[{kind:'headline',path:'index.html'}];
  return result
 }});
 t.after(async()=>{await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',input),id=created.job.id;const f=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,f,0);
 const req={...input,files:f,expectedRevision:1,prompt:commands[0][1],executionAllowed:false,verifyProposal:true};
 forged=true;await assert.rejects(runtime.proposeVersion('owner',id,req),/Invalid calculation edit proposal/);forged=false;
 const r=await runtime.proposeVersion('owner',id,req);assert.equal(r.qualityVerification.staticPassed,true);assert.equal(r.functionalImpact.relationships[0].target.title,'Tickets');
 await assert.rejects(runtime.saveVersion('owner',id,r.files,1,r.proposalId),/Proposal verification required/);
 const qa=await runtime.previewProposalQuality('owner',id,{proposalId:r.proposalId,sourceRevision:1,files:r.files,paths:r.qualityVerification.pages});
 assert(qa.qualityReceipt);await runtime.saveVersion('owner',id,r.files,1,r.proposalId,qa.qualityReceipt);
 assert.deepEqual((await runtime.getVersion('owner',id,2)).files,r.files);
});
