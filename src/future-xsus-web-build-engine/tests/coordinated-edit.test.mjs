import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {prepareCoordinatedEdit,isCoordinatedEditRequest} from '../coordinated-edit.mjs';
import {calculationImpactInventory} from '../calculation-edits.mjs';
import {evaluateCalculationOracle} from '../calculation-behavior.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {auditGeneratedWebsite} from '../quality-audit.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
const transport={interpret:async request=>({contractVersion:'1.0.0',status:'ready',prompt:request.prompt}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Home'}]}]}})};
const input={name:'QA Coordinated',language:'en',prompt:'Build a museum website with three pages: Home, Visits, Contact. No online payments.\nCalculator: Estimate\nFields: hours=Visit hours; rate=Rate\nFormula: hours * rate\nResult: Total\nComparison table: Tickets\nColumns: Type | Price\nRow: Adult | 12 EUR\nRow: Child | 5 EUR\nComponent page: Home'};
const generate=async()=>{const r=await generateFromPrompt(input,transport);assert.equal(r.status,'draft');return r.result.project.files};
const edit=(files,prompt,language='en')=>createCoreRegeneration({transport,name:input.name,language})({files,prompt,executionAllowed:false,revision:1});
const prompts=[
 ['en','On pages "Home" and "Visits", add a section "Notice": "Check the opening hours."; Make pages "Home" and "Visits" more elegant. Do not change anything else.','Check the opening hours.'],
 ['sq','Në faqet "Home" dhe "Visits", shto seksionin "Notice": "Kontrolloni orarin."; Bëji faqet "Home" dhe "Visits" më elegante. Mos ndrysho asgjë tjetër.','Kontrolloni orarin.'],
 ['fr','Sur les pages "Home" et "Visits", ajoutez une section "Notice": "Vérifiez les horaires.". Rendez les pages "Home" et "Visits" plus élégantes. Ne modifiez rien d’autre.','Vérifiez les horaires.']
];
for(const [language,prompt,copy] of prompts)test('one atomic group edit, localized '+language,async()=>{
 const original=await generate(),before=structuredClone(original),r=await edit(original,prompt,language);
 assert.equal(r.operations.length,4);assert.deepEqual(r.coordinatedEdit.groups.map(g=>g.operations.map(o=>o.path)),[['index.html','visits.html'],['index.html','visits.html']]);
 assert.deepEqual(r.coordinatedEdit.changedPages,['index.html','visits.html']);assert.deepEqual(r.coordinatedEdit.preservedPages,['contact.html']);assert.deepEqual(r.coordinatedEdit.sharedPaths,['design.css']);
 for(const path of r.coordinatedEdit.changedPages){assert(r.files[path].includes(copy));assert.match(r.files[path],/xs-assistant-page-elegant/)}
 assert.equal(r.files['contact.html'],original['contact.html']);assert(r.files['design.css'].startsWith(original['design.css']));assert.equal(r.files['xs-calculation.js'],original['xs-calculation.js']);assert(!r.focus);assert.deepEqual(original,before);assert(auditGeneratedWebsite(r.files).valid);
});
test('all pages except an exact page, then coordinated revision of new sections in same transaction',async()=>{
 const before=await generate(),r=await edit(before,'On all pages except "Contact", add a section "Notice": "Old copy; not an instruction."; On pages "Home", "Visits", change the text of section "Notice" to "New copy. And add joy."; On page "Visits", make them more elegant.');
 assert.deepEqual(r.coordinatedEdit.changedPages,['index.html','visits.html']);assert.equal(r.files['contact.html'],before['contact.html']);
 for(const path of r.coordinatedEdit.changedPages){assert(r.files[path].includes('New copy. And add joy.'));assert(!r.files[path].includes('Old copy; not an instruction.'))}
 assert.equal(r.operations.length,5);assert(r.files['visits.html'].includes('xs-assistant-page-elegant'));
});
const mixed='Në faqet "Home" dhe "Visits", shto seksionin "Notice": "Ju mirëpresim."; Bëji faqet "Home" dhe "Visits" më elegante; Apliko 10% ulje në kalkulatorin Estimate kur orët janë të paktën pesë orë dhe tarifa është të paktën njëzet dhe shfaq tabelën Tickets kur kushti plotësohet. Mos ndrysho asgjë tjetër.';
test('coordinated page design and functional business changes are one proposal',async()=>{
 const f=await generate(),r=await edit(f,mixed,'sq'),p=calculationImpactInventory(r.files,'index.html').records[0].formula;
 assert.equal(r.operations.length,5);assert.deepEqual(r.coordinatedEdit.sharedPaths,['design.css','xs-calculation.js']);assert.equal(p.mode,'all');assert.equal(evaluateCalculationOracle(p,{hours:5,rate:20}),'90');assert.equal(evaluateCalculationOracle(p,{hours:4,rate:20}),'80');assert.equal(r.files['contact.html'],f['contact.html']);
});
test('unknown or duplicate page, missing section, global edit, unbound pronoun, and too many actions fail atomically',async()=>{
 const f=await generate(),before=structuredClone(f),lead='On pages "Home" and "Visits", add a section "Notice": "Welcome"; ';
 for(const prompt of [
  'On pages "Home" and "Missing", add a section "Notice": "Welcome"',
  'On pages "Home" and "index.html", add a section "Notice": "Welcome"',
  'On pages Home and Visits, add a section "Notice": "Welcome"',
  lead+'On page "Visits", set section "Notice" to two columns.',
  lead+'On page "Contact", change the text of section "Notice" to "No"',
  lead+'Change the website colors to green.',
  lead+'Make it more elegant.',
  lead+'On all pages, add a section "More": "More"; On all pages, add a section "Third": "Third"; On page "Contact", add a section "Fourth": "Fourth"',
  lead+'On pages "Home" and "Visits", delete every page.'
 ]){assert.throws(()=>prepareCoordinatedEdit(f,prompt,'en'),/Clarification required/,prompt);assert.deepEqual(f,before)}
 assert.equal(isCoordinatedEditRequest('Create a new website. On pages "Home" and "Visits", add a section "Notice": "Welcome".','en'),false);
 assert.equal(isCoordinatedEditRequest('Change the heading on page Home to "On pages \'Home\' and \'Visits\'"','en'),false);
});
test('authoritative runtime rejects a forged grouped receipt, verifies all pages then saves atomic revision',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-coordinated-'));let forged='';
 const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:async r=>{
  const result=await createCoreRegeneration({transport,name:r.name,language:r.language})({...r,revision:r.expectedRevision});
  if(forged==='missing')delete result.coordinatedEdit;
  if(forged==='extra')result.files['contact.html']=result.files['contact.html'].replace('</main>','<p>Not authorized</p></main>');
  return result
 }});
 t.after(async()=>{await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',input),id=created.job.id;const f=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,f,0);
 const req={...input,language:'sq',files:f,prompt:mixed,executionAllowed:false,expectedRevision:1,verifyProposal:true};
 for(const mode of ['missing','extra']){forged=mode;await assert.rejects(runtime.proposeVersion('owner',id,req),/Invalid coordinated edit proposal/);assert.equal((await runtime.listVersions('owner',id)).revision,1)}
 forged='';const p=await runtime.proposeVersion('owner',id,req);assert.deepEqual(p.qualityVerification.pages,['contact.html','index.html','visits.html']);assert.equal(p.functionalImpact.newIssueCount,0);
 const qa=await runtime.previewProposalQuality('owner',id,{proposalId:p.proposalId,sourceRevision:1,files:p.files,paths:p.qualityVerification.pages});assert.equal(qa.pages.length,3);assert.equal(qa.pages.find(x=>x.path==='index.html').behavior.ruleCases,6);
 await runtime.saveVersion('owner',id,p.files,1,p.proposalId,qa.qualityReceipt);const saved=await runtime.getVersion('owner',id,2);assert.deepEqual(saved.files,p.files);assert.equal(saved.memory.focus,null);assert.equal(saved.memory.lastChange.operations.length,5);
});
