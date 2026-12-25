import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseNaturalCreation} from '../natural-creation.mjs';
import {parseCalculations,calculationRuleScript} from '../source-synthesis.mjs';
import {prepareCalculatorAddition} from '../calculation-creation.mjs';
import {componentState,prepareComponentAddition} from '../component-synthesis.mjs';
import {calculationImpactInventory} from '../calculation-edits.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {createInteractiveBehaviorPlan} from '../filter-behavior.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {runInNewContext} from 'node:vm';
const transport={interpret:async request=>({contractVersion:'1.0.0',status:'ready',prompt:request.prompt}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
const base='Create a website for a museum with two pages: Home, Visits. No online payments.';
const calc='Shto kalkulatorin "Kostoja e biletave" në faqen "Visits" me fushat "Numri i biletave" dhe "Çmimi për biletë", shumëzoji dhe shfaq rezultatin "Totali".';
const table='Shto tabelën "Biletat" në faqen "Visits" me kolonat "Lloji" dhe "Çmimi", me rreshtat "I rritur" me "12 EUR", "Fëmijë" me "5 EUR".';
const faq='Shto FAQ "Pyetjet" në faqen "Visits" me pyetjen "Ku janë biletat?" dhe përgjigjen "Në recepsion".';
const contact='Shto formularin e kontaktit "Na pyet" në faqen "Visits".';
const existing='Calculator: Estimate\nFields: hours=Visit hours; rate=Rate\nFormula: if(hours >= 7, hours * rate * 0.9, hours * rate)\nResult: Total';
async function generate(prompt=base,language='en'){const r=await generateFromPrompt({name:'QA Creation',prompt,language},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));return r.result.project.files}
test('natural requests lower to deterministic arithmetic and exact labels without user formula or generated constants',()=>{
 for(const [language,prompt,operator] of [['sq',calc,'*'],['en','Add a calculator "Quote" on page "Home" with fields "Hours" and "Rate", add them.','+'],['fr','Ajoutez un calculateur "Devis" sur la page "Accueil" avec les champs "Heures" et "Tarif", divisez le premier par le second.','/'],['sq','Shto kalkulatorin "Mbetja" me fushat "Buxheti" dhe "Shpenzimet", zbrit të dytën nga e para.','-']]){
  const r=parseNaturalCreation(prompt,language);assert.deepEqual(r.plan.formula,['$input1','$input2',operator]);assert.equal(parseCalculations(prompt,language).plans.length,1);
 }
});
test('new website contains natural calculator, exact table, FAQ and real backend contact capability',async()=>{
 const files=await generate(base+'\n'+[calc,table,faq,contact].join('\n'));
 const r=calculationImpactInventory(files,'visits.html');assert(r.complete);assert.deepEqual(r.records[0].fields.map(f=>f.label),['Numri i biletave','Çmimi për biletë']);
 const state=componentState(files,'visits.html');assert(state.ok);assert.deepEqual(state.blocks.map(b=>b.kind),['table','faq','contact']);assert.deepEqual(state.blocks[0].rows,[['I rritur','12 EUR'],['Fëmijë','5 EUR']]);assert.equal(inspectPublicationSource(files,'visits.html').ok,true);assert.match(files['visits.html'],/type="submit" disabled/);
 assert.equal(createInteractiveBehaviorPlan(files,'visits.html').summary.sourceProblems,0);
 const program=r.records[0].formula,out={textContent:'',getAttribute:k=>({'data-xs-calculation':JSON.stringify(program),'data-xs-empty':'missing','data-xs-undefined':'invalid'}[k])};
 const inputs=[{value:'3',valueAsNumber:3,getAttribute:()=> 'input1',addEventListener(){}},{value:'12',valueAsNumber:12,getAttribute:()=> 'input2',addEventListener(){}}];
 runInNewContext(files['xs-calculation.js'],{document:{querySelectorAll:()=>[{querySelector:()=>out,querySelectorAll:()=>inputs}]}});assert.equal(out.textContent,'36');
});
test('add calculator without downgrading an existing conditional runtime; preserve original source and IDs',async()=>{
 const f=await generate(base+'\n'+existing),before=structuredClone(f);
 const a=prepareCalculatorAddition(f,calc+' Mos ndrysho asgjë tjetër.','sq');
 assert.deepEqual(f,before);assert.equal(a.files['index.html'],f['index.html']);assert.equal(a.files['xs-calculation.js'],calculationRuleScript);assert.equal(a.files['design.css'],f['design.css']);
 const old=calculationImpactInventory(f,'index.html'),newCalc=calculationImpactInventory(a.files,'visits.html');assert.notEqual(old.records[0].id,newCalc.records[0].id);assert.deepEqual(calculationImpactInventory(a.files,'index.html'),old);
 assert.throws(()=>prepareCalculatorAddition(a.files,calc,'sq'),/Clarification required/);
 const second=prepareCalculatorAddition(a.files,calc.replace('Kostoja e biletave','Kostoja tjetër'),'sq');
 assert.equal(calculationImpactInventory(second.files,'visits.html').records.length,2);
});
test('reject ambiguous missing operands, unknown pages, duplicate labels, unauthorized text, incompatible runtime and malformed table rows',async()=>{
 const f=await generate(),bad=[calc.replace('shumëzoji','bëje'),calc.replace('Çmimi për biletë','Numri i biletave'),calc.replace('Visits','Missing'),calc+' Delete all pages.',calc.replace('shumëzoji','shumëzoji dhe dërgo të dhënat')];
 for(const p of bad)assert.throws(()=>prepareCalculatorAddition(f,p,'sq'),/Clarification required/,p);
 assert.throws(()=>prepareCalculatorAddition({...f,'xs-calculation.js':'evil()'},calc,'sq'),/Clarification required/);
 for(const p of [table.replace('"5 EUR"',''),table.replace(/\.$/,' dhe'),table.replace('"Fëmijë"','"<script>bad</script>"')])assert.throws(()=>prepareComponentAddition(f,p,'sq'),/Clarification required/);
 const excluded=await generate(base+' No contact forms.');assert.throws(()=>prepareComponentAddition(excluded,contact,'sq'),/Clarification required/);
});
test('EN FR creation preserves exact facts; exclusions prevent silent generation',async()=>{
 for(const [lang,prompt] of [['en','Add a table "Tickets" on page "Home" with columns "Type" and "Price" and rows "Adult" with "12 EUR" and "Child" with "5 EUR".'],['fr','Ajoutez un tableau "Billets" sur la page "Accueil" avec les colonnes "Type" et "Prix" et les lignes "Adulte" avec "12 EUR" et "Enfant" avec "5 EUR".']]){
  const f=await generate();const r=prepareComponentAddition(f,prompt,lang);assert.equal(componentState(r.files,'index.html').blocks[0].rows[1][1],'5 EUR');
 }
 const r=await generateFromPrompt({name:'QA',prompt:base+' No calculator.\n'+calc,language:'sq'},transport);assert.equal(r.status,'clarification_required');
});
test('authenticated proposal replays addition from saved bytes, rejects forged claim, saves real new calculator and focus',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-creation-'));let forged=false;
 const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>({id:token}),generate:input=>generateFromPrompt(input,transport),regenerate:async input=>{
  const r=await createCoreRegeneration({transport,name:input.name,language:input.language})({...input,revision:input.expectedRevision});
  if(forged){r.operations=[];r.files['index.html']=r.files['index.html'].replace('</main>','<p>Not authorized</p></main>')}return r;
 }});
 t.after(async()=>{await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',{name:'QA Creation',language:'en',prompt:base+'\n'+existing}),id=created.job.id;
 const files=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,files,0);
 const req={name:'QA Creation',language:'sq',files,expectedRevision:1,prompt:calc,executionAllowed:false};
 forged=true;await assert.rejects(runtime.proposeVersion('owner',id,req),/Invalid calculator addition proposal/);forged=false;
 await assert.rejects(runtime.proposeVersion('other',id,req));const r=await runtime.proposeVersion('owner',id,req);
 assert.equal(r.operations[0].kind,'add-calculator');assert.equal((await runtime.listVersions('owner',id)).revision,1);
 await runtime.saveVersion('owner',id,r.files,1,r.proposalId);assert.equal((await runtime.listVersions('owner',id)).revision,2);assert.equal(r.focus.name,'Kostoja e biletave');
 assert.equal((await runtime.getPublication('owner',id)).published,false);
});
test('ordinary same-line creation with unquoted names and fields keeps the original website brief',async()=>{
 const p='Add a calculator Ticket cost on page Visits with fields Number of tickets and Price per ticket, multiply them.';
 const f=await generate(base+' '+p);
 const r=calculationImpactInventory(f,'visits.html');assert.equal(r.records[0].title,'Ticket cost');assert.deepEqual(r.records[0].fields.map(f=>f.label),['Number of tickets','Price per ticket']);
 assert.equal(parseNaturalCreation('Add a calculator Quote with fields Hours and Rate and Materials, multiply them.','en').invalid,true);
 const r2=await generateFromPrompt({name:'QA',prompt:base+' No tables. '+table,language:'en'},transport);assert.equal(r2.status,'clarification_required');
});
