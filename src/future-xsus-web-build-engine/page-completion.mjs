// Initial website editorial completion. Only existing, implicit visitor pages
// are enriched. The content is grounded in the opening business brief, never
// invented records, offers, prices, addresses, credentials or capabilities.
import {inferPresentationProfile,presentationSectorConflict} from './adaptive-design.mjs';
import {recognizeCreativeBusiness,creativeBusinessCandidates,travelPageRole} from './creative-content.mjs';
import {pageRole,isBoilerplate,isPlaceholderSection} from './content-grounding.mjs';
import {firstDraftCards} from './first-draft-content.mjs';
const fold=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const langIndex={en:0,sq:1,fr:2};
const L=(en,sq,fr)=>[en,sq,fr];
const local=(value,language)=>value?.[langIndex[language]];
// Each context supplies a meaningful headline, subject and three concrete
// questions to explore. These are editorial topics, not claimed stock/services.
const contexts={
 homegoods:{
  title:L('Make everyday spaces feel like home','Jepi jetë hapësirës tënde','Un intérieur qui vous ressemble'),
  focus:L('home décor, lighting and everyday textiles','dekorimet, ndriçimi dhe tekstilet e shtëpisë','la décoration, l’éclairage et les textiles du quotidien'),
  topics:[L('Materials and textures','Materialet dhe teksturat','Matières et textures'),L('Size and placement','Përmasat dhe vendosja','Dimensions et emplacement'),L('Care and practical use','Kujdesi dhe përdorimi','Entretien et usage')]
 },
 fashion:{
  title:L('Find your own everyday style','Gjej stilin tënd të përditshëm','Trouvez votre style au quotidien'),
  focus:L('clothing, combinations and garment care','veshjet, kombinimet dhe kujdesi për materialet','les vêtements, les associations et leur entretien'),
  topics:[L('Fit and sizing','Prerja dhe përmasat','Coupe et tailles'),L('Fabrics and comfort','Pëlhurat dhe rehatia','Tissus et confort'),L('Combining pieces','Kombinimi i veshjeve','Associer les pièces')]
 },
 tech:{
  title:L('Technology for the way you work and live','Teknologji për punën dhe jetën tënde','La technologie au rythme de votre quotidien'),
  focus:L('electronic devices, accessories and compatibility','pajisjet elektronike, aksesorët dhe përputhshmëria','les appareils électroniques, accessoires et compatibilités'),
  topics:[L('Device compatibility','Përputhshmëria e pajisjeve','Compatibilité'),L('Everyday use','Përdorimi i përditshëm','Usage quotidien'),L('Specifications and care','Specifikimet dhe kujdesi','Caractéristiques et entretien')]
 },
 retail:{
  title:L('Discover your next favourite','Zbulo zgjedhjen tënde të radhës','Découvrez votre prochain coup de cœur'),
  focus:L('products, practical details and informed choices','produktet, detajet praktike dhe zgjedhjet e menduara','les produits, les détails pratiques et les choix éclairés'),
  topics:[L('Product details','Detajet e produktit','Détails des produits'),L('Suitable options','Variantet e përshtatshme','Options adaptées'),L('Availability and conditions','Disponueshmëria dhe kushtet','Disponibilité et conditions')]
 },
 restaurant:{
  title:L('A table for your next moment','Një tryezë për çastin tënd','Une table pour votre prochain moment'),
  focus:L('the menu, flavours and planning a meal','menuja, shijet dhe planifikimi i vaktit','la carte, les saveurs et la préparation d’un repas'),
  topics:[L('Menu and flavours','Menuja dhe shijet','Carte et saveurs'),L('Ingredients and allergens','Përbërësit dhe alergjenët','Ingrédients et allergènes'),L('Dining arrangements','Organizimi i vaktit','Organisation du repas')]
 },
 bakery:{
  title:L('A moment around fresh baking','Një moment me bukë dhe pjekje','Un moment autour du pain'),
  focus:L('bread, baked goods and ingredients','buka, produktet e pjekura dhe përbërësit','le pain, les produits de boulangerie et les ingrédients'),
  topics:[L('Bread selection','Përzgjedhja e bukës','Choix des pains'),L('Ingredients and allergens','Përbërësit dhe alergjenët','Ingrédients et allergènes'),L('Collection and freshness','Tërheqja dhe freskia','Retrait et fraîcheur')]
 },
 travel:{
  title:L('Your next journey starts here','Udhëtimi yt i radhës fillon këtu','Votre prochain voyage commence ici'),
  focus:L('destinations, itineraries and travel planning','destinacionet, itineraret dhe planifikimi i udhëtimit','les destinations, itinéraires et la préparation du voyage'),
  topics:[L('Destinations and season','Destinacionet dhe sezoni','Destinations et saison'),L('Transport and stay','Transporti dhe qëndrimi','Transport et séjour'),L('Travel conditions','Kushtet e udhëtimit','Conditions du voyage')]
 },
 hospitality:{
  title:L('Make room for your next stay','Gjej vendin e qëndrimit tënd','Préparez votre prochain séjour'),
  focus:L('rooms, comfort and guest arrangements','dhomat, rehatia dhe organizimi i qëndrimit','les chambres, le confort et les modalités du séjour'),
  topics:[L('Room type and capacity','Lloji dhe kapaciteti i dhomës','Type et capacité de chambre'),L('Facilities and comfort','Pajisjet dhe rehatia','Équipements et confort'),L('Arrival and departure','Mbërritja dhe largimi','Arrivée et départ')]
 },
 auto:{
  title:L('Know what your car needs','Kupto çfarë i nevojitet makinës','Comprenez les besoins de votre voiture'),
  focus:L('vehicle condition, maintenance and assessment','gjendja e automjetit, mirëmbajtja dhe kontrolli','l’état du véhicule, son entretien et le diagnostic'),
  topics:[L('Vehicle and symptoms','Automjeti dhe simptomat','Véhicule et symptômes'),L('Maintenance history','Historiku i mirëmbajtjes','Historique de l’entretien'),L('Scope and estimate','Puna dhe preventivi','Travaux et devis')]
 },
 'bike-shop':{
  title:L('Find a bicycle for your next ride','Gjej biçikletën për udhëtimin tënd','Trouvez le vélo de votre prochaine sortie'),
  focus:L('bicycles, fit and riding needs','biçikletat, përmasat dhe nevojat e udhëtimit','les vélos, la taille et les besoins de déplacement'),
  topics:[L('Riding terrain','Terreni i udhëtimit','Terrain de déplacement'),L('Fit and comfort','Përmasat dhe rehatia','Taille et confort'),L('Accessories and care','Aksesorët dhe kujdesi','Accessoires et entretien')]
 },
 bike:{
  title:L('Ready for the next ride','Gati për udhëtimin e radhës','Prêt pour la prochaine sortie'),
  focus:L('bicycle maintenance and repair information','mirëmbajtja dhe informacioni i riparimit të biçikletave','l’entretien et les informations de réparation des vélos'),
  topics:[L('Bicycle type','Lloji i biçikletës','Type de vélo'),L('Changes in handling','Ndryshimet në drejtim','Changements de comportement'),L('Repair assessment','Vlerësimi i riparimit','Évaluation des réparations')]
 },
 cleaning:{
  title:L('A space worth caring for','Një ambient që meriton kujdes','Un espace qui mérite de l’attention'),
  focus:L('cleaning requirements, surfaces and timing','nevojat e pastrimit, sipërfaqet dhe koha','les besoins de nettoyage, les surfaces et le calendrier'),
  topics:[L('Type and size of space','Lloji dhe madhësia e ambientit','Type et surface du lieu'),L('Surfaces and materials','Sipërfaqet dhe materialet','Surfaces et matériaux'),L('Access and timing','Aksesi dhe koha','Accès et disponibilité')]
 },
 museum:{
  title:L('Discover stories through objects and art','Zbulo histori përmes objekteve dhe artit','Découvrez des histoires à travers les objets et l’art'),
  focus:L('exhibitions, collections and visitor information','ekspozitat, koleksionet dhe informacioni për vizitorët','les expositions, collections et informations pratiques'),
  topics:[L('Exhibition themes','Temat e ekspozitave','Thèmes des expositions'),L('Collection context','Konteksti i koleksionit','Contexte des collections'),L('Planning a visit','Planifikimi i vizitës','Préparer une visite')]
 },
 architecture:{
  title:L('Spaces shaped around people','Hapësira të projektuara për njerëzit','Des espaces pensés pour les personnes'),
  focus:L('architectural design, interior spaces and the design process','projektimi arkitektonik, hapësirat e brendshme dhe procesi i projektimit','la conception architecturale, les espaces intérieurs et le processus de création'),
  topics:[L('Site and needs','Vendi dhe nevojat','Site et besoins'),L('Concept and layout','Koncepti dhe organizimi','Concept et agencement'),L('Materials and implementation','Materialet dhe realizimi','Matériaux et réalisation')]
 },
 photography:{
  title:L('Moments worth capturing','Çaste që ia vlen të ruhen','Des moments à immortaliser'),
  focus:L('photographic sessions, visual style and the intended use of images','seancat fotografike, stili vizual dhe përdorimi i imazheve','les séances photo, le style visuel et l’usage des images'),
  topics:[L('Occasion and location','Rasti dhe vendi','Occasion et lieu'),L('Lighting and composition','Drita dhe kompozimi','Lumière et composition'),L('Image selection and delivery','Përzgjedhja dhe dorëzimi i fotove','Sélection et livraison des images')]
 },
 portfolio:{
  title:L('Ideas brought to life','Ide që marrin formë','Des idées qui prennent forme'),
  focus:L('creative work, design choices and project context','puna krijuese, zgjedhjet vizuale dhe konteksti i projekteve','les créations, choix visuels et contexte des projets'),
  topics:[L('Project objectives','Qëllimet e projektit','Objectifs du projet'),L('Creative approach','Qasja krijuese','Démarche créative'),L('Materials and results','Materialet dhe rezultatet','Supports et résultats')]
 },
 education:{
  title:L('Find your next step in learning','Gjej hapin tënd të radhës në mësim','Trouvez votre prochaine étape d’apprentissage'),
  focus:L('learning programmes, goals and admission information','programet mësimore, qëllimet dhe informacioni i pranimit','les programmes, objectifs d’apprentissage et inscriptions'),
  topics:[L('Learning interests','Interesat mësimore','Centres d’intérêt'),L('Level and schedule','Niveli dhe orari','Niveau et calendrier'),L('Admission conditions','Kushtet e pranimit','Conditions d’accès')]
 },
 professional:{
  title:L('Start with the questions that matter','Fillo me pyetjet që kanë rëndësi','Commencez par les questions essentielles'),
  focus:L('professional information, scope and consultation needs','informacioni profesional, fushëveprimi dhe nevojat për konsultë','les informations professionnelles, le périmètre et les besoins de consultation'),
  topics:[L('Your situation','Situata jote','Votre situation'),L('Relevant documents','Dokumentet përkatëse','Documents utiles'),L('Scope and next steps','Fushëveprimi dhe hapat','Périmètre et prochaines étapes')]
 },
 appointments:{
  title:L('Plan a moment for yourself','Planifiko një moment për veten','Prévoyez un moment pour vous'),
  focus:L('service options, preferences and appointments','mundësitë e shërbimit, preferencat dhe takimet','les prestations, préférences et rendez-vous'),
  topics:[L('Service preferences','Preferencat e shërbimit','Préférences de prestation'),L('Duration and requirements','Kohëzgjatja dhe kërkesat','Durée et conditions'),L('Available times','Oraret e disponueshme','Créneaux disponibles')]
 },
 florist:{
  title:L('Say it with flowers','Thuaje me lule','Dites-le avec des fleurs'),
  focus:L('flowers, colours and personal occasions','lulet, ngjyrat dhe rastet personale','les fleurs, les couleurs et les occasions'),
  topics:[L('Occasion and palette','Rasti dhe ngjyrat','Occasion et palette'),L('Arrangement preferences','Preferencat e kompozimit','Préférences de composition'),L('Collection arrangements','Mënyra e tërheqjes','Modalités de retrait')]
 },
 fitness:{
  title:L('Find your training rhythm','Gjej ritmin tënd të stërvitjes','Trouvez votre rythme d’entraînement'),
  focus:L('training preferences, routines and studio information','preferencat e stërvitjes, rutinat dhe informacioni i studios','les préférences d’entraînement, routines et informations du studio'),
  topics:[L('Training goals','Qëllimet e stërvitjes','Objectifs d’entraînement'),L('Experience and preferences','Përvoja dhe preferencat','Expérience et préférences'),L('Schedule and suitability','Orari dhe përshtatshmëria','Horaires et adéquation')]
 },
 generic:{
  title:L('Find the information you need','Gjej informacionin që të nevojitet','Trouvez les informations qui vous intéressent'),
  focus:L('the information, options and details of this website','informacioni, mundësitë dhe detajet e këtij website-i','les informations, options et détails de ce site'),
  topics:[L('Key information','Informacioni kryesor','Informations essentielles'),L('Practical details','Detajet praktike','Informations pratiques'),L('Next steps','Hapat e radhës','Prochaines étapes')]
 }
};
export function completionSector(prompt){
 const first=String(prompt??'').replace(/\b(?:no online payments|without online payments|pa pagesa online|sans paiements? en ligne)\b/giu,' ').replace(/"[^"\n]*"|“[^”\n]*”|«[^»\n]*»/gu,' ').split(/[.!?;\n]/u).map(s=>s.trim()).find(Boolean)??'';
 if(presentationSectorConflict(first)||/\b(?:or|ose|ou|not|instead|mos|jo|sans|pas de)\b/u.test(fold(first)))return 'generic';
 const niche=recognizeCreativeBusiness(prompt)?.id;if(niche)return niche;if(creativeBusinessCandidates(prompt).length)return 'generic';
 const profile=inferPresentationProfile(first);
 if(profile==='retail'){
  const basic=fold(first),matched=[
   ['homegoods',/\b(?:home decor|home accessories|home goods|aksesore shtepie|dekorime\w* (?:per )?shtep\w*|dekorime dhe aksesore shtepie|accessoires de maison|decoration interieure)\b/u],
   ['fashion',/\b(?:fashion|clothing|apparel|veshje\w*|vetements|mode)\b/u],
   ['tech',/\b(?:electronic\w*|technology|elektronik\w*|electronique|informatique)\b/u]
  ].filter(([,re])=>re.test(basic));
  if(matched.length===1)return matched[0][0];
 }
 return contexts[profile]?profile:'generic';
}
// Deliberate sparse layouts and explicit source/content/section directives
// remain the author's choice. The compiler does not silently expand them.
export function isCompletionBrief(prompt){
 if(typeof prompt!=='string'||prompt.length>1800)return false;
 const s=fold(prompt);
 if(/\b(?:(?:leave|keep|make|create) (?:\w+ ){0,3}(?:blank|empty)|(?:blank|empty) (?:website|page|section) only|placeholder.only|no content|no text|only (?:a |the )?(?:hero|header|one section)|hero only|single section|(?:leje|l[ei]) (?:\w+ ){0,3}bosh|vetem faqe bosh|pa tekst|pa permbajtje|vetem (?:seksioni i )?kreut|vetem hero|vetem nje seksion|(?:laissez|garder|gardez) (?:\w+ ){0,3}vide|page vide uniquement|sans contenu|sans texte|uniquement (?:le )?hero|une seule section)\b/u.test(s))return false;
 if(/^\s*(?:[-*]\s*)?(?:section|sections|website sections|website structure|structure|seksion(?:i|et)?|struktura|rubrique|structure du site|sections du site|heading|headline|title|titulli|titull|kryetitulli|titre|text|body|description|subtitle|pershkrim(?:i)?|tekst(?:i)?|nentitulli|texte|sous.titre|item|card|question|artikull|karte|pyetje|element|carte|cta|button|buton|bouton|layout|kompozimi|mise en page)\s*:/imu.test(s))return false;
 // Quoted operator prose or explicit content can be significant; leave it alone.
 if(/(?:text|heading|headline|description|write|show|teksti|titulli|pershkrim|shkruaj|shfaq|texte|titre|affiche|ecris)\s+(?:[^\n"“«]{0,40})["“«]/iu.test(prompt))return false;
 return true;
}
const aliasRole={hero:'home',catalog:'products',booking:'reservations',pricing:'prices',event:'announcements',support:'support',mission:'about'};
export function completionPageRole(page,section){
 if(page.path==='index.html'&&(!section||section.role==='hero'))return 'home';
 const named=pageRole(page)??travelPageRole(page.path);
 if(section?.role&&section.role!=='hero'&&section.role!=='custom'){
  const own=aliasRole[section.role]??section.role;
  if(page.path==='index.html'||named&&section.role==='contact'&&named!=='contact')return own;
  if(named)return named;
  return own;
 }
 if(named)return named;
 const s=fold(page.title??page.path);
 if(/^(?:team|our team|ekipi|stafi|equipe|notre equipe)$/.test(s))return 'about';
 if(/^(?:faq|questions frequentes|pyetjet e shpeshta)$/.test(s))return 'faq';
 return 'custom';
}
// Localised section introductions and guide themes. Every text is factual
// about how to evaluate a choice, not a fictional testimonial or inventory.
const roles={
 en:{
  home:['Explore the possibilities',f=>'Take a closer look at '+f+'. Find the information that matters before making your next choice.','A closer look'],
  about:['Get to know the focus',f=>'This website brings together information on '+f+'. Explore the relevant pages to understand the focus and discuss your needs.','What matters'],
  services:['Explore the services',f=>'Start with the details that matter for '+f+'. Describe what you need and confirm the exact scope with the provider.','Before agreeing to the work'],
  products:['Explore the selection',f=>'Compare the details of '+f+'. The catalogue shows only confirmed product records; availability and prices are managed by the owner.','Choose with confidence'],
  menu:['Plan your next meal',f=>'Explore '+f+'. Confirm the dishes, ingredients and allergens before ordering.','Before choosing a dish'],
  rooms:['Find your room',f=>'Consider '+f+'. Ask the hotel to confirm available rooms, dates and total cost.','Plan your stay'],
  destinations:['Find your destination',f=>'Explore '+f+'. Compare the type of trip and time of year before confirming an itinerary.','Find your travel inspiration'],
  offers:['Compare the options',f=>'Review the information on '+f+'. Confirm what is included and any conditions before accepting an offer.','What to compare'],
  prices:['Understand the cost',f=>'Consider '+f+' when comparing a quote. Ask for the confirmed price and what is included.','Before agreeing on a price'],
  reservations:['Plan your request',f=>'Share your needs regarding '+f+'. Confirm the available time, details and conditions with the business. A request alone is not confirmation.','Prepare your request'],
  appointments:['Plan your appointment',f=>'Share the details relevant to '+f+'. Availability and appointments need confirmation from the provider.','Before the appointment'],
  contact:['Let’s talk',f=>'Ask about '+f+'. Include enough detail in your message for the business to respond to your enquiry.','What to include in your message'],
  gallery:['Explore the visual details',f=>'Look at the details of '+f+'. Any AI illustrations are examples, not evidence of this business. Actual photographs are provided by the owner.','Details worth exploring'],
  projects:['Explore the work',f=>'Explore the ideas, choices and context behind '+f+'. Confirm the details of each actual project with the creator.','How to explore the work'],
  courses:['Find your learning direction',f=>'Consider '+f+'. Confirm the level, schedule and entry requirements before enrolling.','Prepare your learning plan'],
  admissions:['Prepare for admission',f=>'Review '+f+'. Confirm the documentation and criteria with the institution before applying.','Before applying'],
  exhibitions:['Explore the exhibitions',f=>'Discover the context of '+f+'. Confirm exhibits, dates and visitor information before your visit.','Plan your discovery'],
  tickets:['Plan admission',f=>'Check admission information for '+f+'. Confirm the ticket types, opening times and actual prices.','Before your visit'],
  ticketSales:['Check ticket information',f=>'Review '+f+'. Confirm availability and admission terms before making arrangements.','Visitor information'],
  delivery:['Delivery and returns',f=>'When enquiring about '+f+', confirm delivery options, charges and return conditions with the shop.','Before placing an order'],
  announcements:['Updates and information',f=>'Follow information related to '+f+'. Check the date and source of each announcement before relying on it.','Stay informed'],
  faq:['Frequently asked questions',f=>'Find practical guidance on '+f+'. If a detail has not been confirmed, contact the owner rather than assuming it.','Helpful questions'],
  support:['Learn how to support',f=>'Explore information about '+f+'. Any support arrangements and confirmed amounts must come from the owner.','Before providing support'],
  custom:['Explore this information',f=>'Explore the information relevant to '+f+'. Use the other pages to find related details and contact the owner for confirmation.','Related information']
 },
 sq:{
  home:['Zbulo mundësitë',f=>'Shiko më nga afër '+f+'. Gjej informacionin që ka rëndësi për zgjedhjen tënde të radhës.','Një vështrim më nga afër'],
  about:['Njihu me fokusin tonë',f=>'Ky website përmbledh informacionin për '+f+'. Njihu me faqet përkatëse dhe diskuto nevojat e tua.','Çfarë ka rëndësi'],
  services:['Zbulo shërbimet',f=>'Fillo me detajet që kanë rëndësi për '+f+'. Përshkruaj nevojën dhe konfirmo punën me ofruesin.','Para se të miratosh punën'],
  products:['Zbulo përzgjedhjen',f=>'Krahaso detajet për '+f+'. Katalogu paraqet vetëm produktet e konfirmuara; disponueshmëria dhe çmimet menaxhohen nga pronari.','Zgjidh me kujdes'],
  menu:['Planifiko vaktin tënd',f=>'Njihu me '+f+'. Konfirmo pjatat, përbërësit dhe alergjenët përpara porosisë.','Para se të zgjedhësh një pjatë'],
  rooms:['Gjej dhomën e përshtatshme',f=>'Mendo për '+f+'. Pyet hotelin për dhomat e lira, datat dhe koston totale.','Planifiko qëndrimin'],
  destinations:['Gjej destinacionin tënd',f=>'Eksploro '+f+'. Krahaso llojin e udhëtimit dhe sezonin para konfirmimit të itinerarit.','Gjej frymëzim për udhëtimin'],
  offers:['Krahaso mundësitë',f=>'Njihu me informacionin për '+f+'. Konfirmo çfarë përfshihet dhe kushtet para se të pranosh ofertën.','Çfarë të krahasosh'],
  prices:['Kupto koston',f=>'Mendo për '+f+' kur krahason një ofertë. Kërko çmimin e konfirmuar dhe çfarë përfshihet.','Para se të dakordësosh çmimin'],
  reservations:['Planifiko kërkesën tënde',f=>'Jep nevojat për '+f+'. Konfirmo orarin, detajet dhe kushtet me biznesin. Kërkesa nuk përbën konfirmim.','Përgatit kërkesën'],
  appointments:['Planifiko takimin',f=>'Jep detajet për '+f+'. Disponueshmëria dhe takimi konfirmohen nga ofruesi.','Para takimit'],
  contact:['Le të bisedojmë',f=>'Pyet për '+f+'. Jep detaje të mjaftueshme në mesazh që biznesi të mund të përgjigjet.','Çfarë të përfshish në mesazh'],
  gallery:['Zbulo detajet vizuale',f=>'Shiko detajet e lidhura me '+f+'. Ilustrimet me AI janë shembuj, jo dëshmi për biznesin. Fotot reale plotësohen nga pronari.','Detajet që ia vlen të shohësh'],
  projects:['Zbulo punën',f=>'Njihu me idetë, zgjedhjet dhe kontekstin pas '+f+'. Konfirmo detajet e projekteve reale me krijuesin.','Si ta eksplorosh punën'],
  courses:['Gjej drejtimin e mësimit',f=>'Mendo për '+f+'. Konfirmo nivelin, orarin dhe kriteret e hyrjes para regjistrimit.','Përgatit planin e mësimit'],
  admissions:['Përgatitu për pranim',f=>'Njihu me '+f+'. Konfirmo dokumentet dhe kriteret me institucionin para aplikimit.','Para aplikimit'],
  exhibitions:['Zbulo ekspozitat',f=>'Njihu me kontekstin për '+f+'. Konfirmo ekspozitat, datat dhe informacionin për vizitorët.','Planifiko zbulimin'],
  tickets:['Planifiko hyrjen',f=>'Kontrollo informacionin e hyrjes për '+f+'. Konfirmo llojet e biletave, oraret dhe çmimet reale.','Para vizitës'],
  ticketSales:['Kontrollo informacionin e biletave',f=>'Njihu me '+f+'. Konfirmo disponueshmërinë dhe kushtet e hyrjes.','Informacion për vizitorët'],
  delivery:['Dërgesat dhe kthimet',f=>'Kur pyet për '+f+', konfirmo mundësitë e dërgesës, kostot dhe kushtet e kthimit me dyqanin.','Para se të bësh porosi'],
  announcements:['Njoftime dhe informacion',f=>'Ndiq informacionin për '+f+'. Kontrollo datën dhe burimin e çdo njoftimi.','Qëndro i informuar'],
  faq:['Pyetjet e shpeshta',f=>'Gjej udhëzime praktike për '+f+'. Kur mungon një detaj i konfirmuar, pyet pronarin.','Pyetje të dobishme'],
  support:['Njihu me mbështetjen',f=>'Njihu me informacionin për '+f+'. Kushtet e mbështetjes dhe shumat konfirmohen nga pronari.','Para se të kontribuosh'],
  custom:['Njihu me informacionin',f=>'Eksploro informacionin për '+f+'. Përdor faqet e tjera për detaje të lidhura dhe kontakto pronarin për konfirmim.','Informacion i lidhur']
 },
 fr:{
  home:['Explorez les possibilités',f=>'Découvrez de plus près '+f+'. Retrouvez les informations utiles à votre prochain choix.','Un regard de plus près'],
  about:['Découvrez notre approche',f=>'Ce site rassemble des informations sur '+f+'. Consultez les pages concernées pour préciser vos besoins.','Les points essentiels'],
  services:['Découvrez les services',f=>'Identifiez les détails utiles concernant '+f+'. Décrivez vos besoins et confirmez le périmètre avec le prestataire.','Avant de convenir des travaux'],
  products:['Découvrez la sélection',f=>'Comparez les détails concernant '+f+'. Le catalogue présente uniquement les produits confirmés ; tarifs et stocks sont gérés par le propriétaire.','Choisir en connaissance de cause'],
  menu:['Préparez votre prochain repas',f=>'Découvrez '+f+'. Confirmez les plats, ingrédients et allergènes avant de commander.','Avant de choisir un plat'],
  rooms:['Trouvez votre chambre',f=>'Prenez en compte '+f+'. Demandez à l’hôtel de confirmer les chambres disponibles, les dates et le coût total.','Préparez votre séjour'],
  destinations:['Trouvez votre destination',f=>'Découvrez '+f+'. Comparez les types de voyage et les saisons avant de confirmer l’itinéraire.','Inspiration pour vos voyages'],
  offers:['Comparez les possibilités',f=>'Consultez les informations sur '+f+'. Confirmez les prestations incluses et les conditions avant d’accepter une offre.','Points à comparer'],
  prices:['Comprendre le coût',f=>'Tenez compte de '+f+' en comparant un devis. Demandez le tarif confirmé et les prestations incluses.','Avant de convenir du tarif'],
  reservations:['Préparez votre demande',f=>'Précisez vos besoins concernant '+f+'. Confirmez le créneau, les détails et conditions avec le commerce. Une demande ne vaut pas confirmation.','Préparer la demande'],
  appointments:['Préparez votre rendez-vous',f=>'Précisez les éléments utiles concernant '+f+'. Les créneaux et rendez-vous nécessitent la confirmation du prestataire.','Avant le rendez-vous'],
  contact:['Parlons-en',f=>'Renseignez-vous sur '+f+'. Donnez suffisamment de détails dans votre message pour permettre une réponse adaptée.','Que préciser dans votre message'],
  gallery:['Découvrez les détails visuels',f=>'Explorez les détails concernant '+f+'. Les illustrations IA sont des exemples et non des preuves de cet établissement. Les photos réelles sont fournies par le propriétaire.','Les détails à découvrir'],
  projects:['Découvrez les réalisations',f=>'Explorez les idées, choix et contexte de '+f+'. Confirmez les détails réels avec le créateur.','Comment découvrir les travaux'],
  courses:['Trouvez votre orientation',f=>'Prenez en compte '+f+'. Confirmez le niveau, les horaires et les conditions avant inscription.','Préparez votre apprentissage'],
  admissions:['Préparez votre admission',f=>'Consultez '+f+'. Confirmez les documents et critères auprès de l’établissement avant candidature.','Avant de candidater'],
  exhibitions:['Découvrez les expositions',f=>'Explorez le contexte de '+f+'. Confirmez les expositions, dates et informations pratiques avant votre visite.','Préparez votre découverte'],
  tickets:['Préparez votre entrée',f=>'Consultez les informations d’entrée concernant '+f+'. Confirmez les billets, horaires et tarifs.','Avant la visite'],
  ticketSales:['Consultez les billets',f=>'Découvrez '+f+'. Confirmez les disponibilités et conditions d’entrée.','Informations pratiques'],
  delivery:['Livraison et retours',f=>'Pour toute demande concernant '+f+', confirmez les modalités, frais et conditions de retour auprès de la boutique.','Avant toute commande'],
  announcements:['Actualités et informations',f=>'Suivez les informations concernant '+f+'. Vérifiez la date et la source de chaque annonce.','Restez informé'],
  faq:['Questions fréquentes',f=>'Trouvez des conseils pratiques concernant '+f+'. Lorsque les détails ne sont pas confirmés, demandez au propriétaire.','Questions utiles'],
  support:['Découvrez le soutien',f=>'Consultez les informations concernant '+f+'. Les modalités et montants sont confirmés par le propriétaire.','Avant de contribuer'],
  custom:['Découvrez ces informations',f=>'Consultez les informations concernant '+f+'. Les autres pages proposent des détails complémentaires ; contactez le propriétaire pour confirmation.','Informations complémentaires']
 }
};
// Role-specific visitor guidance: different pages address different decisions.
const guides={
 en:{
  home:[['Explore the details',x=>'Start with '+x+'.'],['Compare the possibilities',x=>'Think about '+x+' when choosing.'],['Plan your next step',x=>'Ask about '+x+' before deciding.']],
  about:[['The focus',x=>'Explore '+x+' to understand the approach.'],['What to consider',x=>'Pay attention to '+x+' when comparing information.'],['Discuss your needs',x=>'Share questions about '+x+' with the business.']],
  services:[['Describe your needs',x=>'Explain what you expect regarding '+x+'.'],['Agree on the scope',x=>'Confirm the work and details concerning '+x+'.'],['Confirm the arrangements',x=>'Ask about '+x+' and the conditions before agreeing.']],
  products:[['Compare the characteristics',x=>'Examine '+x+' in the product details.'],['Check suitability',x=>'Consider '+x+' before choosing a variant.'],['Confirm price and stock',x=>'Ask about '+x+' and check the recorded availability.']],
  menu:[['Explore the menu',x=>'Consider '+x+' when choosing a dish.'],['Dietary questions',x=>'Confirm '+x+' with the restaurant.'],['Before your visit',x=>'Discuss '+x+' and any requirements directly.']],
  rooms:[['Choose your room',x=>'Compare '+x+' for your group.'],['Check the facilities',x=>'Confirm '+x+' before making plans.'],['Confirm your stay',x=>'Ask about '+x+' and the confirmed total price.']],
  destinations:[['Choose the setting',x=>'Consider '+x+' for your preferred trip.'],['Compare the itinerary',x=>'Review '+x+' before committing.'],['Plan the details',x=>'Confirm '+x+' for your actual dates.']],
  offers:[['What is included?',x=>'Confirm whether the offer covers '+x+'.'],['Compare total cost',x=>'Review the cost and conditions around '+x+'.'],['Confirm the terms',x=>'Ask about '+x+' and any restrictions before agreeing.']],
  reservations:[['Tell us your preference',x=>'Include '+x+' in your request.'],['Choose a time',x=>'Ask whether '+x+' affects the available arrangements.'],['Await confirmation',x=>'Confirm '+x+' and the agreed details before proceeding.']],
  contact:[['Introduce your enquiry',x=>'Tell the business what interests you about '+x+'.'],['Provide useful details',x=>'Include your requirements regarding '+x+'.'],['Ask for confirmation',x=>'Ask the business to confirm '+x+'.']],
  gallery:[['Look at the details',x=>'Use any approved images to explore '+x+'.'],['Check the context',x=>'Consider how '+x+' is illustrated if photographs or illustrations are available.'],['Confirm actual materials',x=>'Ask for real details about '+x+' before deciding.']],
  default:[['Explore the subject',x=>'Find information about '+x+'.'],['Check the practical details',x=>'Consider '+x+' in relation to your needs.'],['Confirm the next step',x=>'Ask the business about '+x+'.']]
 },
 sq:{
  home:[['Njihu me detajet',x=>'Fillo me '+x+'.'],['Krahaso mundësitë',x=>'Mendo për '+x+' gjatë zgjedhjes.'],['Planifiko hapin tjetër',x=>'Pyet për '+x+' para se të vendosësh.']],
  about:[['Fokusi',x=>'Njihu me '+x+' për të kuptuar qasjen.'],['Çfarë të vlerësosh',x=>'Kushto vëmendje te '+x+' kur krahason informacionin.'],['Diskuto nevojat',x=>'Ndaj pyetjet për '+x+' me biznesin.']],
  services:[['Përshkruaj nevojën',x=>'Shpjego çfarë kërkon për '+x+'.'],['Dakordëso punën',x=>'Konfirmo punën dhe detajet për '+x+'.'],['Konfirmo organizimin',x=>'Pyet për '+x+' dhe kushtet përpara miratimit.']],
  products:[['Krahaso karakteristikat',x=>'Shiko '+x+' tek detajet e produktit.'],['Kontrollo përshtatshmërinë',x=>'Mendo për '+x+' para zgjedhjes së variantit.'],['Konfirmo çmimin dhe stokun',x=>'Pyet për '+x+' dhe kontrollo disponueshmërinë e regjistruar.']],
  menu:[['Zbulo menunë',x=>'Mendo për '+x+' kur zgjedh pjatën.'],['Përbërësit dhe alergjenët',x=>'Konfirmo '+x+' me restorantin.'],['Para vizitës',x=>'Diskuto '+x+' dhe çdo kërkesë drejtpërdrejt.']],
  rooms:[['Zgjidh dhomën',x=>'Krahaso '+x+' sipas numrit të mysafirëve.'],['Kontrollo ambientet',x=>'Konfirmo '+x+' para planifikimit.'],['Konfirmo qëndrimin',x=>'Pyet për '+x+' dhe çmimin total të konfirmuar.']],
  destinations:[['Zgjidh ambientin',x=>'Mendo për '+x+' për udhëtimin që preferon.'],['Krahaso itinerarin',x=>'Kontrollo '+x+' para se të vendosësh.'],['Planifiko hollësitë',x=>'Konfirmo '+x+' për datat reale.']],
  offers:[['Çfarë përfshihet?',x=>'Konfirmo nëse oferta mbulon '+x+'.'],['Krahaso koston totale',x=>'Kontrollo koston dhe kushtet për '+x+'.'],['Konfirmo kushtet',x=>'Pyet për '+x+' dhe kufizimet para miratimit.']],
  reservations:[['Trego preferencat',x=>'Përfshi '+x+' në kërkesën tënde.'],['Zgjidh kohën',x=>'Pyet si ndikon '+x+' te mundësitë e disponueshme.'],['Prit konfirmimin',x=>'Konfirmo '+x+' dhe detajet e dakordësuara.']],
  contact:[['Prezanto kërkesën',x=>'Tregoji biznesit çfarë të intereson për '+x+'.'],['Jep detaje të dobishme',x=>'Përfshi kërkesat e tua lidhur me '+x+'.'],['Kërko konfirmim',x=>'Kërko konfirmim për '+x+'.']],
  gallery:[['Vëzhgo detajet',x=>'Përdor imazhet e miratuara për të zbuluar '+x+'.'],['Shiko kontekstin',x=>'Mendo si ilustrohet '+x+' kur ka imazhe të disponueshme.'],['Konfirmo materialet reale',x=>'Pyet për detajet reale të '+x+' para zgjedhjes.']],
  default:[['Njihu me temën',x=>'Gjej informacion për '+x+'.'],['Kontrollo detajet praktike',x=>'Mendo për '+x+' sipas nevojave të tua.'],['Konfirmo hapin tjetër',x=>'Pyet biznesin për '+x+'.']]
 },
 fr:{
  home:[['Découvrez les détails',x=>'Commencez par explorer '+x+'.'],['Comparez les possibilités',x=>'Tenez compte de '+x+' pour votre choix.'],['Préparez la prochaine étape',x=>'Renseignez-vous sur '+x+' avant de décider.']],
  about:[['Les priorités',x=>'Explorez '+x+' pour comprendre la démarche.'],['Points à considérer',x=>'Prêtez attention à '+x+' en comparant les informations.'],['Échangez sur vos besoins',x=>'Partagez vos questions concernant '+x+'.']],
  services:[['Précisez vos besoins',x=>'Décrivez vos attentes concernant '+x+'.'],['Convenez du périmètre',x=>'Confirmez les travaux et détails concernant '+x+'.'],['Confirmez les modalités',x=>'Renseignez-vous sur '+x+' avant de donner votre accord.']],
  products:[['Comparez les caractéristiques',x=>'Examinez '+x+' dans les détails des produits.'],['Vérifiez l’adéquation',x=>'Prenez en compte '+x+' avant de choisir une variante.'],['Confirmez prix et stock',x=>'Renseignez-vous sur '+x+' et vérifiez les disponibilités enregistrées.']],
  menu:[['Découvrez la carte',x=>'Tenez compte de '+x+' en choisissant un plat.'],['Ingrédients et allergènes',x=>'Confirmez '+x+' auprès du restaurant.'],['Avant votre visite',x=>'Discutez de '+x+' et de vos besoins directement.']],
  rooms:[['Choisissez une chambre',x=>'Comparez '+x+' selon votre groupe.'],['Vérifiez les équipements',x=>'Confirmez '+x+' avant de prévoir votre séjour.'],['Confirmez le séjour',x=>'Renseignez-vous sur '+x+' et le tarif total.']],
  destinations:[['Choisissez le cadre',x=>'Tenez compte de '+x+' selon votre voyage.'],['Comparez l’itinéraire',x=>'Examinez '+x+' avant de vous engager.'],['Préparez les détails',x=>'Confirmez '+x+' pour vos dates réelles.']],
  offers:[['Quelles prestations incluses ?',x=>'Confirmez si l’offre couvre '+x+'.'],['Comparez le coût total',x=>'Examinez les frais et conditions concernant '+x+'.'],['Confirmez les conditions',x=>'Renseignez-vous sur '+x+' avant d’accepter.']],
  reservations:[['Précisez vos préférences',x=>'Incluez '+x+' dans votre demande.'],['Choisissez le moment',x=>'Demandez si '+x+' influence les modalités disponibles.'],['Attendez la confirmation',x=>'Confirmez '+x+' et les détails convenus.']],
  contact:[['Présentez votre demande',x=>'Indiquez ce qui vous intéresse concernant '+x+'.'],['Donnez des détails utiles',x=>'Précisez vos besoins concernant '+x+'.'],['Demandez confirmation',x=>'Demandez au commerce de confirmer '+x+'.']],
  gallery:[['Observez les détails',x=>'Explorez '+x+' à travers les images approuvées.'],['Examinez le contexte',x=>'Observez comment '+x+' sont illustrés lorsque des images sont disponibles.'],['Confirmez les éléments réels',x=>'Renseignez-vous sur '+x+' avant de décider.']],
  default:[['Explorez le thème',x=>'Trouvez les informations concernant '+x+'.'],['Vérifiez les détails pratiques',x=>'Tenez compte de '+x+' selon vos besoins.'],['Confirmez la prochaine étape',x=>'Renseignez-vous auprès du propriétaire sur '+x+'.']]
 }
};
const topicDetails={
 homegoods:[
  L('Ceramics, wood and textiles bring different textures to a room. Combine them according to the atmosphere you want.','Qeramika, druri dhe tekstilet sjellin tekstura të ndryshme në ambient. Kombinoji sipas atmosferës që dëshiron.','La céramique, le bois et les textiles apportent des textures différentes. Associez-les selon l’ambiance recherchée.'),
  L('Measure the space before choosing an item. Leave room for circulation and everyday use.','Mat hapësirën para zgjedhjes. Lër vend për lëvizje dhe përdorim të përditshëm.','Mesurez l’espace avant de choisir un objet. Prévoyez la circulation et l’usage quotidien.'),
  L('Check the material, cleaning instructions and suitability for the place where the object will be used.','Kontrollo materialin, udhëzimet e pastrimit dhe përshtatshmërinë për vendin ku do të përdoret.','Vérifiez la matière, les consignes d’entretien et l’adéquation avec son emplacement.')
 ],
 fashion:[
  L('Use the garment’s measurements and preferred fit, rather than assuming that a size label is universal.','Përdor matjet e veshjes dhe prerjen që preferon, jo vetëm etiketën e përmasës.','Fiez-vous aux mesures du vêtement et à la coupe souhaitée plutôt qu’à une taille supposée universelle.'),
  L('Different fabrics vary in weight, flexibility and care. Read the actual material information before choosing.','Pëlhurat ndryshojnë në peshë, elasticitet dhe kujdes. Lexo informacionin real të materialit para zgjedhjes.','Les tissus diffèrent par leur poids, leur souplesse et leur entretien. Consultez la composition réelle avant de choisir.'),
  L('Start with a versatile piece and consider how its shape and colours combine with the clothes you already own.','Fillo me një veshje të kombinueshme dhe mendo si forma e ngjyrat përshtaten me veshjet që ke.','Partez d’une pièce polyvalente et pensez à sa coupe et à ses couleurs avec votre garde-robe.')
 ],
 tech:[
  L('Match the connector, device model and compatibility requirements before selecting an accessory.','Kontrollo lidhësin, modelin e pajisjes dhe kushtet e përputhshmërisë para zgjedhjes së aksesorit.','Vérifiez le connecteur, le modèle et les conditions de compatibilité avant de choisir un accessoire.'),
  L('Consider where the device will be used, how often it travels and how it fits your daily routine.','Mendo ku do ta përdorësh pajisjen, sa shpesh e transporton dhe si përshtatet me rutinën tënde.','Pensez au lieu d’utilisation, aux déplacements et à la place de l’appareil dans votre routine.'),
  L('Compare the recorded specifications and warranty terms; do not assume performance from appearance alone.','Krahaso specifikimet e regjistruara dhe kushtet e garancisë; pamja nuk provon performancën.','Comparez les caractéristiques enregistrées et la garantie ; l’apparence seule ne prouve pas les performances.')
 ],
 restaurant:[
  L('Think about the kind of meal you want, from a quick lunch to a shared evening at the table.','Mendo për llojin e vaktit, nga një drekë e shpejtë te një mbrëmje e përbashkët në tryezë.','Pensez au type de repas souhaité, du déjeuner rapide à la soirée partagée.'),
  L('Ingredients and preparation may vary. Ask the restaurant about allergens and dietary needs before ordering.','Përbërësit dhe përgatitja mund të ndryshojnë. Pyet restorantin për alergjenët dhe nevojat dietike.','Les ingrédients et préparations peuvent varier. Signalez vos allergies et besoins alimentaires avant de commander.'),
  L('Confirm the number of guests, preferred time and whether the restaurant can accommodate the request.','Konfirmo numrin e mysafirëve, orarin e preferuar dhe mundësinë e restorantit për ta pranuar kërkesën.','Confirmez le nombre de convives, l’horaire souhaité et la possibilité d’accueillir la demande.')
 ],
 bakery:[
  L('Bread differs in crust, texture and intended use. Ask which items are actually available today.','Buka ndryshon në kore, teksturë dhe përdorim. Pyet cilat produkte janë realisht në dispozicion sot.','Le pain varie par sa croûte, sa texture et son usage. Renseignez-vous sur les produits disponibles.'),
  L('Check confirmed ingredients and allergens, especially when choosing filled or sweet baked goods.','Kontrollo përbërësit dhe alergjenët e konfirmuar, sidomos tek produktet me mbushje ose ëmbëlsirat.','Vérifiez les ingrédients et allergènes confirmés, notamment pour les viennoiseries garnies.'),
  L('Ask about the best collection time and how to keep the selected baked goods fresh.','Pyet për kohën e përshtatshme të tërheqjes dhe mënyrën e ruajtjes së freskisë.','Demandez le moment de retrait adapté et comment conserver la fraîcheur des produits.')
 ],
 travel:[
  L('A coastal break, a city visit and a mountain journey call for different seasons and planning.','Pushimet në bregdet, vizita në qytet dhe udhëtimi malor kërkojnë sezone e organizime të ndryshme.','Un séjour côtier, une visite urbaine et un voyage en montagne demandent des saisons et une préparation différentes.'),
  L('Compare travel duration, connections, luggage and accommodation before choosing an itinerary.','Krahaso kohëzgjatjen, lidhjet, bagazhet dhe akomodimin para zgjedhjes së itinerarit.','Comparez la durée, les correspondances, les bagages et l’hébergement avant de retenir un itinéraire.'),
  L('Read the confirmed inclusions, cancellation conditions and total price; no illustrative offer is guaranteed.','Lexo shërbimet e konfirmuara, kushtet e anulimit dhe çmimin total; asnjë ofertë ilustruese nuk garantohet.','Vérifiez les prestations confirmées, l’annulation et le prix total ; aucune offre illustrative n’est garantie.')
 ],
 hospitality:[
  L('Choose a room by the number of people, sleeping arrangements and your practical needs.','Zgjidh dhomën sipas numrit të personave, mënyrës së fjetjes dhe nevojave praktike.','Choisissez la chambre selon le nombre de personnes, les couchages et vos besoins pratiques.'),
  L('Check the facilities that matter to your stay, including accessibility and actual included services.','Kontrollo pajisjet që kanë rëndësi për qëndrimin, përfshirë aksesueshmërinë dhe shërbimet realisht të përfshira.','Vérifiez les équipements utiles à votre séjour, l’accessibilité et les prestations réellement incluses.'),
  L('Confirm check-in and departure arrangements, dates and the total rate directly with the hotel.','Konfirmo oraret e mbërritjes e largimit, datat dhe tarifën totale drejtpërdrejt me hotelin.','Confirmez les modalités d’arrivée et de départ, les dates et le tarif total auprès de l’hôtel.')
 ],
 auto:[
  L('Record the make, model, mileage, warning lights and symptoms when requesting an assessment.','Shëno markën, modelin, kilometrat, sinjalet paralajmëruese dhe simptomat kur kërkon kontroll.','Indiquez marque, modèle, kilométrage, voyants et symptômes pour demander une évaluation.'),
  L('Maintenance history helps the workshop understand previous repairs and inspections.','Historiku i mirëmbajtjes ndihmon servisin të kuptojë punët dhe kontrollet e mëparshme.','L’historique de l’entretien aide l’atelier à comprendre les travaux et contrôles précédents.'),
  L('Ask the workshop to confirm the proposed work, parts and estimated cost before authorisation.','Kërko nga servisi punën e propozuar, pjesët dhe preventivin përpara miratimit.','Demandez à l’atelier de confirmer les travaux, pièces et le devis avant autorisation.')
 ],
 cleaning:[
  L('A home, office and shared space may need different cleaning arrangements depending on use and size.','Një banesë, zyrë dhe ambient i përbashkët mund të kërkojnë organizime të ndryshme sipas përdorimit dhe madhësisë.','Un logement, un bureau et un espace partagé peuvent nécessiter des prestations différentes selon leur usage et leur taille.'),
  L('Describe the materials and sensitive surfaces so the provider can discuss the appropriate approach.','Përshkruaj materialet dhe sipërfaqet delikate që ofruesi të diskutojë qasjen e përshtatshme.','Décrivez les matériaux et surfaces sensibles afin de discuter de la méthode adaptée.'),
  L('Agree the areas to be cleaned, any access constraints and the preferred time before requesting a quote.','Dakordëso zonat e pastrimit, kufizimet e aksesit dhe kohën e preferuar para kërkesës për preventiv.','Précisez les zones à traiter, les contraintes d’accès et le créneau souhaité avant de demander un devis.')
 ],
 'bike-shop':[
  L('Urban streets, trails and longer routes place different demands on a bicycle.','Rrugët urbane, shtigjet dhe udhëtimet e gjata kanë kërkesa të ndryshme për biçikletën.','La ville, les sentiers et les longues sorties imposent des besoins différents au vélo.'),
  L('Check the frame size and riding position with the shop before choosing a model.','Kontrollo përmasën e kornizës dhe pozicionin e udhëtimit me dyqanin para zgjedhjes.','Vérifiez la taille du cadre et la position de conduite avec la boutique.'),
  L('Consider the accessories and maintenance information for the type of riding you plan.','Mendo për aksesorët dhe mirëmbajtjen sipas llojit të udhëtimit që planifikon.','Considérez les accessoires et conseils d’entretien adaptés à vos trajets.')
 ],
 architecture:[
  L('Begin with the site, the intended use and the needs of the people who will occupy the space.','Fillo me vendin, përdorimin e synuar dhe nevojat e njerëzve që do ta shfrytëzojnë hapësirën.','Commencez par le site, son usage prévu et les besoins des personnes qui occuperont les lieux.'),
  L('Discuss circulation, natural light and the relationship between rooms before choosing a layout.','Diskuto qarkullimin, dritën natyrale dhe lidhjen mes ambienteve para zgjedhjes së planimetrisë.','Discutez de la circulation, de la lumière naturelle et du lien entre les pièces avant de choisir un agencement.'),
  L('Compare materials by durability, maintenance and suitability; agree the deliverables and scope before work begins.','Krahaso materialet sipas qëndrueshmërisë, mirëmbajtjes dhe përshtatshmërisë; dakordëso punën para fillimit.','Comparez les matériaux selon leur durabilité, entretien et adéquation ; convenez du périmètre avant les travaux.')
 ],
 photography:[
  L('Discuss the occasion, location, number of participants and desired coverage before scheduling.','Diskuto rastin, vendin, numrin e pjesëmarrësve dhe llojin e fotografimit para planifikimit.','Discutez de l’occasion, du lieu, du nombre de participants et du reportage souhaité avant la séance.'),
  L('Lighting, distance and framing influence the feeling of an image; share visual references before the session.','Drita, distanca dhe kompozimi ndikojnë në ndjesinë e fotos; ndaj referenca vizuale para seancës.','Lumière, distance et cadrage influencent l’image ; partagez des références visuelles avant la séance.'),
  L('Agree how images will be selected, edited, delivered and used before confirming the service.','Dakordëso përzgjedhjen, përpunimin, dorëzimin dhe përdorimin e fotove para konfirmimit.','Convenez de la sélection, de la retouche, de la livraison et de l’usage des images avant confirmation.')
 ],
 portfolio:[
  L('Each project begins with a purpose and a specific set of practical constraints.','Çdo projekt fillon me një qëllim dhe kufizime konkrete praktike.','Chaque projet commence par un objectif et des contraintes pratiques précises.'),
  L('Look for the relationship between the creative choices, the audience and the intended result.','Shiko lidhjen mes zgjedhjeve krijuese, audiencës dhe rezultatit të synuar.','Observez le lien entre les choix créatifs, le public et le résultat recherché.'),
  L('Only approved work examples and confirmed project descriptions represent the creator’s actual portfolio.','Vetëm shembujt e miratuar dhe përshkrimet e konfirmuara përfaqësojnë portofolin real.','Seuls les exemples approuvés et les descriptions confirmées représentent le portfolio réel.')
 ]
};
const roleGuide={appointments:'reservations',prices:'offers',tickets:'offers',ticketSales:'offers',delivery:'products',projects:'about',courses:'services',admissions:'reservations',exhibitions:'destinations',announcements:'default',faq:'default',support:'default'};
function context(prompt,language){const id=completionSector(prompt),p=contexts[id]??contexts.generic;return {id,title:local(p.title,language),focus:local(p.focus,language),topics:p.topics.map(t=>local(t,language)),details:topicDetails[id]?.map(t=>local(t,language))??null}}
function editorial(ctx,role,language){
 const [heading,body,guide]=(roles[language][role]??roles[language].custom);
 const cards=(role==='home'&&ctx.details)?ctx.topics.map((title,i)=>({title,body:ctx.details[i]})):(guides[language][role]??guides[language][roleGuide[role]]??guides[language].default).map(([title,format],i)=>({title,body:format(ctx.topics[i].toLocaleLowerCase(language))}));
 return {heading:role==='home'?ctx.title:heading,body:body(ctx.focus),guide,cards};
}
const actionLabels={
 en:{products:'View catalogue',menu:'Explore menu',rooms:'View rooms',destinations:'Explore destinations',offers:'See offers',services:'Explore services',contact:'Contact us',about:'Learn more',projects:'View projects',courses:'Explore courses',exhibitions:'Explore exhibitions'},
 sq:{products:'Shiko katalogun',menu:'Zbulo menunë',rooms:'Shiko dhomat',destinations:'Zbulo destinacionet',offers:'Shiko ofertat',services:'Zbulo shërbimet',contact:'Na kontakto',about:'Njihu me ne',projects:'Shiko projektet',courses:'Zbulo kurset',exhibitions:'Zbulo ekspozitat'},
 fr:{products:'Voir le catalogue',menu:'Découvrir la carte',rooms:'Voir les chambres',destinations:'Découvrir les destinations',offers:'Voir les offres',services:'Découvrir les services',contact:'Nous contacter',about:'En savoir plus',projects:'Voir les projets',courses:'Découvrir les cours',exhibitions:'Découvrir les expositions'}
};
const priorities={home:['products','menu','rooms','destinations','services','projects','courses','exhibitions','contact','about'],about:['services','products','menu','rooms','destinations','contact'],products:['contact'],menu:['contact'],rooms:['contact'],destinations:['offers','contact'],offers:['contact'],services:['contact'],gallery:['products','menu','rooms','projects','contact'],prices:['contact'],contact:[]};
function pageActions(p,pages,role,language,prompt,inferred=false){
 if(/\b(?:no|without|avoid|never|mos|pa|sans|pas de)\s+(?:(?:decorative|action|veprimi|dekorativ\w*)\s+)?(?:buttons?|cta|butona?\w*|boutons?)\b/u.test(fold(prompt)))return [];
 const output=[];
 const ranking=inferred&&role==='home'?[...priorities.home.slice(0,-2),'reservations','appointments','contact','about']:(priorities[role]??['contact']);
 const labels={...actionLabels[language],reservations:{en:'Request a reservation',sq:'Kërko rezervim',fr:'Demander une réservation'}[language],appointments:{en:'Request an appointment',sq:'Kërko takim',fr:'Demander un rendez-vous'}[language]};
 for(const preferred of ranking){
  const matches=pages.filter(x=>x!==p&&completionPageRole(x,x.sections[0])===preferred&&x.title!==p.title);
  if(matches.length===1&&labels[preferred]&&!output.some(a=>a.target===matches[0].title))output.push({label:labels[preferred],target:matches[0].title});
  if(output.length===2)break;
 }
 return output;
}
export function completeFlexiblePages(model,{prompt,name,language,allowExtra=true,sourceModel=null,inferred=false}){
 if(!isCompletionBrief(prompt)||model.mode!=='pages'||!Object.hasOwn(langIndex,language))return model;
 const ctx=context(prompt,language);
 const pages=model.pages.map(p=>{
  const role=completionPageRole(p,p.sections[0]),copy=editorial(ctx,role,language);
  const originallySingle=p.sections.length===1,old=p.sections[0];
  let sections=p.sections.map((s,i)=>{
   const source=sourceModel?.pages.find(x=>x.path===p.path)?.sections[i];
   const repeatedGeneratedGallery=i===0&&role==='gallery'&&source&&!source.body.length&&!source.items.length&&!source.actions.length&&s.body.length===1&&model.pages.some(x=>x!==p&&x.sections[0]?.body[0]===s.body[0]);
   if(repeatedGeneratedGallery)return {...s,heading:copy.heading,body:[copy.body]};
   if(s.body.length||s.items.length||s.actions.length||s.goal!==null||s.received!==null)return s;
   const content=editorial(ctx,i===0?role:completionPageRole(p,s),language);
   const generic=s.heading===s.title||s.heading===name||s.heading===p.title;
   return {...s,heading:generic&&i===0&&role!=='custom'?content.heading:s.heading,body:[content.body]};
  });
  // An implicit first-generation page may have one useful intro but no
  // supporting content. Add exactly one bounded guide; preserve explicit lists,
  // forms, prior generated guide cards and the existing feature markers.
  if(allowExtra&&originallySingle&&!old.items.length&&old.goal===null&&old.received===null){
   const first=sections[0],actions=first.actions.length?[]:pageActions(p,model.pages,role,language,prompt,inferred);
   if(actions.length)sections=[{...first,actions}];
   let id='xs-page-guide';if(sections.some(s=>s.id===id))id+='-2';
   const suggestions=inferred?firstDraftCards(ctx.id,role,language):null;
   const guide=suggestions?.heading??copy.guide;
   sections=[...sections,{title:guide,heading:guide,role:role==='faq'?'faq':'custom',id,body:[],items:suggestions?.items??copy.cards,layout:'grid',actions:[],goal:null,received:null,feature:null}];
  }
  return sections.length!==p.sections.length||sections.some((s,i)=>s!==p.sections[i])?{...p,sections}:p;
 });
 return pages.some((p,i)=>p!==model.pages[i])?{...model,pages}:model;
}
export function completeReviewedPages(spec,{prompt,name,language,allowExtra=true}){
 if(!isCompletionBrief(prompt)||!Object.hasOwn(langIndex,language))return spec;
 const ctx=context(prompt,language);
 const pages=spec.pages.map(p=>{
  const role=completionPageRole(p),copy=editorial(ctx,role,language),single=p.sections.length===1;
  let sections=p.sections.map((s,i)=>{
   if(s.items?.length||s.actions?.length||s.components?.length||s.links?.length||s.button||s.cta)return s;
   const body=s.body??s.text;
   if(body&&!(isBoilerplate(body)&&isPlaceholderSection(s,p.title,name)))return s;
   const kind=s.kind??s.type;if(!['hero','features','cta','about','text','gallery','contact','faq'].includes(kind))return s;
   const heading=i===0&&role!=='custom'&&(isPlaceholderSection(s,p.title,name)||!body&&(s.title===p.title||s.title===name))?copy.heading:s.title;
   return {...s,title:heading,...(s.text!==undefined?{text:copy.body}:{}),...(s.body!==undefined||s.text===undefined?{body:copy.body}:{})};
  });
  if(allowExtra&&single&&!sections[0].items?.length&&!sections[0].actions?.length&&!sections[0].components?.length&&!sections[0].links?.length&&!sections[0].button&&!sections[0].cta){
   sections=[...sections,{kind:'features',title:copy.guide,items:copy.cards}];
  }
  return sections.length!==p.sections.length||sections.some((s,i)=>s!==p.sections[i])?{...p,sections}:p;
 });
 return pages.some((p,i)=>p!==spec.pages[i])?{...spec,pages}:spec;
}
