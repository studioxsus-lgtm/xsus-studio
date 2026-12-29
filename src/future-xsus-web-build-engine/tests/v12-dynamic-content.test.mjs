import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseDynamicContent,composeDynamicContent,composeDynamicFlexible} from '../dynamic-content.mjs';
import {parseFlexibleBrief,compileFlexibleBrief} from '../flexible-brief.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {inspectPublicationSource} from '../publication.mjs';
const cases=[
 ['en','Build a website for a bicycle repair workshop.','Content topics: city bicycles, brake adjustments\nContent audience: city commuters\nContent tone: warm',['city bicycles','brake adjustments','city commuters'],'Get to know city bicycles'],
 ['sq','Krijo website për një muze.','Temat e përmbajtjes: qeramikë artizanale, letra historike\nAudienca e përmbajtjes: familjet me fëmijë\nToni i përmbajtjes: revistore',['qeramikë artizanale','letra historike','familjet me fëmijë'],'Në fokus: qeramikë artizanale'],
 ['fr','Créez un site professionnel pour une boulangerie.','Sujets du contenu : pain au levain, croissants\nPublic du contenu : familles\nTon du contenu : direct',['pain au levain','croissants','familles'],'À découvrir : pain au levain']
];
const local={en:['Home','About','Services','Contact'],sq:['Kreu','Rreth nesh','Shërbimet','Kontakt'],fr:['Accueil','À propos','Services','Contact']};
const fallback={en:'Explore our approach and discover what we can create together.',sq:'Zbuloni qasjen tonë dhe mundësitë e bashkëpunimit.',fr:'Découvrez notre approche et les possibilités de collaboration.'};
function spec(language){return {pages:['index.html','about.html','services.html','contact.html'].map((path,i)=>({path,title:local[language][i],sections:[{kind:'hero',title:local[language][i],body:fallback[language]}]}))}}
const transport=reviewed=>({interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:reviewed})});
test('three languages, explicit and natural clauses, no leakage into core planning',()=>{
 for(const [language,base,fields,topics] of cases){
  const p=parseDynamicContent(base+'\n'+fields,language);
  assert.equal(p.status,'ready');assert.equal(p.prompt,base);assert.deepEqual(p.topics,topics.slice(0,2));assert.equal(p.audience,topics[2]);
 }
 for(const [lang,prompt,topic] of [['en','Build a shop specializing in ceramic bowls.','ceramic bowls'],['sq','Krijo një studio e specializuar në fotografi portretesh.','fotografi portretesh'],['fr','Créez une boutique spécialisée dans la céramique artisanale.','la céramique artisanale']]){
  const p=parseDynamicContent(prompt,lang);assert.equal(p.source,'specialty-clause');assert.deepEqual(p.topics,[topic]);assert.equal(p.prompt,prompt);
 }
});
test('malformed, contradictory, excluded, injection or unsupported tone is clarified rather than made into copy',()=>{
 for(const p of ['Content topics: pizza\nContent topics: pasta','Content topics: <script>','Content topics: publish website','Content topics: €20','Content topics: guaranteed cure','Content topics: pizza\nContent tone: unknown','Content topics: pizza\nDo not mention pizza','Content audience: families','Content topics: pizza, pizza']){
  const r=parseDynamicContent('Build a website.\n'+p);assert.equal(r.status,'clarification_required',p);
 }
 for(const p of ['Build a restaurant.','Build a website about "specializing in pottery".','Build a website not specializing in pottery.','Build a shop specializing in pottery or textiles.'])assert.equal(parseDynamicContent(p).status,'retain',p);
});
test('same business different brief changes actual visitor-facing output, preserves routes/data and source review',async()=>{
 for(const [language,base,fields,topics,heading] of cases){
  const reviewed=spec(language),original=structuredClone(reviewed),input={name:'QA Dynamic',language,colorSeed:'fixed'};
  const before=await generateFromPrompt({...input,prompt:base},transport(reviewed));
  let seen;const t=transport(reviewed);t.interpret=async req=>{seen=req.prompt;return {contractVersion:'1.0.0',status:'ready'}};
  const r=await generateFromPrompt({...input,prompt:base+'\n'+fields},t);
  assert.equal(r.status,'draft',JSON.stringify(r.questions));assert.deepEqual(reviewed,original);assert.equal(seen,base);
  const a=before.result.project.files,b=r.result.project.files;assert(b['index.html'].includes(heading),b['index.html'].slice(0,2000));for(const subject of topics)assert(b['index.html'].includes(subject));
  assert(b['services.html'].includes(topics[0]));assert.notEqual(b['index.html'],a['index.html']);assert.equal(b['contact.html'],a['contact.html']);
  assert.deepEqual(Object.keys(b).sort(),Object.keys(a).sort());assert.deepEqual(websiteFeatures(b),websiteFeatures(a));assert.deepEqual(collectionSourceState(b).records,collectionSourceState(a).records);
  assert(!r.publicationAuthorized);assert(r.result.project.validation.valid);for(const path of Object.keys(b).filter(p=>p.endsWith('.html')))assert(inspectPublicationSource(b,path).ok);
  assert(r.contentIntelligence.appliedPages.includes('index.html'));
 }
 const reviewed=spec('en'),base='Build a website for a bicycle repair workshop.';
 const warm=await generateFromPrompt({name:'QA',prompt:base+'\nContent topics: city bicycles\nContent tone: warm'},transport(reviewed));
 const direct=await generateFromPrompt({name:'QA',prompt:base+'\nContent topics: city bicycles\nContent tone: direct'},transport(reviewed));
 assert(warm.result.project.files['index.html'].includes('Get to know city bicycles'));assert(direct.result.project.files['index.html'].includes('Explore city bicycles'));
});
test('owner copy, explicit headings and item facts, custom pages and operational content retain exact identity',()=>{
 const plan=parseDynamicContent('Build a website.\nContent topics: pottery');
 const reviewed=spec('en');reviewed.pages[0].sections[0].body='Owner-approved home copy.';reviewed.pages[2].sections[0].items=[{title:'Confirmed bowl',body:'€45'}];
 reviewed.pages.push({path:'booking.html',title:'Booking',sections:[{kind:'hero',title:'Booking',body:fallback.en}]});
 const r=composeDynamicContent(reviewed,plan,{name:'QA',language:'en'});
 for(const i of [0,2,3,4])assert.equal(r.spec.pages[i],reviewed.pages[i]);
 const raw=parseFlexibleBrief('Build a website for a bakery.\nWEBSITE STRUCTURE:\n1. HERO\n- Heading: The original heading\n- Text: Owner copy.\n2. CONTACT\n- Heading: Original contact heading','en');
 const model=compileFlexibleBrief(raw,'QA'),f=composeDynamicFlexible(model,plan,{language:'en'});
 assert.deepEqual(f.model,model);
});
test('actual strict flexible generation keeps reservations and collection contracts',async()=>{
 const reviewed={pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Home'}]}]};
 const common='Create a website for a family restaurant with 3 pages: Home, Menu, Reservations. Reservation requests require owner confirmation. No online payments.\nData collection: Visit requests\nFields: Name = text; Quantity = integer 1-10\nAccess: public requests\nRules: maximum 30\nBusiness rules: Accept only if Quantity <= 5\nCollection page: Reservations';
 const generate=prompt=>generateFromPrompt({name:'QA',prompt,language:'en',imageSeed:'fixed'},transport(reviewed));
 const a=await generate(common),b=await generate(common+'\nContent topics: seasonal dishes, family meals\nContent audience: parents with children\nContent tone: warm');
 assert.equal(a.status,'draft');assert.equal(b.status,'draft',JSON.stringify(b.questions));const af=a.result.project.files,bf=b.result.project.files;
 assert(bf['index.html'].includes('Get to know seasonal dishes'));assert(bf['index.html'].includes('parents with children'));assert.deepEqual(Object.keys(af).sort(),Object.keys(bf).sort());assert.deepEqual(websiteFeatures(af),websiteFeatures(bf));
 assert.deepEqual(collectionSourceState(af).records.map(({index,...r})=>r),collectionSourceState(bf).records.map(({index,...r})=>r));assert(bf['reservations.html'].includes('reservation'));assert(!b.publicationAuthorized);
});
test('distinct visitor journeys on menu, products, exhibitions, rooms and training pages',()=>{
 const plan=parseDynamicContent('Build a website.\nContent topics: local heritage, artisan craft\nContent tone: editorial');
 const routes=[['index','Home'],['menu','Menu'],['products','Products'],['exhibitions','Exhibitions'],['rooms','Rooms'],['courses','Courses'],['services','Services']];
 const reviewed={pages:routes.map(([path,title])=>({path:path+'.html',title,sections:[{kind:'hero',title,body:fallback.en}]}))};
 const r=composeDynamicContent(reviewed,plan,{name:'QA',language:'en'});
 assert.equal(r.applied.length,routes.length);const bodies=r.spec.pages.map(p=>p.sections[0].body);assert.equal(new Set(bodies).size,routes.length);
 assert(bodies[1].includes('allergens'));assert(bodies[2].includes('variants'));assert(bodies[3].includes('exhibits'));assert(bodies[4].includes('room details'));assert(bodies[5].includes('learning programme'));
 assert(r.spec.pages.every(p=>p.sections[0].body.includes('local heritage')&&p.sections[0].body.includes('artisan craft')));
});
test('a topic before unrelated no-payment instruction is valid and an exact authored placeholder is kept',()=>{
 const p=parseDynamicContent('Build a website for a museum without online payments.\nContent topics: museum');
 assert.equal(p.status,'ready');
 const r=spec('en'),literal=parseDynamicContent('Build a website.\nText: '+fallback.en+'\nContent topics: pottery');
 assert.equal(composeDynamicContent(r,literal,{name:'QA',language:'en'}).spec,r);
 const title=parseDynamicContent('Build a website.\nHeading: Home\nContent topics: pottery'),next=composeDynamicContent(r,title,{name:'QA',language:'en'});
 assert.equal(next.spec.pages[0].sections[0].title,'Home');assert(next.spec.pages[0].sections[0].body.includes('pottery'));
});
test('generated inner-page editorial fallback is enriched, exact owner text and booking notices are not replaced',async()=>{
 const prompt='Krijo një website për muze arti me 3 faqe: Kreu, Ekspozitat, Kontakt. Formular kontakti. Pa pagesa online.\nTemat e përmbajtjes: qeramikë artizanale, letra historike\nToni i përmbajtjes: revistore';
 // The upstream review omits the requested exhibition route, exactly the
 // production case in which grounding has to supply it.
 const reviewed={pages:[{path:'index.html',title:'Kreu',sections:[{kind:'hero',title:'Kreu'}]},{path:'contact.html',title:'Kontakt',sections:[{kind:'hero',title:'Kontakt'}]}]};
 const r=await generateFromPrompt({name:'QA',prompt,language:'sq'},transport(reviewed));assert.equal(r.status,'draft');
 const f=r.result.project.files;
 assert(f['exhibitions.html'].includes('Fokusi i ekspozitave: letra historike'));
 assert(f['exhibitions.html'].includes('qeramikë artizanale'));assert(f['exhibitions.html'].includes('Kontrollo ekspozitat e konfirmuara'));
 assert(r.contentIntelligence.appliedPages.includes('exhibitions.html'));
 const owner=structuredClone(reviewed);owner.pages.push({path:'exhibitions.html',title:'Ekspozitat',sections:[{kind:'hero',title:'Ekspozitat',body:'Përshkrimi i miratuar nga pronari.'}]});
 const plan=parseDynamicContent(prompt,'sq'),out=composeDynamicContent(owner,plan,{name:'QA',language:'sq',fallbackOnly:true});
 assert.equal(out.spec,owner);
 const flex=parseFlexibleBrief('Create a website for a shop with 3 pages: Home, Products, Contact. Catalog and contact requests. No online payments.','en');
 const model=compileFlexibleBrief(flex,'QA'),res=composeDynamicFlexible(model,parseDynamicContent('Create a shop.\nContent topics: ceramic bowls'),{language:'en',implicitHeadings:true});
 const catalog=res.model.pages.find(x=>x.path==='products.html').sections[0];
 assert.equal(catalog.feature,'catalog');assert(catalog.body.join(' ').includes('ceramic bowls'));assert(catalog.body.join(' ').includes('no online payments'));
});
