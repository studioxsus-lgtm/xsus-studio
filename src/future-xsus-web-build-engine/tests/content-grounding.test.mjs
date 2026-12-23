import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {groundPageContent,pageRole} from '../content-grounding.mjs';
const fallback={
 sq:['Zbuloni qasjen tonë dhe mundësitë e bashkëpunimit.','Filloni një bashkëbisedim','Na tregoni për projektin dhe rezultatet që dëshironi të arrini.'],
 en:['Explore our approach and discover what we can create together.','Start a conversation','Tell us about your project and the outcomes you want to achieve.'],
 fr:['Découvrez notre approche et les possibilités de collaboration.','Démarrer une conversation','Parlez-nous de votre projet et des résultats que vous souhaitez obtenir.']
};
const generic=(language,name='Test',pattern=[])=>{
 const [body,title,cta]=fallback[language];return {pages:[{path:'index.html',title:'Home',sections:[{type:'hero',title:name,text:body},{kind:'cta',title,body:cta}]},...pattern.map(([path,title])=>({path,title,sections:[{kind:'hero',title,body},{kind:'cta',title:fallback[language][1],body:cta}]}))],design:{palette:'studio'}};
};
const adapters=specification=>({interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification})});
const generate=(prompt,language,specification,name='Test')=>generateFromPrompt({name,prompt,language},adapters(specification));
const examples=[
 ['sq','Krijo një website modern për një restorant italian me faqet Kryefaqja, Menuja, Galeria, Rezervimet dhe Kontakti. Prezanto picat, pastat dhe ëmbëlsirat.','Zbulo kuzhinën italiane',['Picat','Pastat','Ëmbëlsirat'],'Rezervimet online nuk janë aktive'],
 ['en','Build an Italian restaurant website with menu, gallery, reservations and contact. Include pizza, pasta and desserts.','Discover Italian cuisine',['Pizza','Pasta','Desserts'],'Online reservations are not active'],
 ['fr','Créez un site pour un restaurant italien avec menu, galerie, réservations et contact. Présentez les pizzas, pâtes et desserts.','Découvrez la cuisine italienne',['Pizzas','Pâtes','Desserts'],'Les réservations en ligne ne sont pas actives']
];
for(const [lang,prompt,headline,items,notice] of examples)test('restaurant full prompt '+lang,async()=>{
 const spec=generic(lang,'Test',[['about.html','About'],['menu.html','Menu']]);
 const original=structuredClone(spec);
 const out=await generate(prompt,lang,spec);
 assert.deepEqual(spec,original);
 assert.equal(out.status,'draft');
 const {files,validation}=out.result.project;
 assert.equal(validation.valid,true);
 for(const file of ['index.html','about.html','menu.html','gallery.html','reservations.html','contact.html'])assert.ok(files[file],file);
 assert.match(files['index.html'],new RegExp(headline));
 assert.ok(!files['index.html'].includes(fallback[lang][0]));
 for(const label of items)assert.ok(files['menu.html'].includes(label),label);
 assert.ok(files['reservations.html'].includes(notice));
 assert.doesNotMatch(files['reservations.html'],/<form|<button/);
 assert.equal(out.result.runtimeConnected,false);
 assert.equal(out.publicationAuthorized,false);
});
const cases=[
 ['museum','Krijo website për muze me ekspozita','Build a museum website with exhibitions','Créez un site pour un musée avec expositions','exhibitions.html','Zbulo muzeun','Discover the museum','Découvrez le musée'],
 ['retail','Krijo web për dyqan me produkte','Build an online shop with products','Créez un site pour une boutique avec produits','products.html','Zbulo dyqanin','Discover the shop','Découvrez la boutique'],
 ['portfolio','Krijo portofol për fotograf me projekte','Build a photographer portfolio with projects','Créez un portfolio de photographe avec projets','projects.html','Zbulo portofolin','Discover the portfolio','Découvrez le portfolio'],
 ['professional','Krijo website për klinikë me takime','Build a clinic website with appointments','Créez un site pour une clinique avec rendez-vous','appointments.html','Zbulo shërbimet profesionale','Discover professional services','Découvrez les services professionnels'],
 ['education','Krijo website për shkollë me kurse','Build a school website with courses','Créez un site pour une école avec cours','courses.html','Zbulo shkollën','Discover the school','Découvrez l’école']
];
for(const [sector,sq,en,fr,file,...headings] of cases)for(const [i,prompt] of [sq,en,fr].entries())test(sector+' '+['sq','en','fr'][i],async()=>{
 const lang=['sq','en','fr'][i];const out=await generate(prompt,lang,generic(lang));
 assert.equal(out.status,'draft');
 assert.ok(out.result.project.files[file],file);
 assert.ok(out.result.project.files['index.html'].includes(headings[i]));
 assert.ok(!out.result.project.files['index.html'].includes(fallback[lang][0]));
 assert.equal(out.result.project.validation.valid,true);
});
test('preserves actual business facts, existing routes and components',async()=>{
 const spec=generic('sq','Test',[['pages/menuja.html','Menuja']]);
 const custom={kind:'features',title:'Recetat tona',items:[{title:'Picat',body:'Margherita – 12 €; pa arra.'}]};
 spec.pages[1].sections.push(custom);
 spec.pages[1].components=[{kind:'metrics',props:{metrics:[{label:'Pjata të konfirmuara',value:'1'}]}}];
 const out=await generate('Website për restorant me menu, pica dhe pasta','sq',spec);
 const page=out.result.plan.pages.find(p=>p.path==='pages/menuja.html');
 assert.deepEqual(page.sections.find(s=>s.title==='Recetat tona'),custom);
 assert.deepEqual(page.components,spec.pages[1].components);
 assert.ok(!out.result.project.files['menu.html']);
 assert.equal(page.sections.flatMap(s=>s.items??[]).filter(i=>i.title==='Picat').length,1);
 assert.ok(page.sections.flatMap(s=>s.items??[]).find(i=>i.title==='Pastat'));
 assert.ok(out.result.project.files['pages/menuja.html'].includes('Margherita – 12 €; pa arra.'));
});
test('museum preserves custom home content, exhibits and reviewed aliases',async()=>{
 const spec=generic('sq','Muzeu',[['tickets.html','Biletat'],['exhibitions.html','Ekspozitat']]);
 spec.pages[0].sections.push({kind:'features',title:'Koleksioni',body:'Koleksioni i vitit 1901.'});
 spec.pages[1].sections=[{kind:'hero',title:'Hyrja',body:'Biletat: 4,25 €.'}];
 spec.pages[2].sections=[{kind:'hero',title:'Ekspozita e artit',body:'Hapet më 15 maj.'}];
 const out=await generate('Krijo web për muze me reklama, bileta dhe shitjet e biletave','sq',spec,'Muzeu');
 const {files}=out.result.project;
 assert.ok(files['index.html'].includes('Koleksioni i vitit 1901.'));
 assert.ok(files['tickets.html'].includes('4,25 €'));
 assert.ok(files['exhibitions.html'].includes('Hapet më 15 maj.'));
 assert.ok(files['ticket-sales.html'].includes('Shitjet online nuk janë aktive'));
 assert.equal(out.result.plan.integrations.find(x=>x.engine==='commerce').wired,false);
});
test('explicit exclusions cannot create new pages or menu cards',async()=>{
 const out=await generate('Krijo web për restorant me menu, por mos shto rezervime ose pastat','sq',generic('sq','Test',[['menu.html','Menuja']]));
 assert.equal(out.result.project.files['reservations.html'],undefined);
 assert.ok(!out.result.project.files['menu.html'].includes('Pastat'));
 const museum=await generate('Krijo web për muze me bileta, pa shitje biletash','sq',generic('sq','Muzeu'),'Muzeu');
 assert.equal(museum.result.project.files['ticket-sales.html'],undefined);
});
test('ambiguous and unrelated requests are not rewritten',()=>{
 const spec=generic('en');
 for(const prompt of ['Create a website for a museum and restaurant','Create a research portal','Create a community website, not a restaurant'])assert.equal(groundPageContent(spec,{prompt,name:'Test',language:'en'}),spec);
});
test('unrecognised custom pages and non-placeholder body remain untouched',()=>{
 const spec=generic('en','Test',[['custom-story.html','Unique story']]);
 spec.pages[0].sections[0]={kind:'hero',title:'Green Table',body:'A vegetarian restaurant with lunch from 12 to 15.'};
 const out=groundPageContent(spec,{prompt:'Build a restaurant website',language:'en',name:'Test'});
 assert.deepEqual(out.pages[0].sections[0],spec.pages[0].sections[0]);
 assert.deepEqual(out.pages[1],spec.pages[1]);
});
test('upstream invalid sections are rejected rather than masked by fallback',async()=>{
 const spec=generic('sq');
 spec.pages[0].sections[0]={...spec.pages[0].sections[0],kind:'script'};
 await assert.rejects(generate('Krijo web për muze me bileta','sq',spec),/Invalid section/);
});
test('page role resolves localized aliases and does not add duplicate route',()=>{
 assert.equal(pageRole({path:'nested/menuja.html',title:'Menuja'}),'menu');
 assert.equal(pageRole({path:'vente-de-billets.html',title:'Vente de billets'}),'ticketSales');
 assert.equal(pageRole({path:'unknown.html',title:'Unique'}),null);
});

test('real Albanian restaurant fallback is replaced and requested categories join the original list',async()=>{
 const spec=generic('sq','Restoranti',[['about.html','Rreth nesh'],['menu.html','Menuja']]);
 spec.pages[1].sections[0].body='Zbuloni qasjen, vlerat dhe procesin tonë të punës.';
 spec.pages[2].sections.push({kind:'features',title:'Menuja',items:[{title:'Antipasta',body:'Detajet plotësohen nga pronari i website-it.'},{title:'Ëmbëlsira',body:'Detajet plotësohen nga pronari i website-it.'}]});
 const out=await generate('Krijo restorant italian me menu, pica, pasta dhe ëmbëlsira','sq',spec,'Restoranti');
 const {files}=out.result.project;
 assert.ok(files['about.html'].includes('Rreth restorantit'));
 assert.ok(!files['about.html'].includes('Zbuloni qasjen, vlerat'));
 assert.ok(!files['menu.html'].includes('Detajet plotësohen nga pronari i website-it.'));
 const menu=out.result.plan.pages.find(p=>p.path==='menu.html');
 assert.deepEqual(menu.sections.filter(s=>s.kind==='features').map(s=>s.items.map(i=>i.title)),[['Antipasta','Ëmbëlsira','Picat','Pastat']]);
});
