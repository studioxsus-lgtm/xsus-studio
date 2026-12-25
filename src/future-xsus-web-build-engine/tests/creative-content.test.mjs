import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {recognizeCreativeBusiness,composeCreativeContent,composeCreativeFlexible} from '../creative-content.mjs';
import {compileFlexibleBrief,parseFlexibleBrief} from '../flexible-brief.mjs';
import {auditGeneratedWebsite} from '../quality-audit.mjs';
import {inspectPublicationSource} from '../publication.mjs';
const fallback={
 en:['Home','About','Services','Contact','Prices','Explore our approach and discover what we can create together.','Start a conversation','Tell us about your project and the outcomes you want to achieve.'],
 sq:['Kreu','Rreth nesh','Shërbimet','Kontakti','Çmimet','Zbuloni qasjen tonë dhe mundësitë e bashkëpunimit.','Filloni një bashkëbisedim','Na tregoni për projektin dhe rezultatet që dëshironi të arrini.'],
 fr:['Accueil','À propos','Services','Contact','Tarifs','Découvrez notre approche et les possibilités de collaboration.','Démarrer une conversation','Parlez-nous de votre projet et des résultats que vous souhaitez obtenir.']
};
const paths=['index.html','about.html','services.html','contact.html','prices.html'];
const spec=language=>({pages:paths.map((path,i)=>({path,title:fallback[language][i],sections:[{kind:'hero',title:fallback[language][i],body:fallback[language][5]},{kind:'cta',title:fallback[language][6],body:fallback[language][7]}]}))});
const generate=(prompt,language,reviewed)=>generateFromPrompt({name:'Creative QA',prompt,language},{interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:reviewed})});
const cases=[
 ['bike','en','Create a website for a bicycle repair workshop','Ready for your next ride','Bicycle care and repairs'],
 ['bike','sq','Krijo website për servis biçikletash','Gati për udhëtimin e radhës','Mirëmbajtja dhe riparimi i biçikletave'],
 ['bike','fr','Créez un site professionnel pour un atelier de réparation de vélos à Bruxelles','Prêt pour votre prochaine sortie à vélo','Entretien et réparation de vélos'],
 ['auto','en','Create a website for a car repair business','Know what your car needs','Vehicle maintenance and repairs'],
 ['auto','sq','Krijo website për servis makinash','Kupto çfarë i nevojitet makinës','Mirëmbajtja dhe riparimi i automjeteve'],
 ['auto','fr','Créez un site pour un garage automobile','Comprenez les besoins de votre voiture','Entretien et réparation automobile'],
 ['bakery','en','Create a website for a bakery','A moment for bread and baking','Bread and bakery selection'],
 ['bakery','sq','Krijo website për furrë buke','Një moment për bukën dhe pjekjen','Buka dhe përzgjedhja e furrës'],
 ['bakery','fr','Créez un site pour une boulangerie','Un moment autour du pain','Pains et choix de la boulangerie'],
 ['florist','en','Create a website for a flower shop','Say it with flowers','Flowers for your occasion'],
 ['florist','sq','Krijo website për dyqan lulesh','Thuaje me lule','Lule për rastin tënd'],
 ['florist','fr','Créez un site pour un fleuriste','Dites-le avec des fleurs','Des fleurs pour votre occasion'],
 ['cleaning','en','Create a website for a cleaning company','A space worth caring for','Plan the cleaning work'],
 ['cleaning','sq','Krijo website për kompani pastrimi','Një ambient që meriton kujdes','Planifiko punën e pastrimit'],
 ['cleaning','fr','Créez un site pour une entreprise de nettoyage','Un espace qui mérite de l’attention','Préparez les travaux de nettoyage'],
 ['architecture','en','Create a website for an architecture studio','Spaces begin with an idea','From idea to design'],
 ['architecture','sq','Krijo website për studio arkitekture','Hapësirat fillojnë me një ide','Nga ideja te projektimi'],
 ['architecture','fr','Créez un site pour une agence d’architecture','Les espaces commencent par une idée','De l’idée à la conception']
];
for(const [id,language,prompt,home,services] of cases)test('creative editorial through reviewed generation: '+id+' '+language,async()=>{
 const original=spec(language),before=structuredClone(original);
 assert.equal(recognizeCreativeBusiness(prompt)?.id,id);
 const r=await generate(prompt,language,original);
 assert.equal(r.status,'draft');assert.deepEqual(original,before);const files=r.result.project.files;
 assert(files['index.html'].includes(home),files['index.html']);
 assert(files['services.html'].includes(services),files['services.html']);
 for(const path of paths){
  assert(!files[path].includes(fallback[language][5]),path);
  assert(inspectPublicationSource(files,path).ok,path);
  assert(!/\b(?:100%|24\/7|\+32\s*\d|\d+\s*€|since 19\d\d)\b/u.test(files[path]),path);
 }
 assert.equal(r.publicationAuthorized,false);assert(auditGeneratedWebsite(files).valid);
 assert.notEqual(composeCreativeContent(original,{prompt,name:'Creative QA',language}).pages[1].sections[0].body,composeCreativeContent(original,{prompt,name:'Creative QA',language}).pages[2].sections[0].body);
});
test('earlier French workshop real prompt: strict flexible routes, distinct home/services/contact copy',async()=>{
 const language='fr',prompt='Créez un site professionnel pour un atelier de réparation de vélos à Bruxelles. Trois pages: Accueil, Services, Contact. Présentez les prestations, le devis indicatif et le contact. Style éditorial moderne. Sans paiements en ligne.';
 const reviewed={pages:[{path:'index.html',title:'Accueil',sections:[{kind:'hero',title:'Accueil'}]}]};
 const r=await generate(prompt,language,reviewed);assert.equal(r.status,'draft');const files=r.result.project.files;
 assert.deepEqual(Object.keys(files).filter(p=>p.endsWith('.html')).sort(),['contact.html','index.html','services.html']);
 assert(files['index.html'].includes('Prêt pour votre prochaine sortie à vélo'));assert(files['services.html'].includes('Entretien et réparation de vélos'));assert(files['contact.html'].includes('Parlons de votre vélo'));
 assert(auditGeneratedWebsite(files).valid);assert.equal(r.publicationAuthorized,false);
});
test('preserve explicit copy, headings, data, custom routes and unsupported feature scope',()=>{
 const original=spec('en');
 original.pages[0].sections[0].body='Owner-approved copy.';
 original.pages[2].sections.unshift({kind:'features',title:'Exact list',items:[{title:'Confirmed suspension service',body:'€45'}]});
 original.pages.push({path:'custom.html',title:'Custom',sections:[{kind:'hero',title:'Custom',body:fallback.en[5]}]});
 const next=composeCreativeContent(original,{prompt:'Create a website for a bike repair business',language:'en',name:'Creative QA'});
 assert.equal(next.pages[0].sections[0],original.pages[0].sections[0]);assert.equal(next.pages[2].sections[0],original.pages[2].sections[0]);assert.equal(next.pages.at(-1),original.pages.at(-1));
 assert.equal(next.pages.length,original.pages.length);assert.equal(next.capabilities,undefined);
});
test('ambiguous, negated, quoted or unrelated scope is unchanged',()=>{
 const original=spec('en');
 for(const prompt of ['Create a website for a bike repair shop and car repair shop','Create a website for a restaurant and bakery','Create a website, not a bakery','Create a website with title "bike repair"','Create a website for a research portal. Describe bike repair.','Create a bike repair site or bakery','Create a generic website. Heading: "A bakery"']){
  assert.equal(recognizeCreativeBusiness(prompt),null,prompt);assert.equal(composeCreativeContent(original,{prompt,language:'en',name:'Creative QA'}),original);
 }
});
test('explicit flexible headings, body, data and actions survive',()=>{
 const prompt='Create a website for a bakery.\nWEBSITE STRUCTURE:\n1. HERO\n- Heading: The original heading\n- Text: Owner-approved body.\n2. CONTACT\n- Heading: Original contact heading';
 const parsed=parseFlexibleBrief(prompt,'en'),model=compileFlexibleBrief(parsed,'Bakery QA');
 const next=composeCreativeFlexible(model,{prompt,language:'en'});assert.equal(next.pages[0].sections[0],model.pages[0].sections[0]);
 assert.equal(next.pages[0].sections[1].heading,model.pages[0].sections[1].heading);assert(next.pages[0].sections[1].body[0].includes('selection'));
});
test('requested topics change actual visitor copy while excluded or quoted topics do not appear',async()=>{
 const base='Create a website for a bicycle repair workshop.';
 const first=await generate(base+' Present brakes and tyres.','en',spec('en'));
 const second=await generate(base+' Present the chain. Do not present brakes. Text: Present tyres.','en',spec('en'));
 assert(first.result.project.files['services.html'].includes('Explore information about brakes and tyres.'));
 assert(second.result.project.files['services.html'].includes('Explore information about the chain.'));
 assert(!second.result.project.files['services.html'].includes('Explore information about brakes'));
 assert(!second.result.project.files['services.html'].includes('Explore information about tyres'));
 assert.equal(first.result.project.files['index.html'],second.result.project.files['index.html']);
});
test('live French fallback contact and CTA replaced without touching meaningful owner text; SQ list grammar stays natural',async()=>{
 const original=spec('fr');
 original.pages[0].sections[1]={kind:'cta',title:'Parlons de votre projet',body:'Présentez votre projet et vos objectifs.'};
 original.pages[3].sections[0]={kind:'hero',title:'Contact',body:'Présentez votre projet et vos objectifs.'};
 original.pages[1].sections.push({kind:'cta',title:'Parlons de votre projet',body:'Texte approuvé du propriétaire.'});
 const r=await generate('Créez un site professionnel pour un atelier de réparation de vélos à Bruxelles.','fr',original);
 for(const path of ['index.html','contact.html']){
  assert(r.result.project.files[path].includes('Parlons de votre vélo'));assert(!r.result.project.files[path].includes('Présentez votre projet et vos objectifs.'));
 }
 assert(r.result.project.files['about.html'].includes('Texte approuvé du propriétaire.'));
 const sq=await generate('Krijo website profesional për furrë buke. Prezanto bukën me brumë natyral dhe kroasanët.','sq',spec('sq'));
 assert(sq.result.project.files['services.html'].includes('Më shumë informacion: buka me brumë natyral dhe kroasanët.'));
});
