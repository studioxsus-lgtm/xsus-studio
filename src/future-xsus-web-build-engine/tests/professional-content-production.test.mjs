import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {groundPageContent,pageRole} from '../content-grounding.mjs';
import {extractDeclaredBusinessDetails} from '../declared-business-details.mjs';
const fallback={
 sq:['Zbuloni qasjen tonë dhe mundësitë e bashkëpunimit.','Filloni një bashkëbisedim','Na tregoni për projektin dhe rezultatet që dëshironi të arrini.','Detajet plotësohen nga pronari i website-it.'],
 en:['Explore our approach and discover what we can create together.','Start a conversation','Tell us about your project and the outcomes you want to achieve.','Details are completed by the website owner.'],
 fr:['Découvrez notre approche et les possibilités de collaboration.','Démarrer une conversation','Parlez-nous de votre projet et des résultats que vous souhaitez obtenir.','Les détails seront complétés par le propriétaire du site.']
};
const sample=(lang,paths=[])=>{
 const [body,cta,second,detail]=fallback[lang];
 return {pages:[{path:'index.html',title:'Home',sections:[{type:'hero',title:'Test',text:body},{kind:'cta',title:cta,body:second}]},...paths.map(([path,title,items])=>({path,title,sections:[{kind:'hero',title,body},{kind:'cta',title:cta,body:second},...(items?[{kind:'features',title,items:items.map(x=>({title:x,body:detail}))}]:[])]}))],design:{palette:'studio'}};
};
const generate=(prompt,language,specification)=>generateFromPrompt({name:'Test',prompt,language},{interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification})});
const hotel=[
 ['sq','Krijo website për hotel me dhoma, rezervime, galeri dhe kontakt','Zbulo vendin e qëndrimit tënd','Gjej dhomën e përshtatshme','Një kërkesë nuk është rezervim i konfirmuar','Dhomat'],
 ['en','Build a hotel website with rooms, reservations, gallery and contact','Make room for your next stay','Find your room','A request is not a confirmed room booking','Rooms'],
 ['fr','Créez un site pour un hôtel avec chambres, réservations, galerie et contact','Préparez votre prochain séjour','Trouvez votre chambre','Une demande ne constitue pas une réservation','Chambres']
];
for(const [lang,prompt,home,rooms,booking,title] of hotel)test('hotel reviewed generic fallback '+lang,async()=>{
 const spec=sample(lang,[['nested/rooms.html',title,['Suite A','Suite B']],['booking.html','Booking']]);
 const original=structuredClone(spec);
 const out=await generate(prompt,lang,spec);
 assert.deepEqual(spec,original);assert.equal(out.status,'draft');
 const {files,validation}=out.result.project;
 assert.equal(validation.valid,true);
 assert.ok(files['index.html'].includes(home));
 assert.ok(files['nested/rooms.html'].includes(rooms));
 assert.ok(files['booking.html'].includes(booking));
 assert.ok(!files['rooms.html']);assert.ok(!files['reservations.html']);
 for(const path of ['index.html','nested/rooms.html','booking.html']){
  for(const old of fallback[lang])assert.ok(!files[path].includes(old),old);
 }
 assert.ok(files['nested/rooms.html'].includes('Suite A'));
 assert.ok(!files['nested/rooms.html'].match(/\d+\s*€/));
 assert.equal(out.result.runtimeConnected,false);assert.equal(out.publicationAuthorized,false);
});
const appointments=[
 ['sq','Krijo website për salon flokësh me rezervim takimesh, shërbime, kontakt dhe faqen e çmimeve','Gjej stilin tënd','Konfirmimi i takimit','Çmimet e shërbimeve'],
 ['en','Create a hair salon website with appointment booking, services, contact and a pricing page','Find your style','Appointment confirmation','Service prices'],
 ['fr','Créez un site pour un salon de coiffure avec prise de rendez-vous, services, contact et page des tarifs','Trouvez votre style','Confirmation du rendez-vous','Tarifs des prestations']
];
for(const [lang,prompt,home,booking,prices] of appointments)test('appointment and service pricing editorial '+lang,async()=>{
 const spec=sample(lang,[['booking.html','Booking'],['prices.html',lang==='sq'?'Çmimet':lang==='fr'?'Tarifs':'Prices']]);
 const out=await generate(prompt,lang,spec);
 assert.equal(out.status,'draft');const {files}=out.result.project;
 assert.ok(files['index.html'].includes(home));
 assert.ok(files['booking.html'].includes(booking));
 assert.ok(files['prices.html'].includes(prices));
 assert.equal(files['appointments.html'],undefined);
 assert.ok(files['services.html']);
 for(const path of ['index.html','booking.html','prices.html'])for(const old of fallback[lang])assert.ok(!files[path].includes(old),old);
 assert.ok(!files['prices.html'].match(/\d+\s*€/));assert.equal(out.publicationAuthorized,false);
});
const variants=[
 ['sq','Krijo dyqan veshjesh me katalog. Pa pagesa online.','Zbulo koleksionin e veshjeve'],
 ['en','Build an electronics store with products','Explore electronics'],
 ['fr','Créez une boutique de vêtements avec catalogue','Découvrez la collection de vêtements'],
 ['sq','Krijo portofol për fotograf dasmash','Fotografi për ditën e dasmës'],
 ['en','Build a wedding photographer portfolio','Photography for your wedding day'],
 ['fr','Créez un portfolio de photographe de mariage','Photographie pour votre mariage'],
 ['sq','Krijo një klinikë dentare','Informacion për kujdesin dentar'],
 ['en','Build a dental clinic website','Dental care information'],
 ['fr','Créez un site pour une clinique dentaire','Informations sur les soins dentaires'],
 ['sq','Krijo faqe për shkollë gjuhësh','Zhvillo aftësitë gjuhësore'],
 ['en','Build a language school website','Develop your language skills'],
 ['fr','Créez un site pour une école de langues','Développez vos compétences linguistiques'],
 ['sq','Krijo website për muze arti','Zbulo botën e artit'],
 ['en','Create an art museum website','Discover the world of art'],
 ['fr','Créez un site pour un musée d’art','Découvrez le monde de l’art']
];
for(const [language,prompt,heading] of variants)test('specific request '+heading,async()=>{
 const out=await generate(prompt,language,sample(language));
 assert.equal(out.status,'draft');assert.ok(out.result.project.files['index.html'].includes(heading));
 assert.ok(!out.result.project.files['index.html'].includes(fallback[language][0]));
});
test('competing or negated subtype does not impose a specific business',()=>{
 const spec=sample('en');
 const out=groundPageContent(spec,{prompt:'Build a clothing store and electronics store',name:'Test',language:'en'});
 assert.equal(out.pages[0].sections[0].title,'Discover the shop');
 assert.equal(groundPageContent(spec,{prompt:'Build an online shop, not a clothing store',name:'Test',language:'en'}),spec);
});
test('copies exactly only explicitly labelled business fields on the existing contact page and preserves reviewed facts',async()=>{
 const spec=sample('sq',[['contact.html','Kontakti'],['rooms.html','Dhomat']]);
 const section={kind:'features',title:'Dhomë A',items:[{title:'Tarifa',body:'80 € për natë'}]};
 spec.pages[2].sections.push(section);
 const prompt='Krijo website për hotel me dhoma dhe kontakt.\nAdresa e biznesit: Rruga e Provës 12 & hyrja B; Email i biznesit: qa@example.test; Telefoni i biznesit: +32 000 00 00 00; Orari i biznesit: 09:00–18:00';
 const out=await generate(prompt,'sq',spec);const {files}=out.result.project;
 for(const value of ['Rruga e Provës 12 &amp; hyrja B','qa@example.test','+32 000 00 00 00','09:00–18:00']){
  assert.ok(files['contact.html'].includes(value),value);
  assert.ok(!files['index.html'].includes(value));
 }
 assert.deepEqual(out.result.plan.pages.find(p=>p.path==='rooms.html').sections.at(-1),section);
 assert.ok(files['rooms.html'].includes('80 € për natë'));
 assert.equal(out.publicationAuthorized,false);
});
test('ambiguous, conflicting, malformed and excluded contact fields are not added',()=>{
 const details=extractDeclaredBusinessDetails('Build a hotel; Business email: first@example.test; Business email: second@example.test; Business phone: invalid; Business address: <script>; Opening hours: 10:00–16:00; Password: private; Email: personal@example.test');
 assert.deepEqual([...details],[['hours','10:00–16:00']]);
 assert.equal(extractDeclaredBusinessDetails('Build a hotel, do not publish contact details; Business email: qa@example.test').size,0);
 assert.equal(extractDeclaredBusinessDetails('Create a hotel; Adresa e biznesit: secret token').size,0);
});
test('no contact route is invented for data alone and reviewed contact values are not overwritten',()=>{
 const spec=sample('en');
 const result=groundPageContent(spec,{prompt:'Build a hotel; Business email: qa@example.test',name:'Test',language:'en'});
 assert.equal(result.pages.length,1);
 const withContact=sample('en',[['contact.html','Contact']]);
 withContact.pages[1].sections.push({kind:'features',title:'Contact information',items:[{title:'Email',body:'owner@example.test'}]});
 const next=groundPageContent(withContact,{prompt:'Build a hotel; Business email: qa@example.test',name:'Test',language:'en'});
 assert.ok(!JSON.stringify(next).includes('qa@example.test'));
 assert.ok(JSON.stringify(next).includes('owner@example.test'));
});
test('localized role aliases for lodging and prices',()=>{
 assert.equal(pageRole({path:'nested/chambres.html',title:'Rooms'}),'rooms');
 assert.equal(pageRole({path:'pricing.html',title:'Tarifs'}),'prices');
 assert.equal(pageRole({path:'nested/dhomat.html',title:'Dhomat'}),'rooms');
});
test('hotel coastal wording and pizzeria wording use explicit prompt, not invented amenities or prices',async()=>{
 for(const [language,prompt,heading] of [
  ['sq','Krijo hotel buzë detit','Planifiko një qëndrim pranë bregdetit'],
  ['en','Build a seaside hotel website','Plan a stay by the coast'],
  ['fr','Créez un site pour un hôtel en bord de mer','Préparez un séjour au bord de la mer'],
  ['sq','Krijo website për piceri','Zbulo botën e picave'],
  ['en','Build a pizzeria website','Discover the world of pizza'],
  ['fr','Créez un site pour une pizzeria','Découvrez l’univers des pizzas']
 ]){
  const out=await generate(prompt,language,sample(language));
  assert.equal(out.status,'draft');assert.ok(out.result.project.files['index.html'].includes(heading),heading);
 }
});
