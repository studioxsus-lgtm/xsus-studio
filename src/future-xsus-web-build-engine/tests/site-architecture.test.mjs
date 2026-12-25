import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {planSiteArchitecture,applySiteArchitecture,siteArchitectureCss} from '../site-architecture.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {auditGeneratedWebsite} from '../quality-audit.mjs';
import {createInteractiveBehaviorPlan} from '../filter-behavior.mjs';
import {websiteFeatures} from '../website-operations.mjs';
const spec={pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}],design:{palette:'studio',layout:'grid',siteArchitecture:{version:1,pages:{'index.html':[{kind:'story',heading:'INJECTED',body:'INJECTED',links:[]}]}}}};
const transport={interpret:async request=>({contractVersion:'1.0.0',status:'ready',prompt:request.prompt}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:spec})};
const generate=(prompt,language='en')=>generateFromPrompt({name:'QA Architecture',prompt,language},transport);
const museum=(goal)=>'Create a website for a museum. '+goal+'. Five pages: Home, Exhibitions, Gallery, Tickets, Contact. No online payments.';
const paths=o=>Object.keys(o.result.project.files).filter(p=>p.endsWith('.html')).sort();
const plan=o=>o.result.plan.design.siteArchitecture.pages;
function checked(o){
 assert.equal(o.status,'draft',JSON.stringify(o.questions));assert.equal(o.publicationAuthorized,false);assert.equal(o.result.project.validation.valid,true);
 for(const p of paths(o))assert(inspectPublicationSource(o.result.project.files,p).ok,p);assert(auditGeneratedWebsite(o.result.project.files).valid);
 assert(!o.result.project.files['index.html'].includes('INJECTED'));
}
test('same museum and pages produce different structures and forward links from visitor goals',async()=>{
 const research=await generate(museum('The primary goal is to research the exhibitions and study collections'));
 const visit=await generate(museum('The primary goal is to discover the gallery, plan a visit and contact the owner'));
 for(const o of [research,visit])checked(o);
 const expected=['contact.html','exhibitions.html','gallery.html','index.html','tickets.html'];assert.deepEqual(paths(research),expected);assert.deepEqual(paths(visit),expected);
 const a=plan(research),b=plan(visit);assert.deepEqual(a['index.html'].map(g=>g.kind),['sequence','cards']);assert.deepEqual(b['index.html'].map(g=>g.kind),['cards','sequence','action']);
 assert.equal(a['index.html'][0].links[0].path,'exhibitions.html');assert.equal(b['index.html'][0].links[0].path,'gallery.html');
 assert.deepEqual(b['tickets.html'][0].links.map(l=>l.path),['contact.html']);assert(!b['contact.html']);
 assert.match(visit.result.project.files['index.html'],/class="xs-journey xs-journey-cards"/);
 assert.match(visit.result.project.files['gallery.html'],/class="xs-journey-link" href="exhibitions.html"/);
 assert.equal(websiteFeatures(research.result.project.files).contact,websiteFeatures(visit.result.project.files).contact);
 assert.equal(b['index.html'][1].links[0].summary,null,'do not repeat unconfigured ticket details in route summaries');
});
for(const [lang,prompt,head,first] of [
 ['sq','Krijo website për muze. Qëllimi kryesor është të zbulojnë galerinë dhe të planifikojnë vizitën. Pesë faqe: Kreu, Ekspozitat, Galeria, Biletat, Kontakti. Pa pagesa online.','Zbulo më shumë','Galeria'],
 ['fr','Créez un site professionnel pour un musée. L’objectif principal est de découvrir la galerie et de préparer la visite. Cinq pages: Accueil, Expositions, Galerie, Billets, Contact. Sans paiements en ligne.','Découvrez davantage','Galerie']
])test('localized natural goal and inflection '+lang,async()=>{
 const o=await generate(prompt,lang);checked(o);assert.equal(paths(o).length,5);const g=plan(o)['index.html'][0];assert.equal(g.heading,head);assert.equal(g.links[0].label,first);
});
for(const [lang,prompt,heading,body,target] of [
 ['sq','Krijo website për studio arkitekture. Dy faqe: Kreu, Projektet. Pa pagesa online.\nNë faqen "Kreu", prezanto "Qasja" me "Analiza e hapësirës dhe ide të zhvilluara në bashkëpunim." dhe lidhe me "Projektet".\nNë faqen "Projektet", prezanto "Procesi" me "Analiza, skicat dhe shqyrtimi i ideve."','Qasja','Analiza e hapësirës dhe ide të zhvilluara në bashkëpunim.','projektet.html'],
 ['en','Create a website for a bicycle repair workshop. Two pages: Home, Services. No online payments.\nOn page "Home", introduce "Workshop approach" with "We discuss the symptoms before agreeing on the work." and link to "Services".','Workshop approach','We discuss the symptoms before agreeing on the work.','services.html'],
 ['fr','Créez un site pour un studio de photographie. Deux pages: Accueil, Projets. Sans paiements en ligne.\nSur la page "Accueil", présentez "Notre approche" avec "La séance se prépare ensemble." et liez vers "Projets".','Notre approche','La séance se prépare ensemble.','projets.html']
])test('natural page-specific story produces actual section and checked link '+lang,async()=>{
 const o=await generate(prompt,lang);checked(o);assert.equal(paths(o).length,2);
 const g=plan(o)['index.html'][0];assert.equal(g.kind,'story');assert.equal(g.heading,heading);assert.equal(g.body,body);assert.equal(g.links[0].path,target);assert(o.result.project.files['index.html'].includes(body));
 assert.match(o.result.project.files['index.html'],new RegExp('class="xs-journey-link" href="'+target+'"'));
});
test('existing explicit section layouts, negative intent, unrelated mutation, and no-goal requests stay untouched',async()=>{
 const p=[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Home'}]},{path:'gallery.html',title:'Gallery',sections:[{kind:'features',title:'Gallery'}]},{path:'contact.html',title:'Contact',sections:[{kind:'features',title:'Contact'}]}];
 for(const prompt of ['Create a website','The primary goal is not to contact the owner','The primary goal is to discover the gallery. No extra sections.','The primary goal is to discover the gallery. No links.','The primary goal is to discover the gallery.\nWEBSITE SECTIONS:\n1. Hero\n2. Gallery','Create a website.\nOn page "Gallery", add a calculator "Price" with fields "a" and "b".'])assert.deepEqual(Object.keys(planSiteArchitecture(prompt,p).pages),[],prompt);
});
test('unknown scoped page, missing links and conflicting duplicate story do not generate a fabricated route',async()=>{
 for(const extra of ['On page "Missing", introduce "Story" with "Text".','On page "Home", introduce "Story" with "Text" and link to "Missing".','On page "Home", introduce "Story" with "Text".\nOn page "Home", introduce "Story" with "Other text".']){
  const o=await generate('Create a website for a repair shop. Two pages: Home, Services. No online payments.\n'+extra);assert.equal(o.status,'clarification_required',extra);assert(o.questions.length);assert.equal(o.publicationAuthorized,false);
 }
});
test('real calculator functionality is preserved with a generated page graph',async()=>{
 const prompt='Create a website for a repair service. The primary goal is to compare services and contact the owner. Three pages: Home, Services, Contact. No online payments.\nAdd a calculator "Estimate" on page Services with fields "Hours" and "Rate", multiply them and show result "Total".';
 const o=await generate(prompt);checked(o);const files=o.result.project.files;
 assert.equal(Object.keys(plan(o)).length,2);assert.equal(createInteractiveBehaviorPlan(files,'services.html').summary.caseCount,4);
 assert.match(files['services.html'],/class="xs-journey-link" href="contact.html"/);
});
test('escaping, existing anchors, relative links and invalid targets are enforced',()=>{
 const path='catalog/items.html',source='<main><section id="xs-journey-1-heading"></section></main>';
 const build=links=>({version:1,pages:{[path]:[{kind:'story',heading:'<script>Text</script>',body:'5 < 10',links}]}});
 const valid=applySiteArchitecture(source,path,build([{path:'index.html',label:'Home',summary:null}]),[path,'index.html']);
 assert.match(valid,/id="xs-journey-2"/);assert.match(valid,/href="..\/index.html"/);assert(!valid.includes('<script>'));assert(valid.includes('5 &lt; 10'));
 assert.throws(()=>applySiteArchitecture(source,path,build([{path:'https://example.com',label:'Bad',summary:null}]),[path,'index.html']),/Invalid architecture link/);
 assert.throws(()=>applySiteArchitecture(source,path,build([{path:'private.html',label:'Bad',summary:null}]),[path,'index.html']),/Invalid architecture link/);
 assert.match(siteArchitectureCss,/min-height:44px/);
});
