import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {editWebsiteContextually} from '../contextual-edit.mjs';
import {splitEditInstructions} from '../compound-edit-intent.mjs';
import {calculationAnalysis} from '../calculation-edits.mjs';
import {auditGeneratedWebsite} from '../quality-audit.mjs';
const transport={interpret:async request=>({contractVersion:'1.0.0',status:'ready',prompt:request.prompt}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Home'}]}]}})};
const fixtures={
 en:'Build a museum website with two pages: Home, Contact. No online payments.',
 sq:'Krijo website për muze me dy faqe: Kreu, Kontakt. Pa pagesa online.',
 fr:'Créez un site de musée avec deux pages: Accueil, Contact. Sans paiements en ligne.'
};
const generate=async(language,prompt=fixtures[language])=>(await generateFromPrompt({name:'QA Compound',prompt,language},transport)).result.project.files;
const cases=[
 ['sq','Të lutem, shto faqen Galeria. Dua që faqja Kontakt të jetë më elegante. Ndrysho titullin kryesor e faqes Kreu në "Mirë se vini". Mos ndrysho asnjë nga faqet e tjera.','Mirë se vini'],
 ['en','1. Add the gallery page\n2. I want the Contact page to look more elegant\n3. Change the heading on page Home to "Welcome"\nDo not change anything else.','Welcome'],
 ['fr','Ajoutez la page Galerie. Je voudrais que la page Contact soit plus élégante. Modifiez le titre principal de la page Accueil en "Bienvenue". Ne modifiez pas les autres pages.','Bienvenue']
];
for(const [lang,prompt,title] of cases)test('atomic three-operation natural request with preservation in '+lang,async()=>{
 const original=await generate(lang),before=structuredClone(original);
 const out=editWebsiteContextually(prompt,original,lang);
 assert.deepEqual(out.operations,[{kind:'gallery',path:'gallery.html'},{kind:'page-style',path:'contact.html'},{kind:'headline',path:'index.html'}]);
 assert.match(out.files['contact.html'],/xs-assistant-page-elegant/);
 assert.match(out.files['index.html'],new RegExp('>'+title+'</h2>'));
 assert.doesNotMatch(out.files['index.html'],/xs-assistant-page-elegant/);
 assert.doesNotMatch(out.files['gallery.html'],/xs-assistant-page-elegant/);
 assert.deepEqual(original,before);assert(auditGeneratedWebsite(out.files).valid);
});
test('numbered and bullet lists keep quoted punctuation, conjunctions and decimal values',()=>{
 const prompt='1. Add page "Visit": "Hours 9.30. Add nothing to this copy."\n- Change the heading on page Home to "Welcome. And add joy."\n• Make the page Contact more elegant';
 const r=splitEditInstructions(prompt,'en');
 assert.equal(r.structured,true);assert.deepEqual(r.commands,['Add page "Visit": "Hours 9.30. Add nothing to this copy."','Change the heading on page Home to "Welcome. And add joy."','Make the page Contact more elegant']);
});
test('unsupported second instruction refuses the whole compound request with step number',async()=>{
 const original=await generate('en'),before=structuredClone(original);
 assert.throws(()=>editWebsiteContextually('Add a gallery. Delete all pages.',original,'en'),e=>e.message==='Clarification required'&&e.questions[0].includes('change 2'));
 assert.deepEqual(original,before);
});
test('unknown target in the third sentence leaves original unchanged',async()=>{
 const original=await generate('sq'),before=structuredClone(original);
 assert.throws(()=>editWebsiteContextually('Shto faqen Galeria. Bëje faqen Kontakt më elegante. Bëje faqen Missing më elegante.',original,'sq'),e=>e.message==='Clarification required'&&e.questions[0].includes('ndryshimin 3'));
 assert.deepEqual(original,before);
});
test('protected multi-edit preserves calculator runtime and unrelated original pages',async()=>{
 const original=await generate('en',fixtures.en+'\nCalculator: Estimate\nFields: hours=Hours; rate=Rate\nFormula: hours * rate\nResult: Total');
 const r=editWebsiteContextually('Could you add a gallery page? Then make it more elegant. Change the formula of calculator "Estimate" to "hours * rate + 5". Do not change anything else.',original,'en');
 assert.equal(r.operations.length,3);assert.equal(r.operations[1].path,'gallery.html');assert.equal(r.files['xs-calculation.js'],original['xs-calculation.js']);
 assert.equal(calculationAnalysis(r.files).calculators[0].formula,'((hours * rate) + 5)');
 assert(auditGeneratedWebsite(r.files).valid);
});
test('unquoted explicit content with an action-like sentence asks instead of swallowing a command',()=>{
 assert.throws(()=>splitEditInstructions('Add page Visits: We preserve heritage. Delete every page.','en'),e=>e.message==='Clarification required'&&e.questions[0].includes('change 1'));
});
