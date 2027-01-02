import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {recognizeCreativeBusiness} from '../creative-content.mjs';
import {resolveImageIntelligence,stockImagePlan,stockImageInfo} from '../image-intelligence.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {auditGeneratedWebsite} from '../quality-audit.mjs';
const cases=[
 {language:'sq',asset:'bicycle-workshop',profile:'bike-shop',direction:'cycle-workshop',prompt:'Krijo website me emrin VELOCRAFT. Dyqan biçikletash me faqet Kreu, Katalogu dhe Kontakt. Pa porosi online dhe pa pagesa online.',hero:'Gjej biçikletën për udhëtimin tënd',pages:['Kreu','Katalogu','Kontakt'],paths:['index.html','katalogu.html','kontakt.html']},
 {language:'en',asset:'bicycle-workshop',profile:'bike-shop',direction:'cycle-workshop',prompt:'Create a website for a bicycle shop named VELOCRAFT. Website pages: Home, Products, Contact. No online payments.',hero:'Find a bicycle for your next ride',pages:['Home','Products','Contact'],paths:['index.html','products.html','contact.html']},
 {language:'fr',asset:'bicycle-workshop',profile:'bike-shop',direction:'cycle-workshop',prompt:'Créez un site professionnel pour un magasin de vélos. Pages : Accueil, Catalogue, Contact. Sans paiements en ligne.',hero:'Trouvez le vélo de votre prochaine sortie',pages:['Accueil','Catalogue','Contact'],paths:['index.html','catalogue.html','contact.html']},
 {language:'sq',asset:'automotive-workshop',profile:'auto',direction:'automotive-workshop',prompt:'Krijo website për servis makinash. Faqet: Kreu, Shërbimet, Kontakt. Pa pagesa online.',hero:'Kupto çfarë i nevojitet makinës',pages:['Kreu','Shërbimet','Kontakt'],paths:['index.html','sherbimet.html','kontakt.html']},
 {language:'en',asset:'cleaning-service',profile:'cleaning',direction:'cleaning-service',prompt:'Create a website for a cleaning company. Website pages: Home, Services, Contact. No online payments.',hero:'A space worth caring for',pages:['Home','Services','Contact'],paths:['index.html','services.html','contact.html']},
 {language:'fr',asset:'automotive-workshop',profile:'auto',direction:'automotive-workshop',prompt:'Créez un site pour un garage automobile. Pages : Accueil, Services, Contact. Sans paiements en ligne.',hero:'Comprenez les besoins de votre voiture',pages:['Accueil','Services','Contact'],paths:['index.html','services.html','contact.html']}
];
const transport=c=>({interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:c.paths.map((path,i)=>({path,title:c.pages[i],sections:[{kind:'hero',title:c.pages[i]}]}))}})});
const seeds={imageSeed:'live',colorSeed:'live',typographySeed:'live',brandSeed:'live',componentSeed:'live',animationSeed:'live',depthSeed:'live'};
for(const c of cases)test('first generation uses grounded content and matching image: '+c.profile+' '+c.language,async()=>{
 const input={name:'XSUS visual QA',language:c.language,prompt:c.prompt,...seeds};assert.equal(recognizeCreativeBusiness(c.prompt)?.id,c.profile);
 const r=await generateFromPrompt(input,transport(c));assert.equal(r.status,'draft',JSON.stringify(r.questions));const {files}=r.result.project;
 assert.equal(r.visualIntelligence.imageIntelligence.id,c.asset);assert(r.visualIntelligence.imageIntelligence.applied);assert.equal(r.visualIntelligence.appliedDirection,c.direction);assert.equal(r.visualIntelligence.depthIntelligence.applied,false);
 const html=files['index.html'];assert(html.includes(c.hero),c.hero);assert(html.includes(stockImagePlan(c.asset,c.language).caption));assert(html.includes('data:image/jpeg;base64,'));assert(!html.includes('xs-depth-scene'));assert(!r.publicationAuthorized);assert(auditGeneratedWebsite(files).valid);
 const base=await generateFromPrompt({...input,prompt:c.prompt+'\nImages: none'},transport(c));assert.equal(base.status,'draft');assert(!base.result.project.files['index.html'].includes('xs-ai-stock'));assert.deepEqual(websiteFeatures(files),websiteFeatures(base.result.project.files));
 for(const path of Object.keys(files).filter(p=>p.endsWith('.html'))){assert(inspectPublicationSource(files,path).ok);if(path!=='index.html')assert(!files[path].includes('xs-ai-stock'))}
 if(c.profile==='bike-shop')assert.equal(websiteFeatures(files).catalog,true);
});
test('scope, explicit owner photo, prohibited illustrations and false sector matches are safe',()=>{
 const p='Create a website for a bicycle shop',opt={seed:'seed',language:'en'};
 for(const value of [p+' without photos',p+' with our real photos',p+'\nImages: none',p+' without illustrations',p+' text only','Create a website for a bicycle shop and restaurant','Create a website for a bicycle shop or cleaning company','Create a website with title "bike shop"','Create a website for research. Describe bike repair.'])assert.equal(resolveImageIntelligence(value,opt).status,'retain',value);
 assert.equal(remember('Create a website for an electronics shop').id,'electronics-showroom');assert.equal(remember(p+'\nImages: bicycle workshop').id,'bicycle-workshop');assert.equal(remember(p+'\nImages: automotive workshop').status,'retain');
 function remember(s){return resolveImageIntelligence(s,opt)}
 assert.equal(recognizeCreativeBusiness('Create a website named VELOCRAFT.\nIndustry: bicycle shop')?.id,'bike-shop');
 assert.equal(recognizeCreativeBusiness('Create a website for a restaurant.\nIndustry: bicycle shop'),null);
 for(const id of ['bicycle-workshop','automotive-workshop','cleaning-service'])assert(stockImageInfo(id,'compact').bytes<stockImageInfo(id).bytes/2);
});
test('comma-and-conjunction page lists preserve all known routes and quoted titles',async()=>{
 const {parseFlexibleBrief}=await import('../flexible-brief.mjs');
 for(const [language,prompt,names] of [['sq','Krijo website për dyqan biçikletash. Faqet: Kreu, Katalogu dhe Kontakt. Pa pagesa online.',['Kreu','Katalogu','Kontakt']],['en','Create a website for a bicycle shop. Pages: Home, Products and Contact. No online payments.',['Home','Products','Contact']],['fr','Créez un site pour un magasin de vélos. Pages : Accueil, Catalogue et Contact. Sans paiements en ligne.',['Accueil','Catalogue','Contact']]])assert.deepEqual(parseFlexibleBrief(prompt,language).entries.map(x=>x.title),names);
 const custom=parseFlexibleBrief('Create a website for a bicycle shop. Pages: Home, "Products and Contact". No online payments.','en');
 assert.deepEqual(custom.entries.map(x=>x.title),['Home','Products and Contact']);
});
test('new hero copy does not replace explicit headline, copy or owner-selected actions',async()=>{
 const {parseFlexibleBrief,compileFlexibleBrief}=await import('../flexible-brief.mjs'),{composeCreativeFlexible}=await import('../creative-content.mjs');
 const prompt='Create a website for a bicycle shop.\nWEBSITE STRUCTURE:\n1. HERO\n- Heading: VELOCRAFT original headline\n- Text: Owner-approved body.\n- Button: View | Contact\n2. CONTACT';
 const model=compileFlexibleBrief(parseFlexibleBrief(prompt,'en'),'VELOCRAFT'),next=composeCreativeFlexible(model,{prompt,language:'en',implicitHeadings:false});assert.deepEqual(next.pages[0].sections[0],model.pages[0].sections[0]);
});
test('implicit bicycle shop has real catalogue/contact links and an informational selection guide; explicit section limits preserved',async()=>{
 const c=cases[0],input={name:'VELOCRAFT',language:'sq',prompt:'Krijo website për dyqan biçikletash. Faqet: Kreu, Katalogu dhe Kontakt. Pa porosi online dhe pa pagesa online.',...seeds};
 const r=await generateFromPrompt(input,transport(c));assert.equal(r.status,'draft');const home=r.result.project.files['index.html'];assert(home.includes('Zgjidh me kujdes'));assert(home.includes('Ku udhëton'));assert(home.includes('Përmasa dhe rehatia'));assert(home.includes('Shiko katalogun'));assert(home.includes('Na kontakto'));assert(!home.includes('data-xs-feature="catalog"'));
 const restricted=await generateFromPrompt({...input,prompt:input.prompt+' Vetëm një seksion në kreu.'},transport(c));assert.equal(restricted.status,'draft');assert(!restricted.result.project.files['index.html'].includes('xs-bike-selection-guide'));
});
