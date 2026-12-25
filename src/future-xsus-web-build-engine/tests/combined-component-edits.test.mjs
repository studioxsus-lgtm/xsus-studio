import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {componentState} from '../component-synthesis.mjs';
import {filterSourceState} from '../filter-synthesis.mjs';
import {calculationAnalysis} from '../calculation-edits.mjs';
import {tableSortScript} from '../table-sort-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';import {tmpdir} from 'node:os';
const transport={interpret:async r=>({contractVersion:'1.0.0',status:'ready',prompt:r.prompt}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
const prompt='Create a museum website with three pages: Home, Visits, Contact. No online payments.\nCalculator: Estimate\nFields: hours=Hours; rate=Rate\nFormula: hours * rate\nResult: Total\nFilter list: Exhibitions\nEntry: Paintings | Art | Gallery collection\nEntry: Coins | History | Historical collection\nFilter list page: visits.html\nFAQ component: Visitor questions\nQuestion: Where are tickets? | Ask on arrival.\nQuestion: Are reservations required? | Contact us.\nComponent page: Home\nComparison table: Tickets\nColumns: Type | Price\nRow: Adult | 10 EUR\nRow: Child | 5 EUR\nComponent page: Home';
const input={name:'QA mixed museum',language:'en',prompt};
const generate=async()=>{const r=await generateFromPrompt(input,transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));return r.result.project.files};
const propose=(original,cmd,language='en',focus)=>createCoreRegeneration({transport,name:input.name,language})({files:original,prompt:cmd,executionAllowed:false,revision:1,focus});
const commands=[
 ['en','Enable sorting in table Tickets. Change cell "Price" in row "Adult" of this table to "12 EUR". Add entry "Maps" with category "History" and description "Old maps" to list "Exhibitions". Change the formula of calculator "Estimate" to "hours * rate + 10". Change the heading on page Home to "Museum visits". Change the answer to question "Where are tickets?" in FAQ Visitor questions to "At reception." Do not change anything else.'],
 ['sq','Aktivizo renditjen në tabelën Tickets. Ndrysho qelizën "Price" në rreshtin "Adult" e kësaj tabele në "12 EUR". Shto artikullin "Maps" me kategori "History" dhe përshkrim "Old maps" në listën "Exhibitions". Ndrysho formulën e kalkulatorit "Estimate" në "hours * rate + 10". Ndrysho titullin kryesor e faqes index.html në "Museum visits". Ndrysho përgjigjen e pyetjes "Where are tickets?" në FAQ Visitor questions në "At reception." Mos ndrysho asgjë tjetër.'],
 ['fr','Activez le tri dans le tableau Tickets. Modifiez la cellule "Price" dans la ligne "Adult" de ce tableau à "12 EUR". Ajoutez entrée « Maps » avec catégorie « History » et description « Old maps » dans la liste « Exhibitions ». Modifiez la formule du calculateur "Estimate" en "hours * rate + 10". Modifiez le titre de la page index.html en "Museum visits". Modifiez la réponse à la question "Where are tickets?" dans la FAQ Visitor questions en "At reception." Ne modifiez rien d’autre.']
];
for(const [lang,cmd] of commands)test('combined atomic edits through core: '+lang,async()=>{
 const original=await generate(),before=structuredClone(original),r=await propose(original,cmd,lang);
 assert.deepEqual(r.operations.map(o=>o.kind),['component-table-sort','component-table-cell','filter-add-entry','calculation-formula',lang==='fr'?'title':'headline','component-faq-answer']);
 const blocks=componentState(r.files,'index.html').blocks;
 assert.equal(blocks.find(b=>b.kind==='table').rows[0][1],'12 EUR');
 assert.equal(blocks.find(b=>b.kind==='table').sortable,true);
 assert.equal(blocks.find(b=>b.kind==='faq').items[0][1],'At reception.');
 assert.equal(filterSourceState(r.files,'visits.html').blocks[0].entries.at(-1).title,'Maps');
 assert.equal(calculationAnalysis(r.files).calculators[0].formula,'((hours * rate) + 10)');
 assert.match(r.files['index.html'],/Museum visits/);
 assert.equal(r.files['xs-table-sort.js'],tableSortScript);
 assert.equal(r.files['contact.html'],original['contact.html']);
 assert.equal(r.files['xs-filter.js'],original['xs-filter.js']);
 assert.equal(r.files['xs-calculation.js'],original['xs-calculation.js']);
 assert.deepEqual(original,before);assert.equal(r.publicationAuthorized,false);assert.equal(r.reviewRequired,true);
 assert.deepEqual(r.focus,{kind:'faq',path:'index.html',name:'Visitor questions'});
 const reverse=await propose(r.files,'Disable sorting in table Tickets. Change the heading on page Home to "Visit the museum".');
 assert.deepEqual(reverse.removedPaths,['xs-table-sort.js']);assert.equal(reverse.files['xs-table-sort.js'],undefined);
});
test('invalid later action never mutates the source, including typed focus crossing',async()=>{
 const f=await generate(),before=structuredClone(f);
 for(const cmd of [
  'Enable sorting in table Tickets. Change the formula of calculator Estimate to "unknown * rate"',
  'Enable sorting in table Tickets. Change the heading on page Home to "Museum visits". Change cell "Price" in row "Adult" of this table to "12 EUR"',
  'Enable sorting in table Tickets. Make the whole website more elegant',
  'Enable sorting in table Tickets. Remove entry "Missing" from list "Exhibitions"'
 ]){await assert.rejects(propose(f,cmd),undefined,cmd);assert.deepEqual(f,before)}
});
test('server independently replays mixed intent, rejects forged files, operation labels and mode',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-mixed-'));let forged='';
 const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:async r=>{
  const result=await propose(r.files,r.prompt,r.language,r.focus);
  if(forged==='file')result.files['contact.html']=result.files['contact.html'].replace('</main>','<p>Not authorized</p></main>');
  if(forged==='ops')result.operations=[{kind:'headline',path:'index.html'}];
  if(forged==='mode')result.mode='replacement-draft';
  return result
 }});
 t.after(async()=>{await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',input),id=created.job.id;const f=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,f,0);
 const req={...input,files:f,expectedRevision:1,prompt:commands[0][1],executionAllowed:false};
 for(const value of ['file','ops','mode']){forged=value;await assert.rejects(runtime.proposeVersion('owner',id,req),/Invalid component edit proposal/);assert.equal((await runtime.listVersions('owner',id)).revision,1)}
 forged='';const r=await runtime.proposeVersion('owner',id,req);assert.equal((await runtime.listVersions('owner',id)).revision,1);
 await runtime.saveVersion('owner',id,r.files,1,r.proposalId);
 assert.deepEqual((await runtime.getVersion('owner',id,2)).files,r.files);
 assert.equal((await runtime.getPublication('owner',id)).published,false);
});
test('mixed scoped design and form fields preserve other pages and native features',async()=>{
 const original=await generate();
 const cmd='Enable sorting in table Tickets. Change the field label "hours" in calculator "Estimate" to "Visit hours". Make the Visits page more elegant. Change the answer to question "Where are tickets?" in FAQ Visitor questions to "At reception." Do not change anything else.';
 const r=await propose(original,cmd);
 assert.deepEqual(r.operations.map(o=>o.kind),['component-table-sort','calculation-input-label','page-style','component-faq-answer']);
 assert.equal(calculationAnalysis(r.files).calculators[0].fields[0].label,'Visit hours');
 assert.match(r.files['visits.html'],/xs-assistant-page-elegant/);
 assert.doesNotMatch(r.files['index.html'],/xs-assistant-page-elegant/);
 assert.equal(r.files['contact.html'],original['contact.html']);
 assert.equal(r.files['xs-calculation.js'],original['xs-calculation.js']);
 assert(r.files['design.css'].startsWith(original['design.css']));
 const focus={kind:'table',path:'index.html',name:'Tickets'};
 const follow=await propose(r.files,'Çaktivizo renditjen në këtë tabelë. Ndrysho titullin kryesor e faqes index.html në "Vizitat".','sq',focus);
 assert.deepEqual(follow.removedPaths,['xs-table-sort.js']);
 assert.match(follow.files['index.html'],/Vizitat/);
});
