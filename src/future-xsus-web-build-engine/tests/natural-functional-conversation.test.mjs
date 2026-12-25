import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {editWebsiteContextually} from '../contextual-edit.mjs';
import {calculationAnalysis,calculationEvidence} from '../calculation-edits.mjs';
import {filterSourceState} from '../filter-synthesis.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
const transport={interpret:async request=>({contractVersion:'1.0.0',status:'ready',prompt:request.prompt}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
const prompt='Create a repair workshop website with two pages: Home, Contact. No online payments.\nCalculator: Repair estimate\nFields: hours=Hours; rate=Rate; parts=Parts\nFormula: hours * rate + parts\nResult: Total\nCalculator page: index.html\nFilter list: Services directory\nEntry: Inspection | Diagnostics | Check the equipment\nEntry: Cable repair | Repairs | Replace damaged cable\nEntry: Maintenance | Diagnostics | Scheduled maintenance review';
const generate=async(suffix='')=>{const r=await generateFromPrompt({name:'QA Natural Conversation',language:'en',prompt:prompt+suffix},transport);assert.equal(r.status,'draft');return r.result.project.files};
const edit=(files,prompt,lang='en',focus)=>editWebsiteContextually(prompt,files,lang,{focus});
const result=files=>calculationAnalysis(files).calculators[0].formula;
const entries=files=>filterSourceState(files,'index.html').blocks[0].entries;
const evaluate=(files,values)=>{let stack=[];for(const t of calculationEvidence(files,'index.html').records[0].formula){if(typeof t==='number')stack.push(t);else if(t.startsWith('$'))stack.push(values[t.slice(1)]);else{const b=stack.pop(),a=stack.pop();stack.push(t==='+'?a+b:t==='-'?a-b:t==='*'?a*b:a/b)}}return stack[0]};
for(const [lang,prompt,followup,entry] of [
 ['en','Could you increase the total of calculator Repair estimate by 10% and add entry Battery test with category Diagnostics and description Check battery voltage to list Services directory. Do not change anything else.','Rename entry Battery test in this list to Battery inspection.','Battery inspection'],
 ['sq','Të lutem rrit rezultatin e kalkulatorit Repair estimate me 10 për qind dhe shto artikullin Battery test me kategori Diagnostics dhe përshkrim Check battery voltage në listën Services directory. Mos ndrysho asgjë tjetër.','Riemërto artikullin Battery test në këtë listë në Battery inspection.','Battery inspection'],
 ['fr','Pouvez-vous augmenter le résultat du calculateur Repair estimate de 10 % et ajouter entrée Battery test avec catégorie Diagnostics et description Check battery voltage dans la liste Services directory. Ne modifiez rien d’autre.','Renommez entrée Battery test dans cette liste en Battery inspection.','Battery inspection']
])test('natural compound request and followup without quotes: '+lang,async()=>{
 const original=await generate(),r=edit(original,prompt,lang);
 assert.deepEqual(r.operations.map(o=>o.kind),['calculation-formula','filter-add-entry']);assert.equal(evaluate(r.files,{hours:3,rate:20,parts:15}),82.5);
 assert.equal(entries(r.files).length,4);assert.equal(entries(r.files).at(-1).title,'Battery test');
 for(const p of Object.keys(original))if(p!=='index.html')assert.equal(original[p],r.files[p]);
 const next=edit(r.files,followup,lang,r.focus);assert.equal(entries(next.files).at(-1).title,entry);assert.equal(result(next.files),result(r.files));
 assert.equal(entries(original).length,3);
});
test('relative fixed and percentage adjustments operate on saved expression without replacing fields',async()=>{
 const original=await generate(),first=edit(original,'Add 10 to the total of calculator Repair estimate');
 assert.equal(evaluate(first.files,{hours:3,rate:20,parts:15}),85);
 const second=edit(first.files,'Reduce its total by 10%', 'en', first.focus);
 assert.equal(evaluate(second.files,{hours:3,rate:20,parts:15}),76.5);
 assert.deepEqual(entries(second.files),entries(original));assert.equal(second.files['xs-calculation.js'],original['xs-calculation.js']);
});
test('ambiguity, conditional or destructive language and unsupported arithmetic fail closed',async()=>{
 const f=await generate('\nCalculator: Other estimate\nFields: hours=Hours; rate=Rate\nFormula: hours * rate\nResult: Total\nCalculator page: contact.html\nFilter list: Other services\nEntry: A | One | Description A\nEntry: B | Two | Description B\nFilter list page: contact.html'),before=JSON.stringify(f);
 for(const cmd of ['Increase the total of calculator by 10%', 'Increase the total of calculator Unknown by 10%', 'Reduce its total by 10%', 'Reduce the total of calculator Repair estimate by 110%', 'Increase the total of calculator Repair estimate by 10% if the customer is new','Remove entry Inspection from the list','Add entry Battery with category Diagnostics and description Check battery to list Services directory. Increase the total of calculator by 10%']){
  assert.throws(()=>edit(f,cmd),undefined,cmd);assert.equal(JSON.stringify(f),before);
 }
 const scoped=edit(f,'Increase the total of calculator on page Contact by 5');
 assert.equal(scoped.operations[0].path,'contact.html');assert.equal(scoped.files['index.html'],f['index.html']);
});
test('exact replay rejects unrequested changes in natural arithmetic proposal',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-natural-edit-'));let forged=false;
 const opts={directory,verifyIdentity:async token=>token==='a'?{id:'owner'}:null,generate:input=>generateFromPrompt(input,transport),regenerate:async input=>{const r=await createCoreRegeneration({transport,name:input.name,language:input.language})({...input,revision:input.expectedRevision});if(forged==='kind')r.operations=[{kind:'headline',path:'index.html'}];else if(forged)r.files['contact.html']=r.files['contact.html'].replace('</main>','<p>Not authorized</p></main>');return r}};
 const runtime=await createPersistentRuntime(opts);t.after(async()=>{await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('a',{name:'QA Natural Conversation',language:'en',prompt}),id=created.job.id;const f=importArchive((await runtime.download('a',id)).archive).files;await runtime.saveVersion('a',id,f,0);
 const req={name:'QA Natural Conversation',language:'en',files:f,expectedRevision:1,prompt:'Increase the total of calculator Repair estimate by 10%',executionAllowed:false};
 forged=true;await assert.rejects(runtime.proposeVersion('a',id,req),/Invalid calculation edit proposal/);forged='kind';await assert.rejects(runtime.proposeVersion('a',id,req),/Clarification required/);forged=false;
 const r=await runtime.proposeVersion('a',id,req);assert.equal((await runtime.listVersions('a',id)).revision,1);
 await runtime.saveVersion('a',id,r.files,1,r.proposalId);assert.deepEqual((await runtime.getVersion('a',id,2)).files,r.files);
});
test('alternative word order and localized decimals preserve the saved arithmetic',async()=>{
 const original=await generate();
 for(const [lang,prompt,expected] of [
  ['sq','Rrit me 10% rezultatin e kalkulatorit Repair estimate',82.5],
  ['en','Make the total of calculator Repair estimate 10% higher',82.5],
  ['fr','J’aimerais que le résultat du calculateur Repair estimate augmente de 10 %',82.5],
  ['sq','Rrit rezultatin e kalkulatorit Repair estimate me 2,5',77.5],
  ['fr','Augmentez le résultat du calculateur Repair estimate de 2,5',77.5],
 ]){
  assert.equal(evaluate(edit(original,prompt,lang).files,{hours:3,rate:20,parts:15}),expected,prompt);
 }
 assert.throws(()=>edit(original,'Increase the total of calculator Repair estimate by 1,000'),/Clarification required/);
});
