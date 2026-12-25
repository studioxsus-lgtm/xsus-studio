import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {calculationImpactInventory} from '../calculation-edits.mjs';
import {evaluateCalculationOracle} from '../calculation-behavior.mjs';
import {parseBusinessNumber} from '../business-number.mjs';
import {inputUnit,matchesBusinessUnit} from '../business-units.mjs';
import {parseNaturalRule} from '../natural-rule-intent.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
const transport={interpret:async request=>({contractVersion:'1.0.0',status:'ready',prompt:request.prompt}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
const base='Create a museum website with two pages: Home, Visits. No online payments.\nCalculator: Estimate\nFields: hours=Visit hours; rate=Rate\nFormula: hours * rate\nResult: Total\nComparison table: Tickets\nColumns: Type | Price\nRow: Adult | 12 EUR\nRow: Child | 5 EUR\nComponent page: Home';
const input={name:'QA Units',language:'en',prompt:base};
const generate=async(prompt=base)=>{const r=await generateFromPrompt({...input,prompt},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));return r.result.project.files};
const edit=(files,prompt,language='en',focus)=>createCoreRegeneration({transport,name:input.name,language})({files,prompt,executionAllowed:false,revision:1,focus});
const program=files=>calculationImpactInventory(files,'index.html').records[0].formula;
const first='Apply a 10% discount in calculator Estimate when Visit hours are at least 5 and show table Tickets when true';
test('exact word numbers, Belgian French, decimal words and ambiguity',()=>{
 for(const [text,n] of [['zero',0],['njëmbëdhjetë',11],['njëzet e pesë',25],['dyzet e një',41],['nëntëdhjetë e nëntë',99],['twenty-one',21],['one hundred',100],['quatre-vingt-dix-neuf',99],['soixante et onze',71],['septante et un',71],['nonante-neuf',99],['dy presje pesë',2.5],['seven point five',7.5],['deux virgule zéro cinq',2.05],['7,5',7.5],['-7.5',-7.5],['moins cinq',-5]])assert.equal(parseBusinessNumber(text),n,text);
 for(const bad of ['one hundred one','five dozen','about five','five or six','seven point twenty-five','1,000','1.000','1,000.00','1 000','one million','not five','7x'])assert(Number.isNaN(parseBusinessNumber(bad)),bad);
});
test('unit evidence is tied to actual field labels/keys and rejects contradictions and conversions',()=>{
 for(const [field,unit] of [[{key:'hours',label:'Visit hours'},'orë'],[{key:'input1',label:'Numri i biletave'},'tickets'],[{key:'quantity',label:'Number of tickets'},'billets'],[{key:'input1',label:'Duration (minutes)'},'minuta'],[{key:'price_eur',label:'Price'},'€'],[{key:'input1',label:'Age (months)'},'mois']])assert(matchesBusinessUnit(field,unit),JSON.stringify(field));
 for(const [field,unit] of [[{key:'hours',label:'Visit hours'},'minutes'],[{key:'hours',label:'Duration (minutes)'},'hours'],[{key:'input1',label:'Duration'},'hours'],[{key:'input1',label:'Rate per hour'},'hours'],[{key:'input1',label:'Price'},'EUR'],[{key:'input1',label:'Age'},'years'],[{key:'hours',label:'Duration (unknown)'},'hours']])assert(!matchesBusinessUnit(field,unit),JSON.stringify(field));
 assert.equal(inputUnit({key:'quantity',label:'Number of tickets'}),'ticket');
});
for(const [lang,prompt] of [
 ['sq','Apliko dhjetë për qind ulje në kalkulatorin Estimate kur orët janë pesë orë ose më shumë dhe shfaq tabelën Tickets kur kushti plotësohet.'],
 ['en','Apply a ten percent discount in calculator Estimate when Visit hours are five hours or more and show table Tickets when true.'],
 ['fr','Appliquez une réduction de dix pour cent dans le calculateur Estimate lorsque Visit hours est au moins cinq heures et affichez tableau Tickets si la condition est vraie.']
])test('matched number words, unit and actual rule outcome in '+lang,async()=>{
 const original=await generate(),r=await edit(original,prompt,lang),p=program(r.files);
 assert.equal(p.field,'hours');assert.equal(p.threshold,5);assert.equal(p.compare,'>=');assert.equal(p.show.kind,'table');
 assert.equal(evaluateCalculationOracle(p,{hours:4,rate:20}),'80');assert.equal(evaluateCalculationOracle(p,{hours:5,rate:20}),'90');assert.equal(evaluateCalculationOracle(p,{hours:6,rate:20}),'108');
 assert.equal(r.files['visits.html'],original['visits.html']);
});
test('decimal units, explicit comparison change and numeric words preserve original link and base',async()=>{
 const f=await generate(),a=await edit(f,first);
 const r=await edit(a.files,'Ndrysho kufirin e tij në shtatë presje pesë orë; Ndrysho zbritjen e tij në pesëmbëdhjetë për qind. Mos ndrysho asgjë tjetër.','sq',a.focus),p=program(r.files);
 assert.equal(p.threshold,7.5);assert.equal(p.compare,'>=');assert.deepEqual(p.show,program(a.files).show);assert.equal(evaluateCalculationOracle(p,{hours:7,rate:20}),'140');assert.equal(evaluateCalculationOracle(p,{hours:7.5,rate:20}),'127.5');
 const changed=await edit(r.files,'Change its condition to eight hours or less.','en',r.focus),c=program(changed.files);
 assert.equal(c.threshold,8);assert.equal(c.compare,'<=');assert.deepEqual(c.yes,p.yes);assert.deepEqual(c.no,p.no);assert.deepEqual(c.show,p.show);
 assert.equal(evaluateCalculationOracle(c,{hours:8,rate:20}),'136');assert.equal(evaluateCalculationOracle(c,{hours:9,rate:20}),'180');
});
test('natural calculator labels generated in v71 resolve ticket dimension, not price or unknown quantity',async()=>{
 const f=await generate('Create a museum website with two pages: Home, Visits. No online payments.\nAdd a calculator Ticket cost on page Home with fields Number of tickets and Price per ticket, multiply them.');
 const r=await edit(f,'Apliko dhjetë për qind ulje në kalkulatorin Ticket cost kur biletat janë të paktën pesë bileta.','sq');
 assert.equal(program(r.files).field,'input1');assert.equal(evaluateCalculationOracle(program(r.files),{input1:5,input2:12}),'54');
 await assert.rejects(edit(f,'Apliko dhjetë për qind ulje në kalkulatorin Ticket cost kur biletat janë të paktën pesë persona.','sq'),/Clarification required/);
});
test('unit mismatches, unsupported quantities, currency confusion and compound edits do not mutate saved files',async()=>{
 const f=await generate(),a=await edit(f,first),before=structuredClone(a.files);
 for(const prompt of [
 'Ndrysho kufirin e tij në 7 persona; Ndrysho zbritjen e tij në dhjetë për qind.',
 'Change its threshold to 420 minutes; Change its discount to 15%.',
 'Change its threshold to five dozen hours',
 'Change its threshold to 1,000 hours',
 'Change its threshold to seven EUR',
 'Change its threshold to seven imaginary units',
 'Change its condition to eight days or less',
 'Change its discount to one hundred one percent'
 ]){await assert.rejects(edit(a.files,prompt,'en',a.focus),/Clarification required/,prompt);assert.deepEqual(a.files,before)}
 const ambiguous=await generate(base.replace('hours=Visit hours; rate=Rate','hours=Duration (minutes); rate=Rate'));
 await assert.rejects(edit(ambiguous,'Apply a 10% discount in calculator Estimate when hours are at least five hours'),/Clarification required/);
 assert.equal(parseNaturalRule('Change its threshold to 7 imaginary units').naturalRule.type,'clarify');
 assert.equal(parseNaturalRule('Ndrysho zbritjen e tij në dhjetë përqind').naturalRule.amount,10);
 assert.equal(parseNaturalRule('Change its discount to ten per cent').naturalRule.amount,10);
});
test('numeric words in relative arithmetic, no grouping reinterpretation',async()=>{
 const f=await generate(),a=await edit(f,'Increase the total of calculator Estimate by twenty percent');
 assert.equal(evaluateCalculationOracle(program(a.files),{hours:5,rate:20}),'120');
 const sq=await edit(f,'Rrit rezultatin e kalkulatorit Estimate me pesë për qind','sq');assert.equal(evaluateCalculationOracle(program(sq.files),{hours:5,rate:20}),'105');
 await assert.rejects(edit(f,'Rrit rezultatin e kalkulatorit Estimate me 1,000 për qind','sq'),/Clarification required/);
});
test('authenticated saved revision rejects mixed mismatched units, and replays successful exact proposal',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-quantity-'));
 const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:async r=>createCoreRegeneration({transport,name:r.name,language:r.language})({...r,revision:r.expectedRevision})});
 t.after(async()=>{await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',input),id=created.job.id;const f=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,f,0);
 const req={...input,files:f,expectedRevision:1,prompt:first,executionAllowed:false};
 const a=await runtime.proposeVersion('owner',id,req);await runtime.saveVersion('owner',id,a.files,1,a.proposalId);
 const follow={...req,files:a.files,expectedRevision:2,language:'sq',prompt:'Ndrysho kufirin e tij në 7 persona; Ndrysho zbritjen e tij në 15%.'};
 await assert.rejects(runtime.proposeVersion('owner',id,follow),/Clarification required/);assert.equal((await runtime.listVersions('owner',id)).revision,2);assert.deepEqual((await runtime.getVersion('owner',id,2)).files,a.files);
 const good=await runtime.proposeVersion('owner',id,{...follow,prompt:'Ndrysho kufirin e tij në shtatë orë; Ndrysho zbritjen e tij në pesëmbëdhjetë për qind.',verifyProposal:true});
 const qa=await runtime.previewProposalQuality('owner',id,{proposalId:good.proposalId,sourceRevision:2,files:good.files,paths:good.qualityVerification.pages});await runtime.saveVersion('owner',id,good.files,2,good.proposalId,qa.qualityReceipt);
 const saved=await runtime.getVersion('owner',id,3);assert.equal(program(saved.files).threshold,7);assert.equal(evaluateCalculationOracle(program(saved.files),{hours:7,rate:20}),'119');
});
