import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateUnifiedProject} from '../pipeline.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {prepareCoordinatedEdit} from '../coordinated-edit.mjs';
import {resolveAssistantPage} from '../assistant-edits.mjs';
import {validateProject} from '../quality.mjs';
import {compareFunctionalImpact} from '../functional-impact.mjs';
const transport={interpret:async()=>{throw Error('No external interpretation needed')},plan:async()=>{throw Error('No external planning needed')}};
const seed=()=>generateUnifiedProject({name:'VELOCRAFT',language:'sq',pages:[
 {path:'index.html',title:'Kreu',sections:[{kind:'hero',title:'VELOCRAFT',body:'Mirë se vini'}]},
 {path:'rreth-nesh.html',title:'Rreth nesh',sections:[{kind:'features',title:'Kush jemi',body:'Studio biçikletash.'}]},
 {path:'katalogu.html',title:'Katalogu',sections:[{kind:'features',title:'Produktet',body:'Biçikleta urbane.'}]},
 {path:'sherbimet.html',title:'Shërbimet',sections:[{kind:'features',title:'Servisi',body:'Mirëmbajtje.'}]}
]}).files;
const run=(files,prompt,language='sq')=>createCoreRegeneration({transport,name:'VELOCRAFT',language})({files,prompt,executionAllowed:false,revision:1});
const requests=[
 ['sq','Në faqen Rreth nesh shto seksionin Filozofia: "Çdo udhëtim ka rëndësi."', 'rreth-nesh.html','Çdo udhëtim ka rëndësi.','add-section'],
 ['sq','Tek faqja Rreth nesh, shto seksionin Për ne: Ne kujdesemi për biçikletën tuaj.', 'rreth-nesh.html','Ne kujdesemi për biçikletën tuaj.','add-section'],
 ['sq','Të lutem, në faqen "Rreth nesh" shto seksionin Vizioni: "Çiklizëm për të gjithë."', 'rreth-nesh.html','Çiklizëm për të gjithë.','add-section'],
 ['sq','Në faqen Rreth nesh ndrysho tekstin e seksionit Kush jemi në "Studio e re."','rreth-nesh.html','Studio e re.','section-text'],
 ['sq','Në faqen Rreth nesh shto paragraf në seksionin "Kush jemi": "Kujdes dhe siguri."','rreth-nesh.html','Kujdes dhe siguri.','add-paragraph'],
 ['sq','Në faqen Rreth nesh bëje më elegante.','rreth-nesh.html','xs-assistant-page-elegant','page-style'],
 ['en','On page Rreth nesh add section Vision: "Cycling for everyone."','rreth-nesh.html','Cycling for everyone.','add-section'],
 ['en','On page "Rreth nesh" change the heading to "Our studio".','rreth-nesh.html','Our studio','headline'],
 ['en','On page Rreth nesh, make it more elegant.','rreth-nesh.html','xs-assistant-page-elegant','page-style'],
 ['fr','Sur la page Rreth nesh ajoutez une section Vision: "Le vélo pour tous."','rreth-nesh.html','Le vélo pour tous.','add-section'],
 ['fr','Sur la page "Rreth nesh" modifiez le texte de la section Kush jemi en "Un atelier indépendant."','rreth-nesh.html','Un atelier indépendant.','section-text'],
 ['fr','Sur la page Rreth nesh, rendez-la plus élégante.','rreth-nesh.html','xs-assistant-page-elegant','page-style'],
 ['en','On page Katalogu add a section "Our products": "Urban bicycles." Preserve all other pages and existing functionality.','katalogu.html','Urban bicycles.','add-section'],
 ['sq','Në faqen Katalogu shto seksionin "Produktet tona": "Biçikleta dhe pajisje." Ruaj të gjitha faqet e tjera dhe funksionalitetin ekzistues.','katalogu.html','Biçikleta dhe pajisje.','add-section'],
 ['fr','Sur la page Katalogu ajoutez une section "Nos produits": "Vélos et accessoires." Conservez toutes les autres pages et les fonctionnalités existantes.','katalogu.html','Vélos et accessoires.','add-section']
];
for(const [lang,prompt,path,content,kind] of requests)test(lang+' '+prompt,async()=>{
 const original=seed(),snapshot=structuredClone(original),out=await run(original,prompt,lang);
 assert.equal(out.operations[0].kind,kind);assert.deepEqual(out.coordinatedEdit.changedPages,[path]);assert(out.files[path].includes(content));
 for(const p of Object.keys(original))if(p!==path&&p!=='design.css')assert.equal(out.files[p],original[p]);
 assert(validateProject(out.files).valid);assert.equal(compareFunctionalImpact(original,out.files).newIssueCount,0);assert.deepEqual(original,snapshot);assert.equal(out.reviewRequired,true);assert.equal(out.publicationAuthorized,false);
});
test('natural compound commands across separate singular pages stay atomic and preserve untouched pages',async()=>{
 const before=seed(),r=await run(before,'Në faqen Rreth nesh shto seksionin Vizioni: "Pedalo me pasion."; Tek faqja Shërbimet, shto seksionin Shërbim: "Servis profesional."');
 assert.equal(r.operations.length,2);assert.deepEqual(r.coordinatedEdit.changedPages,['rreth-nesh.html','sherbimet.html']);assert.equal(r.files['katalogu.html'],before['katalogu.html']);
});
test('navigation-visible page names resolve even if the H1 or filename is different; duplicates remain ambiguous',()=>{
 const f=seed(),altered={...f,'index.html':f['index.html'].replace(/(href="rreth-nesh.html"[^>]*>)Rreth nesh(<\/a>)/g,'$1Rreth ekipit$2')};
 assert.equal(resolveAssistantPage(altered,'Rreth ekipit'),'rreth-nesh.html');
 const duplicate={...altered,'index.html':altered['index.html'].replace(/(href="sherbimet.html"[^>]*>)Shërbimet(<\/a>)/g,'$1Rreth ekipit$2')};assert.throws(()=>resolveAssistantPage(duplicate,'Rreth ekipit'),/Invalid contextual target/);
});
test('the real VELOCRAFT catalogue request gets a specific business-data explanation, not a misleading request for quotes',async()=>{
 const f=seed(),before=structuredClone(f);
 const request=`On page "Katalogu", create a functional product catalogue for VELOCRAFT with the following fictional test products:

- Biçikletë urbane — 350 EUR — Stock: 8
- Biçikletë malore — 590 EUR — Stock: 5
- Helmetë sportive — 45 EUR — Stock: 20
- Pompë biçiklete — 18 EUR — Stock: 15
- Komplet ndriçimi LED — 29 EUR — Stock: 12

Include product categories, search, price filtering and availability. Allow the owner to manage products, prices and inventory through the existing catalogue system. Use real stored catalogue records, not simulated stock. No online payments. Preserve all other pages and existing functionality.`;
 await assert.rejects(run(f,request),e=>e.message==='Clarification required'&&e.questions[0].includes('të dhëna biznesi')&&!e.questions[0].includes('thonjëza'));assert.deepEqual(f,before);
 await assert.rejects(run(f,'Në faqen "Katalogu", krijo katalog funksional dhe menaxho produktet, çmimet dhe stokun nga pronari.'),e=>e.message==='Clarification required'&&e.questions[0].includes('të dhëna biznesi'));
});
test('a known page and unknown action, a missing page, a missing section and unsafe multi-action requests clarify without saving',async()=>{
 const f=seed(),before=structuredClone(f);
 await assert.rejects(run(f,'On page "Katalogu", create an online checkout.'),e=>e.message==='Clarification required'&&e.questions[0].includes('katalogu.html'));
 await assert.rejects(run(f,'On page "Unknown", add a section "Test": "Text"'),e=>e.message==='Clarification required'&&e.questions[0].includes('faqet e ruajtura'));
 await assert.rejects(run(f,'On page "Rreth nesh", change the text of section "Missing" to "New"'),e=>e.message==='Clarification required'&&e.questions[0].includes('seksion'));
 await assert.rejects(run(f,'Në faqen Rreth nesh shto seksionin Vizioni: "Pedalo."; On page "Unknown", add a section "Test": "Text"'),/Clarification required/);
 assert.deepEqual(f,before);
 const result=await run(f,'On page Katalogu, add a section "Stock information": "Create a catalogue with owner stock and prices."');assert(result.files['katalogu.html'].includes('Create a catalogue with owner stock and prices.'));
 assert.throws(()=>prepareCoordinatedEdit(f,'On pages Kreu and Katalogu, add a section "Test": "Text"','en'),/Clarification required/);
});
