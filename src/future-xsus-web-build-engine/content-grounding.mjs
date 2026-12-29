import {analyzeWebsiteIntent} from './requirements-intent.mjs';
import {inferPresentationProfile} from './adaptive-design.mjs';
import {additionalSectorCopy,editorialVariant,editorialItemNotice} from './sector-editorial.mjs';
import {extractDeclaredBusinessDetails,attachDeclaredBusinessDetails} from './declared-business-details.mjs';

// Bounded content grounding for reviewed static drafts. Never invent business facts,
// prices, contact details, stock, photographs, appointments or active payment/booking.
const norm=s=>typeof s==='string'?s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[’']/g,' ').replace(/[^\p{L}\p{N}]+/gu,' ').trim():'';
const boilerplate=new Set([
 'Explore our approach and discover what we can create together.',
 'Discover our approach and the possibilities for collaboration.',
 'Tell us about your project and the outcomes you want to achieve.',
 'Tell us about your project',
 'Zbuloni qasjen tonë dhe mundësitë e bashkëpunimit.',
 'Zbuloni qasjen, vlerat dhe procesin tonë të punës.',
 'Discover our approach, values and work process.',
 'Découvrez notre approche, nos valeurs et notre processus de travail.',
 'Detajet plotësohen nga pronari i website-it.',
 'Details are completed by the website owner.',
 'Details will be provided by the website owner.',
 'Les détails seront complétés par le propriétaire du site.',
 'Na tregoni për projektin dhe rezultatet që dëshironi të arrini.',
 'Découvrez notre approche et les possibilités de collaboration.',
 'Découvrez notre approche et ce que nous pouvons créer ensemble.',
 'Parlez-nous de votre projet et des résultats que vous souhaitez obtenir.',
 'Parlez-nous de votre projet',
 'Start a conversation','Filloni një bashkëbisedim','Démarrer une conversation','Entamer une conversation'
].map(norm));
const genericTitles=new Set(['Start a conversation','Filloni një bashkëbisedim','Démarrer une conversation','Entamer une conversation','Explore our approach','Zbuloni qasjen tonë','Découvrez notre approche'].map(norm));
export const isBoilerplate=value=>boilerplate.has(norm(value));
export function isPlaceholderSection(section,pageTitle,name){
 if(!section||typeof section!=='object'||(section.items?.length??0)>0)return false;
 const body=section.body??section.text;
 const genericHeading=genericTitles.has(norm(section.title))||norm(section.title)===norm(pageTitle)||norm(section.title)===norm(name);
 return genericHeading&&(isBoilerplate(body)||!body);
}

// Heading, visitor-facing copy and a second action-oriented section. Each tuple
// is an editorial draft, not a claim that the owner already offers a service.
const common={
 en:{
  home:['Welcome','Explore the information on this website.','Explore the website','Use the navigation to find the information you need.'],
  about:['About','Learn about the organisation.','Our story','The owner will provide confirmed background, mission and team information.'],
  services:['Services','Review service information.','Service details','Check the confirmed scope and conditions of each service.'],
  contact:['Get in touch','Contact details and opening hours will be added by the owner.','Contact information','Check this page for the official address, phone number and email when available.'],
  gallery:['Gallery','Photographs and descriptions will be added by the owner.','Explore the gallery','Only approved images will be published here.'],
  announcements:['News and announcements','New announcements will appear here after they are confirmed.','Recent updates','Check back for confirmed news and events.'],
  tickets:['Tickets','Ticket categories, prices and availability will be provided by the venue.','Admission information','Check confirmed details before planning your visit.'],
  ticketSales:['Ticket sales','Online ticket sales are not active. Prices, capacity and a payment method must be configured first.','Purchase information','No payment can be made from this draft.'],
  exhibitions:['Exhibitions','Discover exhibition information as it is confirmed by the museum.','Plan your museum visit','Exhibition dates and descriptions will be published by the museum.'],
  menu:['Explore the menu','Menu categories, ingredients, allergens and prices will be confirmed by the restaurant.','Menu information','Contact the restaurant for current dishes and dietary information once contact details are available.'],
  reservations:['Plan your visit','Online reservations are not active. Available times, capacity and contact details must be confirmed by the owner.','Reservation information','No booking has been made from this draft.'],
  products:['Explore the catalogue','Product descriptions, specifications, prices and availability will be supplied by the shop.','Product information','Check confirmed stock and prices before ordering.'],
  delivery:['Delivery and returns','Delivery areas, shipping costs and return conditions will be confirmed by the shop.','Order information','Online orders and payments are not active.'],
  projects:['Explore the projects','Project descriptions, approved work samples and credits will be added by the creator.','Project details','Only approved project material will be presented here.'],
  courses:['Explore the programmes','Course descriptions, schedules and entry requirements will be provided by the school.','Learning information','Check confirmed programme details before enrolling.'],
  admissions:['Admissions','Entry requirements, application dates and fees will be provided by the institution.','Application information','No application is submitted from this draft.'],
  appointments:['Appointments','Available appointment times and contact details will be confirmed by the provider.','Appointment information','Online appointment booking is not active.'],
  faq:['Frequently asked questions','Confirmed answers will be added by the owner.','Find more information','Check the relevant pages for verified details.']
 },
 sq:{
  home:['Mirë se vini','Njihu me informacionin e kësaj faqeje.','Eksploro faqen','Përdor navigimin për të gjetur informacionin që të duhet.'],
  about:['Rreth nesh','Njihu me institucionin.','Historia jonë','Pronari plotëson historinë, misionin dhe informacionin e konfirmuar për ekipin.'],
  services:['Shërbimet','Njihu me informacionin e shërbimeve.','Detajet e shërbimeve','Kontrollo fushëveprimin dhe kushtet e konfirmuara të çdo shërbimi.'],
  contact:['Na kontakto','Të dhënat e kontaktit dhe orari do të shtohen nga pronari.','Informacion kontakti','Adresa zyrtare, telefoni dhe emaili shfaqen këtu pasi të konfirmohen.'],
  gallery:['Galeria','Fotografitë dhe përshkrimet do të shtohen nga pronari.','Shiko galerinë','Këtu publikohen vetëm imazhe të miratuara.'],
  announcements:['Lajme dhe njoftime','Njoftimet e reja shfaqen këtu pasi të konfirmohen.','Përditësimet','Kontrollo për lajme dhe aktivitete të konfirmuara.'],
  tickets:['Biletat','Llojet e biletave, çmimet dhe disponueshmëria do të konfirmohen nga institucioni.','Informacion për hyrjen','Kontrollo të dhënat e konfirmuara para vizitës.'],
  ticketSales:['Shitja e biletave','Shitjet online nuk janë aktive. Fillimisht duhen konfiguruar çmimet, kapaciteti dhe pagesat.','Informacion për blerjen','Nga ky projekt nuk kryhet asnjë pagesë.'],
  exhibitions:['Ekspozitat','Njihu me ekspozitat pasi informacioni të konfirmohet nga muzeu.','Planifiko vizitën','Datat dhe përshkrimet e ekspozitave publikohen nga muzeu.'],
  menu:['Zbulo menunë','Kategoritë e menusë, përbërësit, alergjenët dhe çmimet konfirmohen nga restoranti.','Informacion për menunë','Informacioni aktual për pjatat dhe alergjenët jepet nga restoranti.'],
  reservations:['Planifiko vizitën','Rezervimet online nuk janë aktive. Oraret e lira, kapaciteti dhe kontakti duhet të konfirmohen nga pronari.','Informacion për rezervimet','Nga ky projekt nuk është bërë asnjë rezervim.'],
  products:['Zbulo katalogun','Përshkrimet e produkteve, specifikimet, çmimet dhe disponueshmëria plotësohen nga dyqani.','Informacion për produktet','Kontrollo stokun dhe çmimet e konfirmuara para porosisë.'],
  delivery:['Dërgesat dhe kthimet','Zonat e dërgesës, kostot dhe kushtet e kthimit konfirmohen nga dyqani.','Informacion për porositë','Porositë dhe pagesat online nuk janë aktive.'],
  projects:['Zbulo projektet','Përshkrimet, shembujt e miratuar të punës dhe autorësia shtohen nga krijuesi.','Detajet e projekteve','Këtu paraqiten vetëm materiale të miratuara.'],
  courses:['Zbulo programet','Përshkrimet e kurseve, oraret dhe kushtet e pranimit plotësohen nga shkolla.','Informacion për mësimin','Kontrollo programet e konfirmuara para regjistrimit.'],
  admissions:['Pranimet','Kushtet e pranimit, datat dhe tarifat konfirmohen nga institucioni.','Informacion për aplikimin','Nga ky projekt nuk dorëzohet asnjë aplikim.'],
  appointments:['Takimet','Oraret e lira dhe të dhënat e kontaktit konfirmohen nga ofruesi.','Informacion për takimet','Rezervimet online të takimeve nuk janë aktive.'],
  faq:['Pyetjet e shpeshta','Përgjigjet e konfirmuara shtohen nga pronari.','Më shumë informacion','Kontrollo faqet përkatëse për detajet e verifikuara.']
 },
 fr:{
  home:['Bienvenue','Découvrez les informations de ce site.','Explorez le site','Utilisez la navigation pour trouver les informations utiles.'],
  about:['À propos','Découvrez l’organisation.','Notre histoire','Le propriétaire complétera les informations confirmées sur le parcours, la mission et l’équipe.'],
  services:['Services','Consultez les informations sur les services.','Détails des services','Vérifiez le périmètre et les conditions confirmés de chaque service.'],
  contact:['Contactez-nous','Les coordonnées et horaires seront complétés par le propriétaire.','Coordonnées','L’adresse officielle, le téléphone et le courriel seront affichés après confirmation.'],
  gallery:['Galerie','Les photographies et leurs descriptions seront ajoutées par le propriétaire.','Explorez la galerie','Seules les images approuvées seront publiées ici.'],
  announcements:['Actualités et annonces','Les nouvelles annonces seront affichées après confirmation.','Dernières informations','Consultez les nouvelles et événements confirmés.'],
  tickets:['Billets','Les catégories de billets, tarifs et disponibilités seront confirmés par le lieu.','Informations sur les entrées','Vérifiez les informations confirmées avant la visite.'],
  ticketSales:['Vente de billets','La vente en ligne n’est pas active. Les tarifs, la capacité et le paiement doivent être configurés.','Informations d’achat','Aucun paiement ne peut être effectué sur ce projet.'],
  exhibitions:['Expositions','Découvrez les expositions lorsque les informations seront confirmées par le musée.','Préparez votre visite','Les dates et descriptions seront publiées par le musée.'],
  menu:['Découvrez le menu','Les catégories, ingrédients, allergènes et prix seront confirmés par le restaurant.','Informations sur le menu','Les informations actuelles sur les plats et allergènes seront fournies par le restaurant.'],
  reservations:['Préparez votre visite','Les réservations en ligne ne sont pas actives. Les créneaux, la capacité et les coordonnées doivent être confirmés.','Informations sur les réservations','Aucune réservation n’a été effectuée sur ce projet.'],
  products:['Découvrez le catalogue','Les descriptions, caractéristiques, prix et disponibilités seront renseignés par la boutique.','Informations sur les produits','Vérifiez le stock et les prix confirmés avant de commander.'],
  delivery:['Livraison et retours','Les zones, frais de livraison et conditions de retour seront confirmés par la boutique.','Informations sur les commandes','Les commandes et paiements en ligne ne sont pas actifs.'],
  projects:['Découvrez les projets','Les descriptions, exemples approuvés et crédits seront ajoutés par le créateur.','Détails des projets','Seuls les contenus approuvés seront présentés.'],
  courses:['Découvrez les programmes','Les descriptions, horaires et conditions d’accès seront renseignés par l’établissement.','Informations pédagogiques','Vérifiez les programmes confirmés avant inscription.'],
  admissions:['Admissions','Les conditions, dates et frais seront confirmés par l’établissement.','Informations sur les candidatures','Aucune candidature ne peut être envoyée sur ce projet.'],
  appointments:['Rendez-vous','Les créneaux disponibles et les coordonnées seront confirmés par le prestataire.','Informations sur les rendez-vous','La réservation en ligne n’est pas active.'],
  faq:['Questions fréquentes','Les réponses confirmées seront ajoutées par le propriétaire.','Plus d’informations','Consultez les pages concernées pour les détails vérifiés.']
 }
};
const sectors={
 museum:{
  en:{home:['Discover the museum','Explore exhibitions, admission information and plan a museum visit.','Plan your visit','Check confirmed exhibitions, tickets and visitor information.'],about:['About the museum','Learn about the museum’s collection, mission and history as these details are supplied.'],services:['Visitor services','Accessibility, guided visits and visitor services will be confirmed by the museum.'],gallery:['Museum gallery','Photographs of exhibits and collections will be added after approval.']},
  sq:{home:['Zbulo muzeun','Njihu me ekspozitat, informacionin e hyrjes dhe planifiko vizitën në muze.','Planifiko vizitën','Kontrollo ekspozitat, biletat dhe informacionin e konfirmuar për vizitorët.'],about:['Rreth muzeut','Njihu me koleksionin, misionin dhe historinë e muzeut pasi këto detaje të plotësohen.'],services:['Shërbimet për vizitorët','Aksesueshmëria, vizitat me guidë dhe shërbimet konfirmohen nga muzeu.'],gallery:['Galeria e muzeut','Fotografitë e ekspozitave dhe koleksioneve shtohen pas miratimit.']},
  fr:{home:['Découvrez le musée','Explorez les expositions, les informations d’entrée et préparez votre visite.','Préparez votre visite','Consultez les expositions, billets et informations confirmés.'],about:['À propos du musée','Découvrez les collections, la mission et l’histoire du musée lorsque ces détails seront complétés.'],services:['Services aux visiteurs','L’accessibilité, les visites guidées et les services seront confirmés par le musée.'],gallery:['Galerie du musée','Les photographies des expositions et collections seront ajoutées après approbation.']}
 },
 restaurant:{
  en:{home:['Welcome to the restaurant','Discover the menu and information about dining at the restaurant.','Plan your next meal','Explore the menu and check reservation information when available.'],about:['About the restaurant','The cuisine, dining concept and story will be described here by the restaurant.'],services:['Dining information','Dining options, group arrangements and dietary information will be confirmed by the restaurant.'],gallery:['Restaurant gallery','Approved photographs of dishes and the dining space will be added here.']},
  sq:{home:['Mirë se vini në restorant','Zbulo menunë dhe informacionin për të ngrënë në restorant.','Planifiko vaktin tënd','Shiko menunë dhe informacionin e rezervimeve kur të jenë të disponueshme.'],about:['Rreth restorantit','Kuzhina, koncepti i restorantit dhe historia e tij do të përshkruhen nga pronari.'],services:['Informacion për restorantin','Mundësitë e ngrënies, grupet dhe informacioni dietik konfirmohen nga restoranti.'],gallery:['Galeria e restorantit','Këtu shtohen fotografitë e miratuara të pjatave dhe ambientit.']},
  fr:{home:['Bienvenue au restaurant','Découvrez le menu et les informations pour venir manger au restaurant.','Préparez votre prochain repas','Consultez le menu et les informations de réservation lorsqu’elles seront disponibles.'],about:['À propos du restaurant','La cuisine, le concept et l’histoire seront présentés par le restaurant.'],services:['Informations sur le restaurant','Les options de restauration, groupes et informations alimentaires seront confirmés par le restaurant.'],gallery:['Galerie du restaurant','Des photographies approuvées des plats et de la salle seront ajoutées ici.']}
 },
 retail:{
  en:{home:['Discover the shop','Explore the catalogue and product information as it becomes available.','Browse the collection','Check product descriptions, stock and prices before placing any order.'],about:['About the shop','Learn about the shop and its selection when the owner completes the information.'],services:['Shopping information','Product advice, delivery and returns will be described by the shop.'],gallery:['Product gallery','Approved product photographs and captions will be added by the shop.']},
  sq:{home:['Zbulo dyqanin','Eksploro katalogun dhe informacionin e produkteve kur të jenë të disponueshme.','Shiko koleksionin','Kontrollo përshkrimet, stokun dhe çmimet para çdo porosie.'],about:['Rreth dyqanit','Njihu me dyqanin dhe përzgjedhjen e tij pasi pronari të plotësojë informacionin.'],services:['Informacion për blerjet','Këshillat për produktet, dërgesat dhe kthimet përshkruhen nga dyqani.'],gallery:['Galeria e produkteve','Fotografitë dhe përshkrimet e miratuara shtohen nga dyqani.']},
  fr:{home:['Découvrez la boutique','Explorez le catalogue et les informations sur les produits lorsqu’elles seront disponibles.','Parcourez la collection','Vérifiez les descriptions, stocks et prix avant toute commande.'],about:['À propos de la boutique','Découvrez la boutique et sa sélection une fois les informations complétées par le propriétaire.'],services:['Informations d’achat','Les conseils, la livraison et les retours seront décrits par la boutique.'],gallery:['Galerie des produits','Les photographies et légendes approuvées seront ajoutées par la boutique.']}
 },
 portfolio:{
  en:{home:['Discover the portfolio','Explore creative work and project information provided by the creator.','Explore the projects','Browse approved work samples and project details when available.'],about:['About the creator','Background, experience and creative approach will be supplied by the portfolio owner.'],services:['Creative services','The creator will define available services, scope and contact details.'],gallery:['Work gallery','Approved work samples, photographs and credits will be added by the creator.']},
  sq:{home:['Zbulo portofolin','Eksploro punën krijuese dhe informacionin për projektet e krijuesit.','Eksploro projektet','Shiko shembujt e miratuar të punës dhe detajet kur të jenë të disponueshme.'],about:['Rreth krijuesit','Formimi, përvoja dhe qasja krijuese përshkruhen nga pronari i portofolit.'],services:['Shërbimet krijuese','Krijuesi përcakton shërbimet, fushën e punës dhe kontaktet.'],gallery:['Galeria e punës','Shembujt e miratuar, fotografitë dhe autorësia shtohen nga krijuesi.']},
  fr:{home:['Découvrez le portfolio','Explorez le travail créatif et les projets présentés par le créateur.','Explorez les projets','Consultez les travaux approuvés et leurs détails lorsqu’ils seront disponibles.'],about:['À propos du créateur','Le parcours, l’expérience et l’approche créative seront présentés par le propriétaire du portfolio.'],services:['Services créatifs','Le créateur précisera les services, leur périmètre et les coordonnées.'],gallery:['Galerie des travaux','Les travaux, photographies et crédits approuvés seront ajoutés par le créateur.']}
 },
 professional:{
  en:{home:['Discover professional services','Learn about services and appointment information after the provider confirms the details.','Find the right information','Review service descriptions and contact information before arranging a visit.'],about:['About the practice','The provider will supply the team’s qualifications, experience and professional information.'],services:['Professional services','The provider will confirm the service descriptions, scope and conditions.'],gallery:['Practice gallery','Approved photographs and captions will be provided by the practice.']},
  sq:{home:['Zbulo shërbimet profesionale','Njihu me shërbimet dhe informacionin e takimeve pasi ofruesi të konfirmojë detajet.','Gjej informacionin e duhur','Shiko përshkrimet dhe kontaktet para se të organizosh një vizitë.'],about:['Rreth institucionit','Kualifikimet, përvoja dhe informacioni profesional i ekipit plotësohen nga ofruesi.'],services:['Shërbimet profesionale','Përshkrimet, fushëveprimi dhe kushtet e shërbimeve konfirmohen nga ofruesi.'],gallery:['Galeria e institucionit','Fotografitë dhe përshkrimet e miratuara shtohen nga institucioni.']},
  fr:{home:['Découvrez les services professionnels','Découvrez les services et rendez-vous après confirmation des détails par le prestataire.','Trouvez les informations utiles','Consultez les services et coordonnées avant de prévoir une visite.'],about:['À propos du cabinet','Les qualifications, expériences et informations professionnelles seront fournies par le prestataire.'],services:['Services professionnels','Les descriptions, périmètres et conditions des services seront confirmés par le prestataire.'],gallery:['Galerie du cabinet','Les photographies et légendes approuvées seront fournies par le cabinet.']}
 },
 education:{
  en:{home:['Discover the school','Explore learning programmes and admission information as it is confirmed.','Plan your learning journey','Check confirmed programmes, schedules and entry requirements.'],about:['About the school','The school will provide its mission, teaching approach and staff information.'],services:['Student information','Student support, learning resources and school services will be confirmed by the institution.'],gallery:['School gallery','Approved photographs of learning spaces and activities will be added by the school.']},
  sq:{home:['Zbulo shkollën','Eksploro programet mësimore dhe informacionin e pranimit pasi të konfirmohen.','Planifiko rrugëtimin tënd','Kontrollo programet, oraret dhe kriteret e konfirmuara të pranimit.'],about:['Rreth shkollës','Shkolla plotëson misionin, qasjen mësimore dhe informacionin për stafin.'],services:['Informacion për nxënësit','Mbështetja për nxënësit, burimet mësimore dhe shërbimet konfirmohen nga institucioni.'],gallery:['Galeria e shkollës','Fotografitë e miratuara të ambienteve dhe aktiviteteve shtohen nga shkolla.']},
  fr:{home:['Découvrez l’école','Explorez les programmes et informations d’admission après confirmation.','Préparez votre parcours','Consultez les programmes, horaires et conditions d’accès confirmés.'],about:['À propos de l’école','L’école précisera sa mission, son approche pédagogique et les informations sur son équipe.'],services:['Informations pour les élèves','L’accompagnement, les ressources et services seront confirmés par l’établissement.'],gallery:['Galerie de l’école','Les photographies approuvées des espaces et activités seront ajoutées par l’école.']}
 }
};
const definitions={
 home:['index','home','ballina','kreu','kryefaqja','accueil'],
 about:['about','about-us','rreth-nesh','rreth','a-propos','apropos'],
 contact:['contact','contacts','kontakt','kontakti','coordonnees'],
 services:['services','service','sherbime','sherbimet','prestations'],
 gallery:['gallery','galeria','galeri','galerie'],
 announcements:['announcements','announcement','news','promotions','ads','njoftime','reklama','annonces','actualites'],
 exhibitions:['exhibitions','exhibition','ekspozita','ekspozitat','expositions'],
 tickets:['tickets','ticket','bileta','biletat','billets','billet'],
 ticketSales:['ticket-sales','ticket_sales','shitje-biletash','shitja-e-biletave','vente-billets','vente-de-billets'],
 menu:['menu','menuja','menus','carte'],
 reservations:['reservations','reservation','booking','rezervime','rezervimet','reservation-de-table'],
 products:['products','product','catalog','catalogue','katalog','katalogu','produkte','produktet','produits'],
 delivery:['delivery','shipping','returns','dergesa','kthimet','livraison','retours'],
 projects:['projects','project','portfolio','works','projekte','projektet','projets','realisations'],
 courses:['courses','programmes','programs','kurse','kurset','programet','cours','formations'],
 admissions:['admissions','admission','enrollment','pranimet','regjistrimet','inscriptions'],
 appointments:['appointments','appointment','takime','takimet','rendez-vous'],
 rooms:['rooms','room','suites','dhoma','dhomat','chambres','chambre'],
 prices:['prices','pricing','price','cmimet','cmimi','tarifat','tarifs','prix'],
 faq:['faq','questions','pyetjet','questions-frequentes']
};
const alias=new Map(Object.entries(definitions).flatMap(([role,values])=>values.map(value=>[norm(value),role])));
export function pageRole(page){
 if(page.path==='index.html')return 'home';
 const base=page.path.split('/').pop().replace(/\.html$/i,'');
 return alias.get(norm(base))??alias.get(norm(page.title))??null;
}
const requested={
 about:/\b(?:about us|about page|rreth nesh|a propos)\b/u,
 contact:/\b(?:contact\w*|kontakt\w*|coordonnees)\b/u,
 services:/\b(?:services?|sherbim\w*|prestations?)\b/u,
 gallery:/\b(?:gallery|galeri\w*)\b/u,
 announcements:/\b(?:announcement\w*|promotions?|njoftim\w*|reklam\w*|annonce\w*|actualites)\b/u,
 exhibitions:/\b(?:exhibitions?|ekspozit\w*|exposition\w*)\b/u,
 tickets:/\b(?:tickets?|bilet\w*|billets?)\b/u,
 ticketSales:/\b(?:ticket sales|sell tickets|shit\w* (?:(?:e|te|se) )?bilet\w*|vente (?:de )?billets?)\b/u,
 menu:/\b(?:menu\w*|carte)\b/u,
 reservations:/\b(?:reservations?|rezervim\w*|book a table)\b/u,
 products:/\b(?:products?|catalogue|catalog|produkt\w*|katalog\w*|produits?)\b/u,
 delivery:/\b(?:delivery|shipping|returns|derges\w*|kthim\w*|livraison|retours)\b/u,
 projects:/\b(?:projects?|work samples|projekt\w*|projets?|realisations)\b/u,
 courses:/\b(?:courses?|programmes?|kurse\w*|program\w*|cours|formations?)\b/u,
 admissions:/\b(?:admissions?|enrolment|enrollment|pranim\w*|regjistrim\w*|inscriptions?)\b/u,
 appointments:/\b(?:appointments?|takim\w*|rendez vous)\b/u,
 rooms:/\b(?:rooms?|suites?|dhom\w*|chambres?)\b/u,
 prices:/\b(?:price page|pricing page|faqe e cmimeve|faqen e cmimeve|page des tarifs)\b/u,
 faq:/\b(?:faq|frequently asked questions|pyetjet e shpeshta|questions frequentes)\b/u
};
const allowed={
 museum:['about','contact','services','gallery','announcements','exhibitions','tickets','ticketSales','faq'],
 restaurant:['about','contact','services','gallery','menu','reservations','faq'],
 retail:['about','contact','services','gallery','products','delivery','faq'],
 portfolio:['about','contact','services','gallery','projects','faq'],
 professional:['about','contact','services','gallery','appointments','reservations','faq'],
 education:['about','contact','services','gallery','courses','admissions','faq'],
 hospitality:['about','contact','services','gallery','rooms','reservations','faq'],
 appointments:['about','contact','services','gallery','appointments','reservations','prices','faq']
};
const canonical={ticketSales:'ticket-sales.html'};
const pageTitles={
 en:{about:'About',contact:'Contact',services:'Services',gallery:'Gallery',announcements:'Announcements',exhibitions:'Exhibitions',tickets:'Tickets',ticketSales:'Ticket sales',menu:'Menu',reservations:'Reservations',products:'Products',delivery:'Delivery and returns',projects:'Projects',courses:'Courses',admissions:'Admissions',appointments:'Appointments',rooms:'Rooms',prices:'Prices',faq:'FAQ'},
 sq:{about:'Rreth nesh',contact:'Kontakti',services:'Shërbimet',gallery:'Galeria',announcements:'Njoftimet',exhibitions:'Ekspozitat',tickets:'Biletat',ticketSales:'Shitja e biletave',menu:'Menuja',reservations:'Rezervimet',products:'Produktet',delivery:'Dërgesat dhe kthimet',projects:'Projektet',courses:'Kurset',admissions:'Pranimet',appointments:'Takimet',rooms:'Dhomat',prices:'Çmimet',faq:'Pyetjet e shpeshta'},
 fr:{about:'À propos',contact:'Contact',services:'Services',gallery:'Galerie',announcements:'Annonces',exhibitions:'Expositions',tickets:'Billets',ticketSales:'Vente de billets',menu:'Menu',reservations:'Réservations',products:'Produits',delivery:'Livraison et retours',projects:'Projets',courses:'Cours',admissions:'Admissions',appointments:'Rendez-vous',rooms:'Chambres',prices:'Tarifs',faq:'FAQ'}
};
const menuCategories=[
 [/\b(?:pizza\w*|pica\w*)\b/u,{en:'Pizza',sq:'Picat',fr:'Pizzas'}],
 [/\b(?:pasta\w*|pates|pate)\b/u,{en:'Pasta',sq:'Pastat',fr:'Pâtes'}],
 [/\b(?:desserts?|embelsir\w*)\b/u,{en:'Desserts',sq:'Ëmbëlsirat',fr:'Desserts'}]
];
const categoryNotice={en:'Dishes, ingredients, allergens and prices will be confirmed by the restaurant.',sq:'Pjatat, përbërësit, alergjenët dhe çmimet konfirmohen nga restoranti.',fr:'Les plats, ingrédients, allergènes et prix seront confirmés par le restaurant.'};
const italianIntro={
 en:['Discover Italian cuisine','Explore Italian flavours through the menu and plan your next meal at the restaurant.'],
 sq:['Zbulo kuzhinën italiane','Zbulo shijet italiane përmes menusë dhe planifiko vaktin tënd në restorant.'],
 fr:['Découvrez la cuisine italienne','Explorez les saveurs italiennes à travers la carte et préparez votre prochain repas au restaurant.']
};
function copyFor(profile,language,role,prompt){
 const local=(sectors[profile]??additionalSectorCopy[profile])[language];
 const base=common[language][role]??common[language].home;
 const override=local[role]??(profile==='appointments'&&role==='reservations'?local.appointments:undefined);
 const specific=role==='home'?editorialVariant(profile,language,prompt):null;
 if(specific)return specific;
 const first=profile==='restaurant'&&role==='home'&&/\b(?:italian\w*|italien\w*)\b/u.test(prompt)?italianIntro[language]:override;
 if(!first)return base;
 return [first[0],first[1],override?.[2]??base[2],override?.[3]??base[3]];
}
// Identify exact known editorial defaults from this compiler, not arbitrary
// owner text or any operational data. V12 can enrich a route added by grounding.
export function isGeneratedEditorialFallback(section,page,prompt,language){
 const role=pageRole(page);if(!role||role==='home')return false;
 const profile=inferPresentationProfile(prompt);
 const text=section.body??section.text;
 const choices=[common[language]?.[role]];
 if(profile)choices.push(copyFor(profile,language,role,norm(analyzeWebsiteIntent(prompt,language).positivePrompt)));
 return choices.some(c=>c&&text===c[1]&&(norm(section.title)===norm(c[0])||norm(section.title)===norm(page.title)));
}
function replaceBody(section,body){
 if(section.text!==undefined&&section.body!==undefined)return {...section,body,text:body};
 if(section.text!==undefined)return {...section,text:body};
 return {...section,body};
}
function enrichPage(page,profile,language,prompt,name,allowCompletion){
 const role=pageRole(page);
 if(!role||role!=='home'&&!allowed[profile].includes(role))return page;
 const [heading,body,action,actionBody]=copyFor(profile,language,role,prompt);
 let changed=false;
 const sections=page.sections.map((section,i)=>{
  const old=section.body??section.text;
  const type=section.kind??section.type;
  const titleIsGeneric=genericTitles.has(norm(section.title));
  let next=section;
  const notice=profile==='restaurant'&&role==='menu'?categoryNotice[language]:editorialItemNotice(role,language);
  if(notice&&Array.isArray(section.items)&&section.items.some(item=>isBoilerplate(item.body))){
   next={...section,items:section.items.map(item=>isBoilerplate(item.body)?{...item,body:notice}:item)};
   changed=true;
  }
  if(!isBoilerplate(old)&&!titleIsGeneric&&!(i===0&&isPlaceholderSection(section,page.title,name)))return next;
  const secondary=i>0||type==='cta';
  // Keep data-bearing sections, components and non-placeholder custom text.
  next={...next};
  if(titleIsGeneric||norm(section.title)===norm(page.title)||norm(section.title)===norm(name))next.title=secondary?action:heading;
  if(isBoilerplate(old)||old===undefined)next=replaceBody(next,secondary?actionBody:body);
  if(JSON.stringify(next)!==JSON.stringify(section))changed=true;
  return next;
 });
 if(allowCompletion&&profile==='restaurant'&&role==='menu'){
  const existing=sections.flatMap(s=>s.items??[]);
  const seen=existing.map(item=>norm(item.title));
  const missing=menuCategories.filter(([re])=>re.test(prompt)&&!seen.some(title=>re.test(title))).map(([,label])=>({title:label[language],body:categoryNotice[language]}));
  if(missing.length){
   // Reuse a known generic category list; never alter a list with actual dishes or prices.
   const target=page.sections.findIndex(s=>(s.kind??s.type)==='features'&&s.items?.length&&s.items.every(item=>isBoilerplate(item.body))&&s.items.length+missing.length<=30);
   if(target>=0){sections[target]={...sections[target],items:[...sections[target].items,...missing]};changed=true}
   else if(sections.length<40){sections.push({kind:'features',title:{en:'Requested categories',sq:'Kategoritë e kërkuara',fr:'Catégories demandées'}[language],items:missing});changed=true}
  }
 }
 return changed?{...page,sections}:page;
}
export function groundPageContent(spec,{prompt,name,language,intent=analyzeWebsiteIntent(prompt,language)}){
 const profile=inferPresentationProfile(prompt);
 if(!profile)return spec;
 const normalized=norm(intent.positivePrompt);
 // A negation anywhere in the request makes inferred page/category addition unsafe;
 // preserve the reviewed routes and facts rather than guessing scope of the exclusion.
 const allowCompletion=!intent.unknownNegation&&!/\b(?:not|jo|sauf)\b/u.test(normalized);
 let pages=spec.pages.map(page=>enrichPage(page,profile,language,normalized,name,allowCompletion));
 if(allowCompletion){
  const have=new Set(pages.map(pageRole));
  if(profile==='appointments'&&(have.has('reservations')||have.has('appointments'))){have.add('reservations');have.add('appointments');}
  const paths=new Set(pages.map(p=>p.path.toLowerCase()));
  for(const role of allowed[profile]){
   if(have.has(role)||!requested[role]?.test(normalized)||pages.length>=100||intent.excluded.includes(({reservations:'booking',appointments:'booking',products:'catalog'})[role]??role))continue;
   if(profile==='appointments'&&role==='reservations'&&(have.has('appointments')||requested.appointments.test(normalized)))continue;
   const path=canonical[role]??role+'.html';
   if(paths.has(path.toLowerCase()))continue;
   const [heading,body]=copyFor(profile,language,role,normalized);
   const page={path,title:pageTitles[language][role],sections:[{kind:'hero',title:heading,body}]};
   pages.push(enrichPage(page,profile,language,normalized,name,allowCompletion));paths.add(path.toLowerCase());have.add(role);
  }
 }
 const details=extractDeclaredBusinessDetails(prompt);
 if(details.size){const index=pages.findIndex(p=>pageRole(p)==='contact');if(index>=0)pages[index]=attachDeclaredBusinessDetails(pages[index],language,details);}
 return pages.length!==spec.pages.length||pages.some((p,i)=>p!==spec.pages[i])?{...spec,pages}:spec;
}
