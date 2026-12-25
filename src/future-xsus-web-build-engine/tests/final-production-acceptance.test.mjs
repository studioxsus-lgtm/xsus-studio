import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {naturalPageList,analyzeWebsiteIntent} from '../requirements-intent.mjs';
import {parseFlexibleBrief} from '../flexible-brief.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {calculationImpactInventory} from '../calculation-edits.mjs';
import {evaluateCalculationOracle} from '../calculation-behavior.mjs';
import {createInteractiveBehaviorPlan} from '../filter-behavior.mjs';
import {auditGeneratedWebsite} from '../quality-audit.mjs';
import {componentState} from '../component-synthesis.mjs';
import {inspectPublicationSource} from '../publication.mjs';
const transport={interpret:async request=>({contractVersion:'1.0.0',status:'ready',prompt:request.prompt}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Home'}]}]}})};
const restaurantPrompt='Krijo një website në shqip për restorantin italian La Tavola (projekt privat testimi). Dizajn rustik elegant me ngjyrat terrakotë dhe krem. Katër faqe: Kreu, Menuja, Rezervime, Kontakti. Prezanto kuzhinën italiane, kërkesat për rezervime me konfirmim të pronarit dhe kontaktin. Pa pagesa online. Mos shpik adresë, telefon ose orare.\nShto kalkulatorin "Kostoja e grupit" në faqen "Menuja" me fushat "Numri i personave" dhe "Çmimi për person", shumëzoji.\nShto tabelën "Menuja e provës" në faqen "Menuja" me kolonat "Pjata" dhe "Çmimi", me rreshtat "Pica Margherita" me "12 EUR", "Pasta" me "15 EUR", "Tiramisu" me "6 EUR".\nShto FAQ "Pyetjet" në faqen "Rezervime" me pyetjen "Si konfirmohet rezervimi?" dhe përgjigjen "Pronari konfirmon kërkesën."\nShto formularin e kontaktit "Na pyet" në faqen "Kontakti".';
const repairPrompt='Créez un site professionnel pour un atelier de réparation de vélos à Bruxelles. Trois pages: Accueil, Services, Contact. Présentez les prestations, le devis indicatif et le contact. Style éditorial moderne. Sans paiements en ligne.\nAjoutez le calculateur "Devis" sur la page "Services" avec les champs "Heures" et "Tarif horaire", multipliez-les.\nListe filtrable: Prestations\nEntrée: Freins | Entretien | Réglage des freins\nEntrée: Chaîne | Transmission | Remplacement de la chaîne\nEntrée: Pneus | Entretien | Contrôle des pneus\nPage de la liste: Services';
const input=(name,prompt,language)=>({name,prompt,language});
const generate=async request=>{const r=await generateFromPrompt(request,transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));return r.result.project.files};
const edit=(files,prompt,language='en')=>createCoreRegeneration({transport,name:'QA Phase 6',language})({files,prompt,executionAllowed:false,revision:1});
for(const [language,prompt,names] of [
 ['sq','Katër faqe: Kreu, Menuja, Rezervime, Kontakti. Prezanto kuzhinën, rezervimet dhe kontaktin.',['Kreu','Menuja','Rezervime','Kontakti']],
 ['en','Three pages: Home, Services, Contact. Describe the services, costs and opening hours.',['Home','Services','Contact']],
 ['fr','Trois pages: Accueil, Services, Contact. Présentez les prestations, les tarifs et les horaires.',['Accueil','Services','Contact']]
])test('standalone written page count stops at sentence boundary '+language,()=>{
 assert.deepEqual(naturalPageList(prompt).names,names);assert.equal(naturalPageList(prompt).count,names.length);assert.equal(analyzeWebsiteIntent(prompt,language).questions.length,0);
});
test('bare count mismatch asks instead of swallowing prose; count inside quoted copy is not an instruction',()=>{
 assert(analyzeWebsiteIntent('Four pages: Home, Contact. Present the museum, exhibitions and events.','en').questions.some(q=>q.includes('4 pages')));
 assert.equal(naturalPageList('Create a website. Heading: "Three pages: Home, Services, Contact"'),null);
 assert.deepEqual(naturalPageList('Three pages: "Home. Start", Services, Contact. Present the business.').names,['Home. Start','Services','Contact']);
 const f=parseFlexibleBrief('Create a website with pages: Home, Services, Contact. Present the business, prices and opening hours.','en');assert.deepEqual(f.entries.map(e=>e.title),['Home','Services','Contact']);
});
test('actual Albanian restaurant acceptance fixture: four pages, natural calculator, data table, FAQ and named contact; grouped edit preserves other pages',async()=>{
 const original=await generate(input('QA Restaurant',restaurantPrompt,'sq'));const html=Object.keys(original).filter(p=>p.endsWith('.html')).sort();assert.deepEqual(html,['contact.html','index.html','menu.html','reservations.html']);
 assert.equal(componentState(original,'menu.html').blocks[0].rows.length,3);assert.equal(componentState(original,'reservations.html').blocks[0].items[0][1],'Pronari konfirmon kërkesën.');assert.equal(componentState(original,'contact.html').blocks[0].title,'Na pyet');assert.equal(evaluateCalculationOracle(calculationImpactInventory(original,'menu.html').records[0].formula,{input1:5,input2:12}),'60');
 const r=await edit(original,'Në faqet "Kreu" dhe "Menuja", shto seksionin "Njoftim": "Kontrolloni menunë."; Apliko 10% ulje në kalkulatorin Kostoja e grupit kur Numri i personave është të paktën pesë persona dhe Çmimi për person është të paktën dymbëdhjetë dhe shfaq tabelën Menuja e provës kur kushti plotësohet. Mos ndrysho asgjë tjetër.','sq');
 assert.deepEqual(r.coordinatedEdit.changedPages,['index.html','menu.html']);assert.equal(r.files['contact.html'],original['contact.html']);assert.equal(r.files['reservations.html'],original['reservations.html']);
 assert.equal(evaluateCalculationOracle(calculationImpactInventory(r.files,'menu.html').records[0].formula,{input1:5,input2:12}),'54');assert(auditGeneratedWebsite(r.files).valid);assert(html.every(p=>inspectPublicationSource(r.files,p).ok));assert.equal(createInteractiveBehaviorPlan(r.files,'menu.html').summary.inconclusive,0);
});
test('French workshop with quoted numeric inputs and filter: distinct layout, exact three routes, working conditional surcharge',async()=>{
 const original=await generate(input('QA Atelier',repairPrompt,'fr'));const html=Object.keys(original).filter(p=>p.endsWith('.html')).sort();assert.deepEqual(html,['contact.html','index.html','services.html']);
 const p=calculationImpactInventory(original,'services.html').records[0].formula;assert.equal(evaluateCalculationOracle(p,{input1:3,input2:40}),'120');assert.equal(createInteractiveBehaviorPlan(original,'services.html').summary.filters,1);
 const r=await edit(original,'Appliquez un supplément de cinq EUR dans le calculateur Devis lorsque Heures est moins de deux heures ou Tarif horaire est au moins cinquante.','fr');
 assert.equal(evaluateCalculationOracle(calculationImpactInventory(r.files,'services.html').records[0].formula,{input1:1,input2:40}),'45');assert.equal(evaluateCalculationOracle(calculationImpactInventory(r.files,'services.html').records[0].formula,{input1:3,input2:40}),'120');assert.equal(r.files['contact.html'],original['contact.html']);assert(html.every(p=>inspectPublicationSource(r.files,p).ok));
});
