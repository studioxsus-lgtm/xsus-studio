import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {editWebsiteContextually} from '../contextual-edit.mjs';
import {auditGeneratedWebsite} from '../quality-audit.mjs';
import {extractPreservationRequest,normalizeNaturalCommand} from '../natural-edit-request.mjs';
import {calculationAnalysis} from '../calculation-edits.mjs';
const transport={interpret:async request=>({contractVersion:'1.0.0',status:'ready',prompt:request.prompt}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Home'}]}]}})};
const fixtures={
 en:'Build a museum website with two pages: Home, Contact. No online payments.',
 sq:'Krijo website për muze me dy faqe: Kreu, Kontakt. Pa pagesa online.',
 fr:'Créez un site de musée avec deux pages: Accueil, Contact. Sans paiements en ligne.'
};
const generate=async(language,prompt=fixtures[language])=>(await generateFromPrompt({name:'QA Natural edit',prompt,language},transport)).result.project.files;
const cases=[
 ['sq','Të lutem, shto faqen Galeria. Mos ndrysho asnjë nga faqet e tjera.','Galeria','Dua që faqja Kontakt të jetë më elegante, pa ndryshuar faqet e tjera.'],
 ['en','Could you add the gallery page? Do not change anything else.','Gallery','I want the Contact page to look more elegant without changing the other pages.'],
 ['fr','Pouvez-vous ajouter la page Galerie ? Ne modifiez pas les autres pages.','Galerie','Je voudrais que la page Contact soit plus élégante, sans modifier les autres pages.']
];
for(const [lang,prompt,title,style] of cases)test('natural protected gallery and page style '+lang,async()=>{
 const original=await generate(lang),before=structuredClone(original);
 const out=editWebsiteContextually(prompt,original,lang);
 assert.deepEqual(out.operations,[{kind:'gallery',path:'gallery.html'}]);
 assert.match(out.files['gallery.html'],new RegExp('<h1>'+title+'</h1>'));
 assert(!/<img|<form|https?:\/\//i.test(out.files['gallery.html']));
 assert.equal(out.files['design.css'],original['design.css']);
 for(const path of Object.keys(original).filter(p=>p.endsWith('.html'))){
  assert.equal(out.files[path].match(/<main>[\s\S]*?<\/main>/i)[0],original[path].match(/<main>[\s\S]*?<\/main>/i)[0]);
  assert.match(out.files[path],/href="gallery.html"/);
 }
 assert.deepEqual(original,before);assert(auditGeneratedWebsite(out.files).valid);
 const edited=editWebsiteContextually(style,out.files,lang,{focus:out.focus});
 assert.deepEqual(edited.operations,[{kind:'page-style',path:'contact.html'}]);
 assert.match(edited.files['contact.html'],/xs-assistant-page-elegant/);
 assert.equal(edited.files['index.html'],out.files['index.html']);
 assert.equal(edited.files['gallery.html'],out.files['gallery.html']);
 assert(edited.files['design.css'].startsWith(out.files['design.css']));
 assert(auditGeneratedWebsite(edited.files).valid);
});
test('natural gallery and polite follow-up preserve a calculator and existing script',async()=>{
 const f=await generate('en',fixtures.en+'\nCalculator: Estimate\nFields: hours=Hours; rate=Rate\nFormula: hours * rate\nResult: Total');
 const r=editWebsiteContextually('Please add a gallery page. Do not change anything else.',f,'en');
 assert.deepEqual(calculationAnalysis(r.files),calculationAnalysis(f));assert.equal(r.files['xs-calculation.js'],f['xs-calculation.js']);
});
test('unknown content-free page asks for owner text, no artifact is mutated',async()=>{
 const f=await generate('sq'),before=structuredClone(f);
 assert.throws(()=>editWebsiteContextually('A mund të shtosh faqen Ekspozitat?',f,'sq'),e=>e.message==='Clarification required'&&e.questions[0].includes('Çfarë teksti'));
 assert.deepEqual(f,before);
});
test('preservation guard refuses unrelated multiple edits and leaves source unchanged',async()=>{
 const f=await generate('en'),before=structuredClone(f);
 assert.throws(()=>editWebsiteContextually('Add a gallery; Change colors to blue. Do not change anything else.',f,'en'),/Clarification required|No changes/);
 assert.deepEqual(f,before);
});
test('guards do not strip quoted copy, even when it ends in a preservation phrase',()=>{
 const prompt='Add page "Visits": "Do not change anything else."';
 assert.deepEqual(extractPreservationRequest(prompt),{command:prompt,preserve:false});
 const guarded=prompt+'; do not change anything else.';
 assert.deepEqual(extractPreservationRequest(guarded),{command:prompt,preserve:true});
 assert.equal(normalizeNaturalCommand('Please change the title to Why?'),'change the title to Why?');
});
test('unquoted page copy followed by a preservation phrase asks rather than truncating',async()=>{
 const original=await generate('en'),before=structuredClone(original);
 assert.throws(()=>editWebsiteContextually('Add page Visits: We preserve heritage. Do not change anything else.',original,'en'),/Clarification required/);
 assert.deepEqual(original,before);
 const result=editWebsiteContextually('Add page Visits: "We preserve heritage."; Do not change anything else.',original,'en');
 assert.match(result.files['visits.html'],/We preserve heritage\./);
});
