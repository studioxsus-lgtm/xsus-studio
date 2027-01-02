// Evidence-bounded sector editorial composition. Independent of visual profiles,
// route/capability policy and the reviewed core contracts. This layer writes
// visitor-facing draft copy only, never factual inventory, guarantees or prices.
import {inferPresentationProfile} from './adaptive-design.mjs';
import {isBoilerplate,pageRole} from './content-grounding.mjs';
const fold=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[’']/gu,' ');
const profiles=[
 {id:'travel',pattern:/\b(?:travel agenc(?:y|ies)|tour agenc(?:y|ies)|travel company|tour operators?|tourism agenc(?:y|ies)|agjenci\w* (?:per |e )?(?:udhetim\w*|turistik\w*|turizm\w*)|agence\w* (?:de |du )?(?:voyages?|tourisme)|tour operateur)\b/u,
 copy:{
 en:['Your next journey starts here','Explore ideas for a trip that suits your pace, interests and budget. Compare destination information and ask the agency to confirm the details before booking.','Explore travel possibilities','Consider the travel dates, destination, transport and accommodation. Ask for the confirmed inclusions and total price.','Let’s plan your journey','Tell the agency where you want to go, when and how many people are travelling. Confirm the itinerary and availability before committing.'],
 sq:['Udhëtimi yt i radhës fillon këtu','Zbulo ide udhëtimi sipas ritmit, interesave dhe buxhetit tënd. Krahaso destinacionet dhe konfirmo detajet me agjencinë para rezervimit.','Zbulo mundësitë e udhëtimit','Mendo për datat, destinacionin, transportin dhe akomodimin. Kërko konfirmimin e shërbimeve të përfshira dhe çmimit total.','Planifiko udhëtimin tënd','Trego destinacionin, datat dhe numrin e udhëtarëve. Konfirmo itinerarin dhe disponueshmërinë me agjencinë përpara rezervimit.'],
 fr:['Votre prochain voyage commence ici','Explorez des idées de voyage adaptées à votre rythme, vos envies et votre budget. Comparez les destinations et confirmez les détails avec l’agence avant de réserver.','Explorez les possibilités de voyage','Pensez aux dates, à la destination, au transport et à l’hébergement. Demandez les prestations incluses et le prix total confirmés.','Préparons votre voyage','Indiquez la destination, les dates et le nombre de voyageurs. Confirmez l’itinéraire et les disponibilités avec l’agence avant de vous engager.']}},
 {id:'bike-shop',pattern:/\b(?:bicycle (?:shop|store|sales|retail|dealer)|bike (?:shop|store|sales|retail|dealer)|cycling (?:shop|store)|dyqan\w* (?:per |i |me )?biciklet\w*|shitj\w* (?:e |te |me )?biciklet\w*|magasin (?:de |pour )?velos?|boutique (?:de |pour )?velos?|vente (?:de |des )?velos?)\b/u,
 copy:{
 en:['Find a bicycle for your next ride','From everyday city rides to longer journeys, explore bicycle information and compare the models and accessories confirmed in the catalogue.','Explore bicycles and accessories','Compare the intended use, fit, specifications, recorded availability and prices. Ask the shop to confirm current details before choosing.','Talk about your next ride','Share your riding needs and preferences; ask the shop about the appropriate bicycle and confirmed availability.'],
 sq:['Gjej biçikletën për udhëtimin tënd','Nga lëvizjet në qytet te udhëtimet më të gjata, njihu me biçikletat dhe krahaso modelet e aksesorët e konfirmuar në katalog.','Zbulo biçikletat dhe aksesorët','Krahaso përdorimin, përmasat, specifikimet, disponueshmërinë dhe çmimet e regjistruara. Konfirmo detajet me dyqanin para se të zgjedhësh.','Diskuto udhëtimin e radhës','Trego nevojat dhe preferencat e tua; pyet dyqanin për biçikletën e përshtatshme dhe disponueshmërinë e konfirmuar.'],
 fr:['Trouvez le vélo de votre prochaine sortie','Des trajets quotidiens aux plus longues sorties, découvrez les vélos et comparez les modèles et accessoires confirmés dans le catalogue.','Découvrez les vélos et accessoires','Comparez l’usage, la taille, les caractéristiques, les disponibilités et prix enregistrés. Confirmez les détails avec la boutique avant de choisir.','Parlons de votre prochaine sortie','Précisez vos besoins et préférences ; renseignez-vous auprès de la boutique sur le vélo adapté et les disponibilités confirmées.']}},
 {id:'bike',pattern:/\b(?:bicycle repair|bike repair|cycle repair|bicycle workshop|bike workshop|riparim\w* (?:te |i |e |per )?biciklet\w*|servis\w* (?:per )?biciklet\w*|atelier (?:de |pour la )?reparation (?:de |des )?velos?|reparation (?:de |des )?velos?)\b/u,
 copy:{
 en:['Ready for your next ride','A bicycle is more than a way to get around. Explore maintenance and repair information to prepare for your next ride.','Bicycle care and repairs','Describe the issue, the bicycle type and any unusual noise or change in handling when requesting repair information.','Discuss your bicycle','Tell the workshop what needs attention and ask for an assessment before agreeing to any work.'],
 sq:['Gati për udhëtimin e radhës','Biçikleta është më shumë se një mjet lëvizjeje. Njihu me mirëmbajtjen dhe informacionin për riparimet para udhëtimit të radhës.','Mirëmbajtja dhe riparimi i biçikletave','Përshkruaj problemin, llojin e biçikletës dhe çdo zhurmë ose ndryshim në drejtim kur kërkon informacion për riparimin.','Diskuto për biçikletën tënde','Tregoji servisit çfarë ka nevojë për kontroll dhe kërko vlerësim përpara se të miratosh punën.'],
 fr:['Prêt pour votre prochaine sortie à vélo','Le vélo est bien plus qu’un moyen de déplacement. Découvrez les informations d’entretien et de réparation pour préparer votre prochaine sortie.','Entretien et réparation de vélos','Décrivez le problème, le type de vélo et tout bruit ou changement de comportement lorsque vous demandez des renseignements.','Parlons de votre vélo','Indiquez à l’atelier ce qui nécessite une vérification et demandez une évaluation avant d’autoriser les travaux.']}},
 {id:'auto',pattern:/\b(?:car repair|auto repair|automotive repair|vehicle repair|auto mechanic|car mechanic|servis\w* (?:per |i )?(?:makin\w*|automjet\w*)|riparim\w* (?:te |i |e )?(?:makin\w*|automjet\w*)|garage (?:automobile|mecanique)|reparation (?:de |d |des )?(?:voitures?|automobiles?))\b/u,
 copy:{
 en:['Know what your car needs','Vehicle maintenance starts with understanding the problem. Explore repair information before arranging a vehicle assessment.','Vehicle maintenance and repairs','Describe the vehicle, warning lights and symptoms so the workshop can discuss the appropriate inspection.','Discuss your vehicle','Share the make, model and symptoms; confirm the scope and estimate before work begins.'],
 sq:['Kupto çfarë i nevojitet makinës','Mirëmbajtja e automjetit fillon me kuptimin e problemit. Njihu me informacionin e riparimeve përpara se të organizosh kontrollin.','Mirëmbajtja dhe riparimi i automjeteve','Përshkruaj automjetin, sinjalet paralajmëruese dhe simptomat, që servisi të diskutojë kontrollin e përshtatshëm.','Diskuto për automjetin','Jep markën, modelin dhe simptomat; konfirmo punën dhe preventivin para fillimit.'],
 fr:['Comprenez les besoins de votre voiture','L’entretien automobile commence par la compréhension du problème. Consultez les informations de réparation avant d’organiser un diagnostic.','Entretien et réparation automobile','Décrivez le véhicule, les voyants et les symptômes pour discuter du contrôle approprié.','Parlons de votre véhicule','Indiquez la marque, le modèle et les symptômes ; confirmez les travaux et le devis avant leur réalisation.']}},
 {id:'bakery',pattern:/\b(?:bakery|bakeries|bread bakery|furre\w* (?:buke|e bukes)|buke pjek\w*|boulangerie\w*)\b/u,
 copy:{
 en:['A moment for bread and baking','From breakfast to the table, discover the bakery and explore its bread and baking information.','Bread and bakery selection','Check the confirmed selection, ingredients and allergens before choosing; the bakery supplies products and prices.','Ask the bakery','Ask about the selection, ingredients or collection arrangements; confirm availability directly.'],
 sq:['Një moment për bukën dhe pjekjen','Nga mëngjesi te tryeza, zbulo furrën dhe informacionin për bukën e produktet e pjekura.','Buka dhe përzgjedhja e furrës','Kontrollo përzgjedhjen, përbërësit dhe alergjenët e konfirmuar; produktet dhe çmimet plotësohen nga furra.','Pyet furrën','Pyet për përzgjedhjen, përbërësit ose mënyrën e tërheqjes; konfirmo disponueshmërinë drejtpërdrejt.'],
 fr:['Un moment autour du pain','Du petit déjeuner à la table, découvrez la boulangerie et les informations sur ses pains et produits de boulangerie.','Pains et choix de la boulangerie','Vérifiez la sélection, les ingrédients et allergènes confirmés avant de choisir ; la boulangerie renseigne les produits et les tarifs.','Contactez la boulangerie','Renseignez-vous sur la sélection, les ingrédients ou le retrait ; confirmez directement les disponibilités.']}},
 {id:'florist',pattern:/\b(?:florist\w*|flower (?:shop|store|studio)|floral (?:design(?: and event decoration)? studio|studio|design business)|studio\w* (?:e |per )?(?:dizajnit floral|dekorimit me lule)|atelier (?:de design floral|floral)|dyqan\w* (?:per |i )?lule\w*|luleshit\w*|fleuriste\w*|boutique de fleurs)\b/u,
 copy:{
 en:['Say it with flowers','Explore floral ideas for the occasion, the atmosphere and the message you want to share.','Flowers for your occasion','Consider the occasion, colour preferences and budget; varieties, arrangements and availability must be confirmed by the florist.','Discuss your floral idea','Share the occasion, date and preferred colours; confirm the arrangement and collection details with the florist.'],
 sq:['Thuaje me lule','Zbulo ide me lule sipas rastit, atmosferës dhe mesazhit që dëshiron të përcjellësh.','Lule për rastin tënd','Mendo për rastin, ngjyrat dhe buxhetin; llojet, kompozimet dhe disponueshmëria konfirmohen nga luleshitësi.','Diskuto idenë tënde me lule','Trego rastin, datën dhe ngjyrat që preferon; konfirmo kompozimin dhe mënyrën e tërheqjes me luleshitësin.'],
 fr:['Dites-le avec des fleurs','Explorez les idées florales selon l’occasion, l’ambiance et le message que vous souhaitez transmettre.','Des fleurs pour votre occasion','Pensez à l’occasion, aux couleurs et au budget ; les variétés, compositions et disponibilités doivent être confirmées par le fleuriste.','Parlons de votre idée florale','Indiquez l’occasion, la date et les couleurs souhaitées ; confirmez la composition et le retrait auprès du fleuriste.']}},
 {id:'cleaning',pattern:/\b(?:cleaning (?:company|business|service\w*)|house cleaning|commercial cleaning|kompani\w* (?:e |per )?pastrim\w*|sherbim\w* (?:i |e |per )?pastrim\w*|entreprise (?:de |du )?nettoyage|services? de nettoyage)\b/u,
 copy:{
 en:['A space worth caring for','Explore cleaning information with the needs of your space in mind, from the surfaces involved to the work required.','Plan the cleaning work','Describe the type of space, its size and the areas needing attention; confirm the scope and estimate with the provider.','Tell us about your space','Share the area, access arrangements and preferred timing so the provider can discuss the work.'],
 sq:['Një ambient që meriton kujdes','Njihu me informacionin e pastrimit sipas nevojave të ambientit, nga sipërfaqet te puna që kërkohet.','Planifiko punën e pastrimit','Përshkruaj llojin dhe madhësinë e ambientit dhe zonat që kërkojnë kujdes; konfirmo punën dhe preventivin me ofruesin.','Na trego për ambientin','Jep sipërfaqen, kushtet e aksesit dhe kohën e preferuar që ofruesi të diskutojë punën.'],
 fr:['Un espace qui mérite de l’attention','Découvrez les informations de nettoyage selon les besoins de votre espace, des surfaces aux travaux nécessaires.','Préparez les travaux de nettoyage','Décrivez le type de lieu, sa taille et les zones à traiter ; confirmez le périmètre et le devis auprès du prestataire.','Parlons de votre espace','Précisez la surface, les conditions d’accès et le moment souhaité pour discuter du nettoyage avec le prestataire.']}},
 {id:'architecture',pattern:/\b(?:architecture (?:studio|firm|practice)|architectural (?:studio|firm|practice)|architect\w* studio|studio\w* (?:e |per )?arkitektur\w*|zyr\w* arkitektur\w*|agence d architecture|cabinet d architecture|atelier d architecture|studio d architecture)\b/u,
 copy:{
 en:['Spaces begin with an idea','Architecture connects the way we live with the spaces around us. Explore the studio’s approach through information about its projects and design process.','From idea to design','Think about the site, the intended use and the needs of the people who will occupy the space; scope and responsibilities are confirmed for each project.','Discuss your project','Share the site, objectives, intended use and constraints when contacting the studio.'],
 sq:['Hapësirat fillojnë me një ide','Arkitektura lidh mënyrën si jetojmë me hapësirat rreth nesh. Njihu me qasjen e studios përmes informacionit mbi projektet dhe procesin e projektimit.','Nga ideja te projektimi','Mendo për vendin, përdorimin dhe nevojat e njerëzve që do të përdorin hapësirën; fushëveprimi dhe përgjegjësitë konfirmohen për çdo projekt.','Diskuto projektin tënd','Trego vendin, qëllimet, përdorimin dhe kufizimet kur kontakton studion.'],
 fr:['Les espaces commencent par une idée','L’architecture relie nos modes de vie aux espaces qui nous entourent. Découvrez l’approche du studio à travers les informations sur ses projets et son processus de conception.','De l’idée à la conception','Réfléchissez au site, à son usage et aux besoins de ses occupants ; le périmètre et les responsabilités sont confirmés pour chaque projet.','Parlons de votre projet','Présentez le site, les objectifs, l’usage prévu et les contraintes lorsque vous contactez le studio.']}},
 {id:'fitness',pattern:/\b(?:fitness studio|fitness club|fitness center|fitness centre|gym|salle de sport|club de fitness|palest\w*|qend\w* fitnes\w*)\b/u,
 copy:{
 en:['Find your training rhythm','Build a routine around movement, your goals and the training information available from the studio.','Explore training options','Consider your experience, preferred activities and schedule; confirm classes, access and suitability with the studio.','Discuss your training goals','Ask about the training options, schedules and any requirements before choosing.'],
 sq:['Gjej ritmin tënd të stërvitjes','Ndërto një rutinë sipas lëvizjes, qëllimeve të tua dhe informacionit të studios.','Zbulo mundësitë e stërvitjes','Mendo për përvojën, aktivitetet dhe orarin tënd; konfirmo mundësitë me studion.','Diskuto qëllimet e stërvitjes','Pyet për mundësitë, oraret dhe kërkesat përpara se të zgjedhësh.'],
 fr:['Trouvez votre rythme d’entraînement','Construisez une routine autour du mouvement, de vos objectifs et des informations disponibles auprès du studio.','Explorez les options d’entraînement','Tenez compte de votre expérience et de vos disponibilités ; confirmez les modalités auprès du studio.','Parlons de vos objectifs','Renseignez-vous sur les options, horaires et conditions avant de choisir.']}},
 {id:'photography',pattern:/\b(?:photography studio|studio photographique|studio fotograf\w*)\b/u,
 copy:{
 en:['Memories in focus','Discover the photography studio’s approach to capturing people, moments and stories through images.','Explore the photographic approach','Discuss the occasion, lighting, location and preferred visual style; actual portfolio images are supplied by the photographer.','Tell your story','Share the occasion, date and preferences with the photographer before agreeing on a session.'],
 sq:['Kujtime që marrin formë','Njihu me qasjen e studios fotografike për të ruajtur njerëzit, çastet dhe historitë përmes imazheve.','Zbulo qasjen fotografike','Diskuto rastin, dritën, vendin dhe stilin vizual; fotografitë reale plotësohen nga fotografi.','Trego historinë tënde','Jep rastin, datën dhe preferencat para se të konfirmosh një seancë fotografike.'],
 fr:['Des souvenirs en images','Découvrez l’approche du studio pour saisir les personnes, les instants et les histoires en images.','Explorez l’approche photographique','Discutez de l’occasion, du lieu, de la lumière et du style ; les images du portfolio sont fournies par le photographe.','Racontez votre histoire','Précisez l’occasion, la date et vos préférences avant de confirmer une séance.']}}
];
const compatible={'bike-shop':'retail',florist:'retail',bakery:'retail',architecture:'portfolio',photography:'portfolio'};
const conflicting=/\b(?:restaurant\w*|restorant\w*|museum\w*|muze\w*|musee\w*|hotel\w*|school\w*|shkoll\w*|ecole\w*|clinic\w*|klinik\w*|clinique\w*|hair salon|parukeri\w*)\b/u;
const secondary={
 travel:{en:['About the travel agency','Planning a trip starts with understanding your preferences. Contact the agency to discuss a confirmed itinerary.','Understand travel costs','Compare the total cost, inclusions and conditions. Prices and availability must be confirmed by the agency.'],sq:['Rreth agjencisë së udhëtimeve','Planifikimi i udhëtimit fillon me preferencat e tua. Kontakto agjencinë për të diskutuar itinerarin e konfirmuar.','Kupto koston e udhëtimit','Krahaso koston totale, shërbimet dhe kushtet. Çmimet dhe disponueshmëria konfirmohen nga agjencia.'],fr:['À propos de l’agence de voyages','Un voyage se prépare en tenant compte de vos préférences. Contactez l’agence pour discuter d’un itinéraire confirmé.','Comprendre le coût du voyage','Comparez le coût total, les prestations et conditions. Les tarifs et disponibilités sont confirmés par l’agence.']},
 'bike-shop':{en:['About the bicycle shop','Choosing a bicycle starts with understanding where and how you ride. Find confirmed product information in the catalogue.','Compare bicycle prices','Check the recorded price and availability for each model and accessory.'],sq:['Rreth dyqanit të biçikletave','Zgjedhja e biçikletës fillon duke kuptuar ku dhe si udhëton. Në katalog gjendet informacioni i konfirmuar për produktet.','Krahaso çmimet e biçikletave','Kontrollo çmimin dhe disponueshmërinë e regjistruar për çdo model dhe aksesor.'],fr:['À propos du magasin de vélos','Choisir un vélo commence par comprendre où et comment vous roulez. Retrouvez les informations confirmées dans le catalogue.','Comparez les prix des vélos','Vérifiez le prix et la disponibilité enregistrés pour chaque modèle et accessoire.']},

 bike:{en:['About the bicycle workshop','Every ride has different maintenance needs. The workshop’s confirmed approach and background belong here.','Understanding repair costs','The estimate depends on the bicycle, the required work and any parts; ask the workshop to confirm the cost.'],sq:['Rreth servisit të biçikletave','Çdo udhëtim ka nevoja të ndryshme mirëmbajtjeje. Këtu paraqitet qasja dhe historia e konfirmuar e servisit.','Kostoja e riparimit','Preventivi varet nga biçikleta, puna dhe pjesët e nevojshme; kërko konfirmimin e kostos nga servisi.'],fr:['À propos de l’atelier vélo','Chaque trajet implique des besoins d’entretien différents. Découvrez ici l’approche et le parcours confirmés de l’atelier.','Comprendre le coût de la réparation','Le devis dépend du vélo, des travaux et des pièces nécessaires ; demandez à l’atelier de confirmer le coût.']},
 auto:{en:['About the automotive workshop','A vehicle’s maintenance history helps put new symptoms in context. Explore the workshop’s confirmed approach.','Understanding the estimate','Labor and parts depend on the inspected vehicle and agreed work. Request a confirmed estimate before authorizing repairs.'],sq:['Rreth servisit të automjeteve','Historia e mirëmbajtjes ndihmon në kuptimin e simptomave të reja. Njihu me qasjen e konfirmuar të servisit.','Kupto preventivin','Puna dhe pjesët varen nga automjeti i kontrolluar dhe puna e miratuar. Kërko preventiv të konfirmuar.'],fr:['À propos du garage automobile','L’historique d’entretien aide à comprendre les nouveaux symptômes. Découvrez l’approche confirmée du garage.','Comprendre le devis','La main-d’œuvre et les pièces dépendent du véhicule inspecté et des travaux convenus. Demandez un devis confirmé.']},
 bakery:{en:['About the bakery','Bread brings people together around the table. The owner can share the bakery’s own story and baking approach here.','Bakery prices','Check the product size, ingredients and confirmed price with the bakery before ordering.'],sq:['Rreth furrës','Buka bashkon njerëzit rreth tryezës. Pronari mund të paraqesë këtu historinë dhe mënyrën e pjekjes së furrës.','Çmimet e furrës','Kontrollo madhësinë, përbërësit dhe çmimin e konfirmuar me furrën para porosisë.'],fr:['À propos de la boulangerie','Le pain rassemble autour de la table. Le propriétaire peut présenter ici son histoire et son approche de la boulangerie.','Tarifs de la boulangerie','Vérifiez le format, les ingrédients et le prix confirmé auprès de la boulangerie avant de commander.']},
 florist:{en:['About the florist','Flowers give shape to personal occasions. The florist can share the confirmed approach and floral inspiration here.','Planning a floral budget','The cost depends on the arrangement, selected varieties and confirmed collection or delivery arrangements.'],sq:['Rreth luleshitësit','Lulet u japin formë rasteve personale. Këtu luleshitësi mund të paraqesë qasjen dhe frymëzimin e konfirmuar.','Planifiko buxhetin për lule','Kostoja varet nga kompozimi, llojet e përzgjedhura dhe mënyra e konfirmuar e tërheqjes ose dërgesës.'],fr:['À propos du fleuriste','Les fleurs donnent forme aux occasions personnelles. Le fleuriste peut présenter ici son approche et ses inspirations confirmées.','Préparez votre budget floral','Le coût dépend de la composition, des variétés choisies et des modalités de retrait ou de livraison confirmées.']},
 cleaning:{en:['About the cleaning business','Different spaces call for different cleaning arrangements. The provider can explain its confirmed approach and scope here.','Preparing a cleaning estimate','The estimate depends on the surface, condition and requested work; agree the cost and scope with the provider.'],sq:['Rreth kompanisë së pastrimit','Ambiente të ndryshme kërkojnë organizime të ndryshme pastrimi. Ofruesi mund të shpjegojë këtu qasjen dhe fushëveprimin e konfirmuar.','Përgatitja e preventivit','Preventivi varet nga sipërfaqja, gjendja dhe puna e kërkuar; konfirmo koston dhe fushëveprimin me ofruesin.'],fr:['À propos de l’entreprise de nettoyage','Les espaces différents nécessitent des modalités de nettoyage différentes. Le prestataire peut préciser ici son approche et son périmètre confirmés.','Préparer un devis de nettoyage','Le devis dépend de la surface, de son état et des travaux demandés ; convenez du coût et du périmètre avec le prestataire.']},
 architecture:{en:['About the architecture studio','Design starts with understanding a place and its people. Discover the studio’s confirmed background and design approach.','Discussing project fees','Fees depend on the agreed scope, deliverables and project constraints. Confirm a written proposal with the studio.'],sq:['Rreth studios së arkitekturës','Projektimi fillon me kuptimin e vendit dhe njerëzve. Njihu me historinë dhe qasjen e konfirmuar të studios.','Diskutimi i tarifave të projektit','Tarifat varen nga fushëveprimi, rezultatet e kërkuara dhe kufizimet e projektit. Konfirmo propozimin me shkrim me studion.'],fr:['À propos du studio d’architecture','La conception commence par la compréhension d’un lieu et de ses occupants. Découvrez le parcours et l’approche confirmés du studio.','Discuter des honoraires','Les honoraires dépendent du périmètre, des livrables et des contraintes convenus. Confirmez une proposition écrite avec le studio.']}
};
function creativeOpeningScope(prompt){
 if(typeof prompt!=='string')return null;
 // Only the opening instruction may establish the business. Quoted marketing
 // copy, later page titles and examples cannot establish a second identity.
 const preamble=fold(prompt).replace(/"[^"\n]*"|“[^”\n]*”|«[^»\n]*»/gu,' ').split(/^\s*(?:website (?:structure|pages|sections)|pages|sections|faqet(?: e website-it)?|struktura|seksionet|pages du site|structure du site|sections du site)\s*:/im)[0];
 const clauses=preamble.split(/[.!?;\n]/u).filter(s=>s.trim()),first=clauses[0];
 if(!first||! /\b(?:create|build|design|make|generate|website|web|site|krijo|bej|nderto|gjenero|faqe|creez|creer|construisez|concevez|generez|generer)\b/u.test(first))return null;
 // An explicit industry line may supplement an opening identity, never
 // override a conflicting business. Only a named-project opening may
 // accept an immediately following direct business noun phrase.
 const industryLines=[...preamble.matchAll(/^\s*(?:industry|business type|sector|sektori|lloji i biznesit|aktiviteti|secteur|type d.activite)\s*:\s*([^\r\n]+)$/gim)].map(m=>m[1].trim());
 if(new Set(industryLines).size>1)return null;
 const second=clauses[1]?.trim()??'';
 const nextBusiness=!industryLines.length&&/\b(?:named|called|with (?:the )?name|me emrin|nomme|appele)\b/u.test(first)&&!profiles.some(x=>x.pattern.test(first))&&profiles.some(x=>{const m=x.pattern.exec(second);return m&&/^(?:a |an |the |nje |un |une |le |la )?$/u.test(second.slice(0,m.index))})?second:'';
 const scope=[first,industryLines[0]??nextBusiness].join(' ').replace(/\b(?:no online payments|without online payments|pa pagesa online|sans paiements? en ligne)\b/gu,'');
 return scope;
}
export function creativeBusinessCandidates(prompt){const scope=creativeOpeningScope(prompt);return scope?profiles.filter(x=>x.pattern.test(scope)).map(x=>x.id):[]}
export function recognizeCreativeBusiness(prompt){
 const scope=creativeOpeningScope(prompt);if(!scope)return null;
 if(/\b(?:not|instead|without|no|maybe|optional|mos|jo|pa|ose|ndoshta|sans|pas|ou|peut etre)\b/u.test(scope))return null;
 let matched=profiles.filter(x=>x.pattern.test(scope));
 // Bicycle sales and repair can be combined in one shop; do not merge unrelated sectors.
 if(matched.length===2&&matched.some(x=>x.id==='bike-shop')&&matched.some(x=>x.id==='bike'))matched=matched.filter(x=>x.id==='bike-shop');
 if(matched.length!==1||conflicting.test(scope))return null;
 const old=inferPresentationProfile(scope);
 if(old&&old!==compatible[matched[0].id])return null;
 // Do not guess in mixed requests containing an existing sector.
 return matched[0];
}
// Optional topical composition from instructions, not from guessed menu items or
// quoted text. Labels describe information requested, not actual services offered.
const topics={
 'bike-shop':[
  [/\b(?:city bikes?|urban bikes?|city bicycles?|urban bicycles?|biciklet\w* urbane|velos? de ville)\b/u,['city bicycles','biçikletat urbane','vélos de ville']],
  [/\b(?:mountain bikes?|biciklet\w* malore|vtt)\b/u,['mountain bicycles','biçikletat malore','VTT']],
  [/\b(?:accessories|aksesor\w*|accessoires)\b/u,['accessories','aksesorët','accessoires']]],

 bike:[
  [/\b(?:brakes?|frena\w*|freins?)\b/u,['brakes','frenat','freins']],
  [/\b(?:chains?|zinxhir\w*|chaines?)\b/u,['the chain','zinxhiri','chaîne']],
  [/\b(?:tyres?|tires?|gom\w*|pneus?)\b/u,['tyres','gomat','pneus']],
  [/\b(?:gears?|transmission|marshe\w*|vitesses?)\b/u,['gearing','marshet','transmission']]],
 auto:[
  [/\b(?:brakes?|frena\w*|freins?)\b/u,['brakes','frenat','freins']],
  [/\b(?:oil change|nderrim\w* vaj\w*|vidanges?)\b/u,['oil changes','ndërrimi i vajit','vidanges']],
  [/\b(?:tyres?|tires?|gom\w*|pneus?)\b/u,['tyres','gomat','pneus']]],
 bakery:[
  [/\b(?:sourdough|brume natyral|levain)\b/u,['sourdough bread','buka me brumë natyral','pain au levain']],
  [/\b(?:croissants?|kroasan\w*)\b/u,['croissants','kroasanët','croissants']],
  [/\b(?:pastr(?:y|ies)|embelsir\w*|patisserie\w*)\b/u,['pastries','ëmbëlsirat','pâtisseries']]],
 florist:[
  [/\b(?:floral arrangements?|flower arrangements?|kompozim\w* me lule|compositions? florales?)\b/u,['floral arrangements','kompozimet me lule','compositions florales']],
  [/\b(?:event packages?|paket\w* eventesh|forfaits evenementiels?)\b/u,['event packages','paketat për evente','forfaits événementiels']],
  [/\b(?:weddings?|dasm\w*|mariages?)\b/u,['weddings','dasmat','mariages']],
  [/\b(?:bouquets?|buqet\w*)\b/u,['bouquets','buqetat','bouquets']],
  [/\b(?:birthdays?|ditelindj\w*|anniversaires?)\b/u,['birthdays','ditëlindjet','anniversaires']]],
 cleaning:[
  [/\b(?:offices?|zyr\w*|bureaux)\b/u,['offices','zyrat','bureaux']],
  [/\b(?:homes?|apartments?|banes\w*|apartament\w*|logements?|appartements?)\b/u,['homes','banesat','logements']],
  [/\b(?:windows?|dritar\w*|vitres?)\b/u,['windows','dritaret','vitres']]],
 fitness:[
  [/\b(?:strength training|stervitj\w* force|musculation)\b/u,['strength training','stërvitje force','musculation']],
  [/\b(?:group classes|klasa ne grup|cours collectifs)\b/u,['group classes','klasat në grup','cours collectifs']]],
 photography:[
  [/\b(?:weddings?|dasm\w*|mariages?)\b/u,['wedding photography','fotografia e dasmave','photographie de mariage']],
  [/\b(?:portraits?|portret\w*)\b/u,['portraits','portretet','portraits']]],
 architecture:[
  [/\b(?:studies|etudes|studim\w*)\b/u,['design studies','studimet e projektimit','études']],
  [/\b(?:design process|conception|projektim\w*)\b/u,['design process','procesi i projektimit','conception']],
  [/\b(?:residential|banim\w*|residentiel\w*)\b/u,['residential spaces','hapësirat e banimit','espaces résidentiels']],
  [/\b(?:renovation\w*|rinovim\w*)\b/u,['renovation','rinovimi','rénovation']],
  [/\b(?:interior design|dizajn interier|amenagement interieur)\b/u,['interior design','dizajni i brendshëm','aménagement intérieur']]]
};
function requestedTopics(profile,language,prompt){
 const clauses=fold(prompt).split('\n').filter(line=>! /^\s*[-*]?\s*(?:text|body|heading|headline|title|description|subtitle|item|entry|question|texti|teksti|titulli|pershkrimi|texte|titre|description|sous-titre|element|entree|question)\s*:/u.test(line)).join('\n').replace(/"[^"\n]*"|“[^”\n]*”|«[^»\n]*»/gu,' ').split(/[.!?;\n]/u);
 const evidence=clauses.filter(c=>! /^\s*[-*]?\s*(?:text|body|heading|headline|title|description|subtitle|item|entry|question|teksti|titulli|pershkrimi|texte|titre|sous-titre|element|entree)\s*:/u.test(c)&&/\b(?:present|describe|focus on|cover|include (?:a |the )?(?:catalogue|catalog) of|prezanto|pershkruaj|fokusohu|paraqit|presentez|presenter|decrivez|decrire|mettez l accent sur)\b/u.test(c)&&! /\b(?:not|no|without|exclude|omit|never|don t|mos|jo|pa|perjashto|sans|pas|sauf|exclure)\b/u.test(c)).join(' ');
 const labels=(topics[profile.id]??[]).filter(([re])=>re.test(evidence)).map(([,v])=>v[{en:0,sq:1,fr:2}[language]]);
 if(!labels.length)return '';
 const conjunction={en:' and ',sq:' dhe ',fr:' et '}[language];
 const list=labels.length<2?labels[0]:labels.slice(0,-1).join(', ')+conjunction+labels.at(-1);
 return {en:' Explore information about '+list+'.',sq:' Më shumë informacion: '+list+'.',fr:' Consultez les informations concernant : '+list+'.'}[language];
}
export function travelPageRole(path){
 const base=fold(String(path).split('/').at(-1).replace(/\.html$/i,'')).replace(/[^a-z0-9]+/g,' ').trim();
 if(/^(?:destinacionet?|destinations?|travel destinations|destinations de voyage|vende per tu vizituar)$/.test(base))return 'destinations';
 if(/^(?:ofertat?|offers?|travel offers|packages?|travel packages|paketat?(?: turistike)?|offres?|forfaits?(?: touristiques)?)$/.test(base))return 'offers';
 return null;
}
const travelCopy={
 en:{destinations:['Where would you like to go?','Find inspiration for different kinds of travel. Ask the agency which destinations and dates are actually available.'],offers:['Compare travel packages','Review what is included, the itinerary, cancellation terms and total cost. No package or price is confirmed until the agency provides it.'],booking:['Request a travel consultation','Request a time to discuss your trip. The agency must confirm the appointment; this is not a confirmed flight or hotel booking.']},
 sq:{destinations:['Ku dëshiron të udhëtosh?','Frymëzohu nga lloje të ndryshme udhëtimesh. Pyet agjencinë për destinacionet dhe datat realisht të disponueshme.'],offers:['Krahaso paketat turistike','Kontrollo çfarë përfshihet, itinerarin, kushtet e anulimit dhe çmimin total. Asnjë paketë ose çmim nuk konfirmohet pa informacion nga agjencia.'],booking:['Kërko një konsultë udhëtimi','Kërko një orar për të diskutuar udhëtimin. Agjencia konfirmon takimin; kjo nuk përbën rezervim të konfirmuar fluturimi ose hoteli.']},
 fr:{destinations:['Où souhaitez-vous voyager ?','Inspirez-vous de différents types de voyages. Demandez à l’agence les destinations et dates réellement disponibles.'],offers:['Comparez les forfaits touristiques','Vérifiez les prestations, l’itinéraire, les conditions d’annulation et le prix total. Aucun forfait ni tarif n’est confirmé sans information de l’agence.'],booking:['Demandez un rendez-vous voyage','Demandez un créneau pour préparer votre voyage. L’agence confirme le rendez-vous ; il ne s’agit pas d’une réservation confirmée de vol ou d’hôtel.']}
};
function roleCopy(profile,language,role,prompt=''){
 if(profile.id==='travel'&&travelCopy[language]?.[role])return travelCopy[language][role];
 const c=profile.copy[language];if(!c)return null;
 if(role==='home')return c.slice(0,2);
 if(role==='about')return secondary[profile.id]?.[language].slice(0,2)??c.slice(0,2);
 if(role==='prices')return secondary[profile.id]?.[language].slice(2,4)??c.slice(2,4);
 if(['services','products','menu','projects'].includes(role))return [c[2],c[3]+requestedTopics(profile,language,prompt)];
 if(role==='contact')return c.slice(4,6);
 return null;
}
const isDefaultHeading=(heading,page,name)=>[page.title,name].some(v=>fold(v)===fold(heading))||isBoilerplate(heading);
const cta=(profile,language)=>profile.copy[language]?.slice(4,6);
export function composeCreativeContent(spec,{prompt,name,language}){
 const profile=recognizeCreativeBusiness(prompt);if(!profile)return spec;
 let changed=false;
 const pages=spec.pages.map(page=>{
  const role=(profile.id==='travel'?travelPageRole(page.path):null)??pageRole(page),copy=roleCopy(profile,language,role,prompt);
  if(!copy)return page;
  const sections=page.sections.map((s,i)=>{
   const value=s.body??s.text, fallbackHeading=isDefaultHeading(s.title,page,name);
   // Exact fallback observed on the real French strategic-plan output.
   const frenchFallback=language==='fr'&&fold(value)==='presentez votre projet et vos objectifs.'&&(fold(s.title)==='parlons de votre projet'||role==='contact'&&fallbackHeading);
   const generic=isBoilerplate(value)||frenchFallback,headingDefault=fallbackHeading||frenchFallback;
   // Do not alter explicit copy, item data or any non-text component.
   if(s.items?.length||s.actions?.length||s.components?.length||s.links?.length||s.button||s.cta||(!generic&&(value!==undefined&&value!==''||!headingDefault)))return s;
   if(!generic&&!headingDefault)return s;
   const chosen=(s.kind??s.type)==='cta'||i>0&&(isBoilerplate(s.title)||frenchFallback)?cta(profile,language):i===0?copy:null;
   if(!chosen)return s;
   const out={...s,...(headingDefault?{title:chosen[0]}:{}),...(s.text!==undefined?{text:chosen[1]}:{}),...(s.body!==undefined||s.text===undefined?{body:chosen[1]}:{})};
   changed=true;return out;
  });
  return sections.some((s,i)=>s!==page.sections[i])?{...page,sections}:page;
 });
 return changed?{...spec,pages}:spec;
}
// The flexible compiler otherwise bypasses the reviewed page copy. Fill only
// empty implicit sections, preserving explicit headings, body, data and actions.
export function composeCreativeFlexible(model,{prompt,language,implicitHeadings=false}){
 const profile=recognizeCreativeBusiness(prompt);if(!profile)return model;
 const aliases={hero:'home',services:'services',pricing:'prices',about:'about',contact:'contact',catalog:'products',projects:'projects',portfolio:'projects',gallery:'projects'};
 let changed=false;
 // Only when the customer explicitly asks for calls to action: link to
 // existing, uniquely identified pages, and never replace explicit actions.
 const ctaRequested=fold(prompt).split(/[.!?;\n]/u).some(clause=>/\b(?:clear calls? to action|calls? to action|butona? veprimi|thirrje per veprim|appels? a l action)\b/u.test(clause)&&!/\b(?:no|not|without|avoid|never|mos|pa|sans|pas de|eviter)\b/u.test(clause));
 const actionLabels={en:{catalog:'Explore the catalogue',booking:'Request a reservation',services:'Explore services',contact:'Contact us'},sq:{catalog:'Shiko katalogun',booking:'Kërko rezervim',services:'Zbulo shërbimet',contact:'Na kontakto'},fr:{catalog:'Découvrir le catalogue',booking:'Demander une réservation',services:'Découvrir les services',contact:'Nous contacter'}};
 const homeActions=[];
 const travelTarget=role=>model.pages.filter(p=>p.path!=='index.html'&&(role==='destinations'||role==='offers'?travelPageRole(p.path)===role:p.sections.some(s=>s.role===role&&s.feature===role)));
 const travelLabels={en:{destinations:'Explore destinations',offers:'Compare packages',booking:'Request a consultation',contact:'Contact the agency'},sq:{destinations:'Zbulo destinacionet',offers:'Shiko paketat',booking:'Kërko konsultë',contact:'Kontakto agjencinë'},fr:{destinations:'Découvrir les destinations',offers:'Comparer les forfaits',booking:'Demander un rendez-vous',contact:'Contacter l’agence'}};
 const travelActions=roles=>roles.flatMap(role=>{const targets=travelTarget(role);return targets.length===1?[{label:travelLabels[language][role],target:targets[0].title}]:[]}).slice(0,2);
 const noActions=/\b(?:no|without|avoid|never|mos|pa|sans|pas de)\s+(?:(?:decorative|action|veprimi|dekorativ\w*)\s+)?(?:buttons?|cta|calls? to action|butona?\w*|thirrje per veprim|boutons?|appels? a l action)\b/u.test(fold(prompt));
 if(!noActions&&(ctaRequested||profile.id==='bike-shop'&&implicitHeadings))for(const role of (profile.id==='bike-shop'?['catalog','services','contact']:['booking','services','contact'])){
  const targets=model.pages.filter(p=>p.path!=='index.html'&&p.sections.some(s=>s.role===role&&(role==='services'||role==='catalog'||s.feature===role)));
  if(targets.length===1&&homeActions.length<2)homeActions.push({label:actionLabels[language][role],target:targets[0].title});
 }
 if(profile.id==='travel'&&implicitHeadings&&!noActions)homeActions.push(...travelActions(['destinations','booking','offers','contact']));
 const pages=model.pages.map(p=>{
  const travelRole=profile.id==='travel'?travelPageRole(p.path):null;
  let sections=p.sections.map((s,i)=>{
   if(s.body.length||s.items.length||s.actions.length)return s;
   const role=(profile.id==='travel'&&i===0?(travelRole??(s.role==='booking'?'booking':null)):null)??aliases[s.role]??(i===0&&p.path==='index.html'?'home':null);
   const copy=roleCopy(profile,language,role,prompt);if(!copy)return s;
   changed=true;
   return {...s,heading:implicitHeadings&&i===0?copy[0]:s.heading,body:[copy[1]],...(p.path==='index.html'&&s.role==='hero'&&homeActions.length?{actions:homeActions}:profile.id==='travel'&&implicitHeadings&&!noActions&&i===0&&travelRole?{actions:travelActions(travelRole==='destinations'?['offers','booking','contact']:['booking','contact'])}:{})};
  });
  // The new shop profile gets one practical, editorial decision guide
  // on an otherwise empty implicit home page. No fake product record,
  // review, client count or price; no change to explicit section layouts.
  const onlyHero=/\b(?:only (?:a |the )?hero|hero only|vetem (?:seksioni i )?kreut|vetem hero|uniquement (?:le )?hero|une seule section|one section only|vetem nje seksion)\b/u.test(fold(prompt));
  if(profile.id==='bike-shop'&&implicitHeadings&&model.mode==='pages'&&p.path==='index.html'&&sections.length===1&&sections[0].role==='hero'&&!onlyHero&&!p.sections[0].body.length&&!p.sections[0].items.length){
   const guide={
    en:['Choose with confidence',[['Where you ride','Think about your usual terrain, distance and how often you cycle.'],['Fit and comfort','Ask about the frame size and riding position that suit you.'],['Practical details','Check the recorded specifications, price and availability in the catalogue.']]],
    sq:['Zgjidh me kujdes',[['Ku udhëton','Mendo për terrenin, distancën dhe sa shpesh përdor biçikletën.'],['Përmasa dhe rehatia','Pyet për përmasat e kornizës dhe pozicionin e përshtatshëm të udhëtimit.'],['Detajet praktike','Kontrollo specifikimet, çmimin dhe disponueshmërinë e regjistruar në katalog.']]],
    fr:['Choisissez en connaissance de cause',[['Vos trajets','Pensez au terrain, à la distance et à la fréquence de vos déplacements.'],['Taille et confort','Renseignez-vous sur la taille du cadre et la position adaptées.'],['Les détails pratiques','Vérifiez les caractéristiques, le prix et la disponibilité enregistrés dans le catalogue.']]]
   }[language];
   if(guide){sections=[...sections,{title:guide[0],heading:guide[0],role:'custom',id:'xs-bike-selection-guide',body:[],items:guide[1].map(([title,body])=>({title,body})),layout:'grid',actions:[],goal:null,received:null,feature:null}];changed=true}
  }
  if(profile.id==='travel'&&implicitHeadings&&model.mode==='pages'&&sections.length===1&&!onlyHero&&!p.sections[0].body.length&&!p.sections[0].items.length&&!p.sections[0].actions.length&&(p.path==='index.html'||travelRole)){
   const ideas={
    en:{home:['Your travel inspiration',[['Seaside escapes','Imagine time by the water and a relaxed pace. Ask about available destinations.'],['City discoveries','Explore culture, neighbourhoods and local experiences. Confirm the itinerary.'],['Nature and mountains','Consider trails, season and travel logistics. Confirm the planned activities.']]],offers:['What to compare',[['Transport and accommodation','Check which journeys and stays are included.'],['Dates and conditions','Confirm the travel dates and change or cancellation rules.'],['Total budget','Ask the agency for a confirmed price including any fees.']]]},
    sq:{home:['Frymëzim për udhëtimin',[['Pushime pranë detit','Mendo për çaste pranë ujit dhe ritëm të qetë. Pyet për destinacionet e disponueshme.'],['Zbulo qytetet','Eksploro kulturën, lagjet dhe përvojat lokale. Konfirmo itinerarin.'],['Natyra dhe malet','Mendo për shtigjet, sezonin dhe organizimin e udhëtimit. Konfirmo aktivitetet e planifikuara.']]],offers:['Çfarë të krahasosh',[['Transporti dhe akomodimi','Kontrollo cilat udhëtime dhe qëndrime përfshihen.'],['Datat dhe kushtet','Konfirmo datat dhe kushtet e ndryshimit ose anulimit.'],['Buxheti total','Kërko çmimin e konfirmuar me çdo tarifë të përfshirë.']]]},
    fr:{home:['Inspiration pour vos voyages',[['Escapades au bord de mer','Imaginez un séjour au bord de l’eau. Renseignez-vous sur les destinations disponibles.'],['Découvertes urbaines','Explorez la culture et les expériences locales. Confirmez l’itinéraire.'],['Nature et montagnes','Pensez aux sentiers, à la saison et à la logistique. Confirmez les activités.']]],offers:['Points à comparer',[['Transport et hébergement','Vérifiez quels trajets et séjours sont inclus.'],['Dates et conditions','Confirmez les dates et les règles de modification ou d’annulation.'],['Budget total','Demandez un prix confirmé incluant les frais.']]]}
   }[language]?.[travelRole==='offers'?'offers':'home'];
   if(ideas){sections=[...sections,{title:ideas[0],heading:ideas[0],role:'custom',id:'xs-travel-guide',body:[],items:ideas[1].map(([title,body])=>({title,body})),layout:'grid',actions:[],goal:null,received:null,feature:null}];changed=true}
  }
  return sections.length!==p.sections.length||sections.some((s,i)=>s!==p.sections[i])?{...p,sections}:p;
 });
 return changed?{...model,pages}:model;
}
