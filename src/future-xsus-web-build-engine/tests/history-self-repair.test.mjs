import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {repairWebsite,prepareRepairProposal,assertRepairCalculationsPreserved,diagnoseWebsite} from '../automatic-repair.mjs';
import {calculationRuleScript,calculationMultiRuleScript,calculationScript} from '../source-synthesis.mjs';
import {evaluateCalculationOracle,createCalculationBehaviorPlan} from '../calculation-behavior.mjs';
import {calculationImpactInventory} from '../calculation-edits.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
const transport={interpret:async request=>({contractVersion:'1.0.0',status:'ready',prompt:request.prompt}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Home'}]}]}})};
const input={name:'QA History Repair',language:'en',prompt:'Build a museum website with three pages: Home, Visits, Contact. No online payments.\nCalculator: Estimate\nFields: hours=Visit hours; rate=Rate\nFormula: hours * rate\nResult: Total\nComparison table: Tickets\nColumns: Type | Price\nRow: Adult | 12 EUR\nRow: Child | 5 EUR\nComponent page: Home'};
const generate=async()=>{const r=await generateFromPrompt(input,transport);assert.equal(r.status,'draft');return r.result.project.files};
const edit=(files,prompt,language='en')=>createCoreRegeneration({transport,name:input.name,language})({files,prompt,executionAllowed:false,revision:1});
const rule='Apply a 10% discount in calculator Estimate when hours are at least 5 and rate is at least 20 and show table Tickets when true';
const fixture=async()=>(await edit(await generate(),rule)).files;
const formula=/\bdata-xs-calculation="[^"]*"/;
const damaged=(f,missing=false)=>({...f,'index.html':missing?f['index.html'].replace(/ data-xs-calculation="[^"]*"/,''):f['index.html'].replace(formula,'data-xs-calculation="BROKEN"')});
const program=f=>calculationImpactInventory(f,'index.html').records[0].formula;
test('recover corrupt or missing multi-condition formula from exact prior block; preserve newer unrelated text and all other source',async()=>{
 const good=await fixture();assert(diagnoseWebsite(good).valid);
 for(const missing of [false,true]){
  const broken=damaged(good,missing);broken['index.html']=broken['index.html'].replace('</main>','<p>Newer editorial copy.</p></main>');const snapshot=structuredClone(broken),history={revision:12,files:good};
  const r=repairWebsite(broken,{history});assert.equal(r.status,'ready',JSON.stringify(r.after));assert.equal(r.historyRevision,12);assert(r.after.valid);
  assert.deepEqual(r.changes,[{path:'index.html',code:'repair-calculation-program',componentId:'xs-calculation-1'}]);assert.equal(r.files['index.html'],good['index.html'].replace('</main>','<p>Newer editorial copy.</p></main>'));
  assert.deepEqual(broken,snapshot);assert.equal(r.files['contact.html'],good['contact.html']);assert.equal(r.files['xs-calculation.js'],good['xs-calculation.js']);
  assert.deepEqual(program(r.files),program(good));assert.equal(evaluateCalculationOracle(program(r.files),{hours:5,rate:20}),'90');assert.equal(createCalculationBehaviorPlan(r.files,'index.html').summary.caseCount,10);
  const p=prepareRepairProposal(broken,'sq',null,history);assert.equal(p.repairReport.historyRevision,12);assertRepairCalculationsPreserved(broken,p.files,'sq',history,p.repairReport);
 }
});
test('refuse recovery without prior evidence, invalid previous version, edited input label, or missing target; never overwrite a valid new formula',async()=>{
 const good=await fixture(),bad=damaged(good);
 for(const [f,h] of [[bad,undefined],[bad,{revision:1,files:bad}],[{...bad,'index.html':bad['index.html'].replace('Visit hours','Changed hours')},{revision:1,files:good}],[{...good,'index.html':good['index.html'].replace('id="xs-component-1"','id="gone"')},{revision:1,files:good}]]){
  const copy=structuredClone(f),r=repairWebsite(f,{history:h});assert.equal(r.status,'unresolved');assert.deepEqual(r.files,copy);assert.deepEqual(r.changes,[]);
 }
 const newRule=(await edit(good,'Replace the rule with a 20% discount in calculator Estimate when hours are at least 5 and rate is at least 20')).files;
 assert.equal(repairWebsite(newRule,{history:{revision:1,files:good}}).status,'clean');
});
test('recognize exact old trusted calculator interpreter and upgrade only when necessary; unknown script remains unresolved',async()=>{
 const good=await fixture();
 for(const old of [calculationScript,calculationRuleScript]){
  const mismatch={...good,'xs-calculation.js':old};
  const r=repairWebsite(mismatch);assert.equal(r.status,'ready',JSON.stringify(r.after));assert.equal(r.runtimeUpgraded,true);assert.equal(r.files['xs-calculation.js'],calculationMultiRuleScript);assert.deepEqual(r.files,good);
  const p=prepareRepairProposal(mismatch,'en');assertRepairCalculationsPreserved(mismatch,p.files,'en',undefined,p.repairReport);
 }
 const custom={...good,'xs-calculation.js':calculationRuleScript+'\n// custom'};
 assert.equal(repairWebsite(custom).status,'unresolved');
});
test('history and runtime recovery combine atomically; unresolved unrelated errors prevent partial save',async()=>{
 const good=await fixture(),bad={...damaged(good),'xs-calculation.js':calculationRuleScript},history={revision:4,files:good};
 const r=repairWebsite(bad,{history});assert.equal(r.status,'ready');assert.equal(r.historyRevision,4);assert(r.runtimeUpgraded);assert.deepEqual(r.files,good);
 const unsafe={...bad,'design.css':bad['design.css']+'a{'};const rejected=repairWebsite(unsafe,{history});assert.equal(rejected.status,'unresolved');assert.deepEqual(rejected.files,unsafe);
});
test('authenticated previous version, exact replay and mandatory all-page receipt before accepting historical formula recovery',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-history-repair-'));let forged=false;
 const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'||token==='other'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:async r=>{
  const result=await createCoreRegeneration({transport,name:r.name,language:r.language})({...r,revision:r.expectedRevision});
  if(forged)result.repairReport.historyRevision=1;
  return result
 }});
 t.after(async()=>{await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',input),id=created.job.id;const f=importArchive((await runtime.download('owner',id)).archive).files;
 await runtime.saveVersion('owner',id,f,0);const good=(await edit(f,rule)).files;await runtime.saveVersion('owner',id,good,1);const broken=damaged(good);broken['visits.html']=broken['visits.html'].replace('</main>','<p>Latest visit text.</p></main>');await runtime.saveVersion('owner',id,broken,2);
 const req={...input,files:broken,expectedRevision:3,prompt:'Kontrollo dhe riparo gabimet',executionAllowed:false,language:'sq'};
 await assert.rejects(runtime.proposeVersion('other',id,req));
 forged=true;await assert.rejects(runtime.proposeVersion('owner',id,req),/Invalid repair proposal/);forged=false;
 const p=await runtime.proposeVersion('owner',id,{...req,repairHistory:{revision:1,files:f}});assert.equal(p.repairReport.historyRevision,2);assert(p.qualityVerification.required);assert(p.qualityVerification.staticPassed);
 assert.deepEqual(p.files['index.html'],good['index.html']);assert.deepEqual(p.files['visits.html'],broken['visits.html']);
 await assert.rejects(runtime.saveVersion('owner',id,p.files,3,p.proposalId),/Proposal verification required/);assert.equal((await runtime.listVersions('owner',id)).revision,3);
 const qa=await runtime.previewProposalQuality('owner',id,{proposalId:p.proposalId,sourceRevision:3,files:p.files,paths:p.qualityVerification.pages});assert.equal(qa.pages.length,3);assert.equal(qa.pages.find(x=>x.path==='index.html').behavior.ruleCases,6);
 await runtime.saveVersion('owner',id,p.files,3,p.proposalId,qa.qualityReceipt);const saved=await runtime.getVersion('owner',id,4);
 assert.deepEqual(saved.files,p.files);assert.equal(saved.memory.lastChange.operations[0].kind,'repair-calculation-program');assert.deepEqual((await runtime.getVersion('owner',id,3)).files,broken);
 const mismatched={...saved.files,'xs-calculation.js':calculationRuleScript};await runtime.saveVersion('owner',id,mismatched,4);
 const upgrade=await runtime.proposeVersion('owner',id,{...req,files:mismatched,expectedRevision:5});assert.equal(upgrade.repairReport.runtimeUpgraded,true);assert(upgrade.qualityVerification.required);assert.equal(upgrade.repairReport.historyRevision,undefined);
 await assert.rejects(runtime.saveVersion('owner',id,upgrade.files,5,upgrade.proposalId),/Proposal verification required/);
 const second=await runtime.previewProposalQuality('owner',id,{proposalId:upgrade.proposalId,sourceRevision:5,files:upgrade.files,paths:upgrade.qualityVerification.pages});
 await runtime.saveVersion('owner',id,upgrade.files,5,upgrade.proposalId,second.qualityReceipt);assert.deepEqual((await runtime.getVersion('owner',id,6)).files,saved.files);
});
