import {recognizeCreativeBusiness,creativeBusinessCandidates} from './creative-content.mjs';
import {explicitMediaSubject,mediaBusinessBrief,compatibleMediaSubject,premiumMediaPresentation,premiumMediaCss} from './premium-media.mjs';
import {originalHeroes} from './original-visual-axes.mjs';
// V7.6: bounded, local illustrative photography, never an actual business claim.
import {createHash} from 'node:crypto';
import {coverImageDimensions} from './embedded-image.mjs';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
import {analyzeVisualBusiness} from './visual-intelligence.mjs';
import fine from './stock-images/fine-dining.mjs';
import family from './stock-images/family-dining.mjs';
import quick from './stock-images/quick-service.mjs';
import bistro from './stock-images/neighborhood-bistro.mjs';
import museum from './stock-images/museum.mjs';
import hotel from './stock-images/hotel.mjs';
import bakery from './stock-images/bakery.mjs';
import shop from './stock-images/shop.mjs';
import museumGallery from './stock-images/museum-gallery.mjs';
import shopHomegoods from './stock-images/shop-homegoods.mjs';
import bakeryBread from './stock-images/bakery-bread.mjs';
import hotelRoom from './stock-images/hotel-room.mjs';
import cultureWorkshop from './stock-images/culture-workshop.mjs';
import floralArrangement from './stock-images/floral-arrangement.mjs';
import bikeWorkshop from './stock-images/bicycle-workshop.mjs';
import autoWorkshop from './stock-images/automotive-workshop.mjs';
import cleaningService from './stock-images/cleaning-service.mjs';
import travelCoast from './stock-images/travel-coast.mjs';
import travelMountains from './stock-images/travel-mountains.mjs';
import architectureExterior from './stock-images/architecture-exterior.mjs';
import architectureInterior from './stock-images/architecture-interior.mjs';
import fitnessStudio from './stock-images/fitness-studio.mjs';
import photographyStudio from './stock-images/photography-studio.mjs';
import fashionBoutique from './stock-images/fashion-boutique.mjs';
import electronicsShowroom from './stock-images/electronics-showroom.mjs';
const catalog=new Map([fitnessStudio,photographyStudio,fashionBoutique,electronicsShowroom,architectureExterior,architectureInterior,travelCoast,travelMountains,bikeWorkshop,autoWorkshop,cleaningService,floralArrangement,fine,family,quick,bistro,museum,hotel,bakery,shop,museumGallery,shopHomegoods,bakeryBread,hotelRoom,cultureWorkshop].map(a=>[a.id,a]));

import compact0 from './stock-images/compact/bakery-bread.mjs';
import compact1 from './stock-images/compact/bakery.mjs';
import compact2 from './stock-images/compact/culture-workshop.mjs';
import compact3 from './stock-images/compact/family-dining.mjs';
import compact4 from './stock-images/compact/fine-dining.mjs';
import compact5 from './stock-images/compact/hotel-room.mjs';
import compact6 from './stock-images/compact/hotel.mjs';
import compact7 from './stock-images/compact/museum-gallery.mjs';
import compact8 from './stock-images/compact/museum.mjs';
import compact9 from './stock-images/compact/neighborhood-bistro.mjs';
import compact10 from './stock-images/compact/quick-service.mjs';
import compact11 from './stock-images/compact/shop-homegoods.mjs';
import compact12 from './stock-images/compact/shop.mjs';
import compactFloral from './stock-images/compact/floral-arrangement.mjs';
import compactBike from './stock-images/compact/bicycle-workshop.mjs';
import compactAuto from './stock-images/compact/automotive-workshop.mjs';
import compactCleaning from './stock-images/compact/cleaning-service.mjs';
import compactTravelCoast from './stock-images/compact/travel-coast.mjs';
import compactTravelMountains from './stock-images/compact/travel-mountains.mjs';
import compactArchitectureExterior from './stock-images/compact/architecture-exterior.mjs';
import compactArchitectureInterior from './stock-images/compact/architecture-interior.mjs';
import compactFitness from './stock-images/compact/fitness-studio.mjs';
import compactPhotography from './stock-images/compact/photography-studio.mjs';
import compactFashion from './stock-images/compact/fashion-boutique.mjs';
import compactElectronics from './stock-images/compact/electronics-showroom.mjs';
const compactCatalog=new Map([compactFitness,compactPhotography,compactFashion,compactElectronics,compactArchitectureExterior,compactArchitectureInterior,compactTravelCoast,compactTravelMountains,compactBike,compactAuto,compactCleaning,compactFloral,compact0,compact1,compact2,compact3,compact4,compact5,compact6,compact7,compact8,compact9,compact10,compact11,compact12].map(a=>[a.id,a]));
const descriptions={
 'fitness-studio':{en:'Illustrative gym with exercise racks and dumbbells',sq:'Palestër ilustruese me pajisje stërvitore dhe pesha',fr:'Salle de sport illustrative avec appareils et haltères'},
 'photography-studio':{en:'Illustrative photo studio with camera, softboxes and a neutral backdrop',sq:'Studio fotografike ilustruese me aparat, ndriçim dhe sfond neutral',fr:'Studio photo illustratif avec appareil, éclairages et fond neutre'},
 'fashion-boutique':{en:'Illustrative clothing boutique with a rack of unbranded garments',sq:'Butik ilustrues veshjesh me rroba pa marka',fr:'Boutique de vêtements illustrative avec une penderie sans marques'},
 'electronics-showroom':{en:'Illustrative electronics display with an unbranded laptop and headphones',sq:'Ekspozim ilustrues elektronikash me laptop dhe kufje pa markë',fr:'Présentation illustrative d’électronique avec ordinateur et casque sans marque'},
 'architecture-exterior':{en:'Concept illustration of a fictional contemporary limestone residence with glass and oak',sq:'Ilustrim konceptual i një banese imagjinare bashkëkohore me gur, xham dhe dru',fr:'Illustration conceptuelle d’une résidence contemporaine imaginaire en pierre, verre et bois'},
 'architecture-interior':{en:'Concept illustration of a fictional minimalist interior with a courtyard',sq:'Ilustrim konceptual i një ambienti të brendshëm imagjinar minimalist me oborr',fr:'Illustration conceptuelle d’un intérieur minimaliste imaginaire avec cour'},
 'travel-coast':{en:'Illustrative fictional Mediterranean bay with blue water and a coastal path',sq:'Gjiri imagjinar mesdhetar me ujë të kaltër dhe shteg bregdetar',fr:'Baie méditerranéenne imaginaire aux eaux bleues et sentier côtier'},
 'travel-mountains':{en:'Illustrative fictional alpine valley with a lake and mountains',sq:'Luginë imagjinare malore me liqen dhe male',fr:'Vallée alpine imaginaire avec lac et montagnes'},
 'bicycle-workshop':{en:'A commuter bicycle beside a tidy bicycle workshop and display wheels',sq:'Biçikletë urbane pranë një servisi të rregullt dhe rrotave të ekspozuara',fr:'Vélo urbain près d’un atelier ordonné et de roues exposées'},
 'automotive-workshop':{en:'An unbranded car inside an illustrative automotive repair workshop',sq:'Automjet pa markë brenda një servisi ilustrues',fr:'Voiture sans marque dans un atelier automobile illustratif'},
 'cleaning-service':{en:'Cleaning cloths, spray bottles and a vacuum in a bright interior',sq:'Lecka pastrimi, shishe spërkatëse dhe fshesë me korrent në një ambient të ndriçuar',fr:'Chiffons, pulvérisateurs et aspirateur dans un intérieur lumineux'},

 'floral-arrangement':{en:'Ivory and champagne floral arrangement with green foliage in an illustrative studio',sq:'Kompozim me lule ngjyrë fildishi dhe shampanje me gjelbërim në një studio ilustruese',fr:'Composition florale ivoire et champagne avec feuillage vert dans un atelier illustratif'},
 'culture-workshop':{en:'A shared workshop table, books and woven textiles in an illustrative cultural space',sq:'Tavolinë e përbashkët pune, libra dhe tekstile të endura në një hapësirë kulturore ilustruese',fr:'Table d’atelier partagée, livres et textiles tissés dans un espace culturel illustratif'},
 'museum-gallery':{en:'Museum gallery with ceramics and framed artworks',sq:'Galeri muzeu me qeramikë dhe vepra arti të kornizuara',fr:'Galerie de musée avec céramiques et œuvres encadrées'},
 'shop-homegoods':{en:'Unbranded ceramics, linen and home accessories in a shop',sq:'Qeramikë, pëlhura dhe aksesorë shtëpie pa markë në dyqan',fr:'Céramiques, linge et accessoires de maison sans marque en boutique'},
 'bakery-bread':{en:'Artisan bread and croissants on a bakery counter',sq:'Bukë artizanale dhe kroasantë në banakun e furrës',fr:'Pains artisanaux et croissants sur un comptoir de boulangerie'},
 'hotel-room':{en:'A welcoming room with neutral bedding and daylight',sq:'Dhomë mikpritëse me shtroja neutrale dhe dritë natyrore',fr:'Chambre accueillante avec linge neutre et lumière naturelle'},
 'fine-dining':{en:'An elegantly plated vegetable dish on a restaurant table',sq:'Pjatë elegante me perime në tavolinë restoranti',fr:'Un plat de légumes dressé sur une table de restaurant'},
 'family-dining':{en:'Pizza and cheerful tableware in a sunny restaurant setting',sq:'Picë dhe enë tryeze shumëngjyrëshe në një restorant me diell',fr:'Pizza et vaisselle colorée dans une ambiance de restaurant ensoleillée'},
 'quick-service':{en:'A sandwich and fries on a takeaway counter',sq:'Sanduiç dhe patate në një banak ushqimi me vete',fr:'Sandwich et frites sur un comptoir de vente à emporter'},
 'neighborhood-bistro':{en:'A welcoming bistro table with simple dishes and greenery',sq:'Tavolinë mikpritëse bistroje me pjata të thjeshta dhe gjelbërim',fr:'Une table de bistrot accueillante avec des plats simples et de la verdure'},
 museum:{en:'A classical sculpture in an illustrative museum gallery',sq:'Skulpturë klasike në një galeri muzeu ilustruese',fr:'Une sculpture classique dans une galerie de musée illustrative'},
 hotel:{en:'A light-filled boutique hotel room with a neatly made bed',sq:'Dhomë hoteli me dritë natyrore dhe shtrat të rregulluar',fr:'Une chambre d’hôtel lumineuse avec un lit soigneusement préparé'},
 bakery:{en:'Fresh bread and croissants on a wooden bakery table',sq:'Bukë të freskëta dhe kroasantë mbi tavolinë druri',fr:'Pains frais et croissants sur une table en bois'},
 shop:{en:'Neutral ceramics, linen and unbranded boxes on retail shelves',sq:'Qeramikë neutrale, pëlhura dhe kuti pa markë në rafte dyqani',fr:'Céramiques neutres, linge et boîtes sans marque sur des étagères'}
};
const nicheImages=Object.freeze({fitness:'fitness-studio',photography:'photography-studio',architecture:'architecture-exterior',travel:'travel-coast','bike-shop':'bicycle-workshop',bike:'bicycle-workshop',auto:'automotive-workshop',cleaning:'cleaning-service'});
const labels={en:'AI-generated illustration · not a photo of this business',sq:'Imazh ilustrues i gjeneruar me AI · jo fotografi e këtij biznesi',fr:'Illustration générée par IA · pas une photo de cet établissement'};
const travelLabels={en:'AI-generated illustration · not a real destination or offer',sq:'Imazh ilustrues i gjeneruar me AI · jo destinacion ose ofertë reale',fr:'Illustration générée par IA · pas une destination ni une offre réelle'};
const captionFor=(id,language)=>id.startsWith('travel-')?travelLabels[language]:labels[language];
const fold=s=>String(s??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const boundary=/^\s*(?:website (?:pages|structure|sections)|pages|sections|faqet(?: e website-it)?|struktura|seksionet|pages du site|structure du site|sections du site|heading|title|text|titulli|teksti|titre|texte)\s*:/im;
const scopeOf=prompt=>fold(prompt).split(boundary)[0].slice(0,2000).replace(/^\s*(?:project name|emri i projektit|nom du projet)\s*:.*$/gmu,' ').replace(/"[^"]*"|“[^”]*”|«[^»]*»/gu,' ');
const optOut=/\b(?:no|without|avoid|do not use|don.t use|mos perdor\w*|pa|sans|pas de|eviter)\s+(?:(?:stock|generated|illustrative|artificial|synthetic|ai|te gjeneruara|ilustruese|d.illustration|de synthese)\s+){0,3}(?:images?|photos?|photographs?|pictures?|fotografi\w*|foto\w*|imazh\w*)\b|\b(?:images?|photos?|fotot|imazhet)\s*:\s*(?:none|no|off|asnje|jo|aucune?|non)\b/u;
const actualOnly=/\b(?:real|actual|authentic|original|my|our|own|te verteta|reale|origjinale|tona|mia|personale|reelles?|authentiques?|nos|mes|propres)\s+(?:business\s+|restaurant\s+|hotel\s+|museum\s+|store\s+|product\s+)?(?:photos?|photographs?|photography|images?|pictures?|fotografi\w*|foto\w*|imazh\w*)\b|\b(?:photos?|fotot?|fotografi\w*|images?|imazhet?)\s+(?:of (?:my|our|the actual)|of the real|e (?:biznesit|restorantit|hoteli\w*|muzeut|mia|tona|verteta)|te verteta|reale|personale|du vrai|de notre|de mon|reelles?|authentiques?)\b/u;
const unsupportedFood=/\b(?:sushi|japanese|japonez\w*|japonais|chinese|kinez\w*|chinois|indian|indian\w*|indien|thai|tailandez\w*|mexican|meksikan\w*|mexicain|vegan\w*|halal|kosher|seafood|fruta deti|fruits de mer|steakhouse|gluten.free)\b/u;
const unsupportedMuseum=/\b(?:science museum|science and technology|technology museum|natural history|military museum|muze\w* (?:shkenc\w*|teknologj\w*|ushtarak\w*)|musee (?:scientifique|des sciences|militaire|d.histoire naturelle))\b/u;
const specificShop=/\b(?:bicycle\w*|bike\w*|cycling|biciklet\w*|velo\w*|electronics|technology|fashion|clothing|shoes|jewelry|jewellery|pharmacy|automotive|elektronik\w*|veshje\w*|kepuc\w*|bizhuteri\w*|farmaci\w*|electronique|informatique|technologique|technologjike|vetements|chaussures|bijoux|pharmacie)\b/u;
const genericShop=/\b(?:website for (?:a|an|the) (?:shop|store)|online shop|online store|dyqan online|boutique en ligne|magasin en ligne)\b/u;
const culture=/\b(?:cultural cent(?:er|re)|community cent(?:er|re)|cultural association|centre culturel|centre communautaire|association culturelle|qend(?:er|r)\w* kulturor\w*|shoqat\w* kulturor\w*)\b/u;
const bake=/\b(?:bakery|bakeries|boulangerie\w*|patisserie\w*|furre\w* buke|furra buke|furr\w* buke)\b/u;
for(const a of catalog.values()){
 const dimensions=coverImageDimensions(a.data),raw=Buffer.from(a.data.slice(23),'base64');
 if(!dimensions||dimensions.width!==a.width||dimensions.height!==a.height||raw.length!==a.bytes||a.bytes>42000||createHash('sha256').update(raw).digest('hex')!==a.sha256||!descriptions[a.id])throw Error('Invalid stock image catalog');
}
for(const [id,a] of compactCatalog){
 const original=catalog.get(id),dimensions=coverImageDimensions(a.data),raw=Buffer.from(a.data.slice(23),'base64');
 if(!original||a.parentSha256!==original.sha256||a.source!==original.source||!dimensions||dimensions.width!==384||dimensions.height!==256||a.width!==384||a.height!==256||raw.length!==a.bytes||a.bytes>18000||a.bytes>=original.bytes||createHash('sha256').update(raw).digest('hex')!==a.sha256)throw Error('Invalid compact stock image catalog');
}
if(compactCatalog.size!==catalog.size)throw Error('Incomplete compact stock image catalog');
const stockAsset=(id,variant='original')=>variant==='original'?catalog.get(id):variant==='compact'?compactCatalog.get(id):undefined;
export const stockImageIds=Object.freeze([...catalog.keys()]);
export const stockImageInfo=(id,variant='original')=>{const a=stockAsset(id,variant);return a?{id:a.id,width:a.width,height:a.height,bytes:a.bytes,sha256:a.sha256,origin:a.source}:null};
export function resolveImageIntelligence(prompt,{visualBusiness,positioning,seed,language='en',originalComposition=false,premiumComposition=false}={}){
 if(typeof prompt!=='string'||!['en','sq','fr'].includes(language))throw TypeError('Invalid image brief');
 if(typeof seed!=='string'||!seed)return {status:'retain',reason:'disabled'};
 const originalScope=scopeOf(prompt);
 const media=explicitMediaSubject(prompt);
 if(media.status==='retain')return media;
 if(optOut.test(originalScope)||/\b(?:text only|vetem tekst|texte uniquement|(?:no|without|avoid|mos|pa|sans|pas de)\s+(?:(?:decorative|ai|generated|dekorativ\w*)\s+)?(?:illustrations?|ilustrim\w*|illustration\w*))\b/u.test(originalScope)||actualOnly.test(originalScope)||/https?:\/\/\S+\.(?:png|jpe?g|webp)(?:\?|\b)/i.test(originalScope))return {status:'retain',reason:'owner-photo-preference'};
 const scope=media.status==='selected'?scopeOf(mediaBusinessBrief(prompt)):originalScope;
 const v=media.status==='selected'?analyzeVisualBusiness(mediaBusinessBrief(prompt)):(visualBusiness??analyzeVisualBusiness(prompt));
 let id=null;
 if(v.confidence==='ambiguous')return {status:'retain',reason:'ambiguous-sector'};
 if(v.sector==='restaurant'&&!unsupportedFood.test(scope)){
  if(catalog.has(v.positioning))id=v.positioning;
  else if(/\b(?:pizzeri\w*|piceri\w*|pizza|picat|italian|italian\w*|italien\w*)\b/u.test(scope))id='family-dining';
  else id='neighborhood-bistro';
 }
 else if(v.sector==='museum'&&!unsupportedMuseum.test(scope))id='museum';
 else if(v.sector==='hospitality'||!v.sector&&/\b(?:boutique hotel|hotel boutique|hotel de charme|hotel i vogel)\b/u.test(scope)&&!/\b(?:restaurant\w*|restorant\w*|museum|muze\w*|musee|online shop|online store|dyqan\w*)\b/u.test(scope))id='hotel';
 else if((v.sector==='retail'||!v.sector&&genericShop.test(scope)&&! /\b(?:restaurant\w*|restorant\w*|museum|muze\w*|musee|hotel\w*|bakery|boulangerie)\b/u.test(scope))&&!specificShop.test(scope))id='shop';
 else if((!v.sector||v.sector==='retail')&&!/\b(?:no|not|without|mos|jo|pa|sans|pas de)\s+(?:\w+\s+){0,2}(?:bakery|boulangerie|furre|furra)\b/u.test(scope)&&(positioning==='bakery-cafe'||bake.test(scope)))id='bakery';
 // A bakery storefront is a closer match than generic shelves.
 if(id==='shop'&&bake.test(scope))id='bakery';
 // Generic cultural spaces are new in V19.3. Never treat a generic
 // illustration as a particular historic artifact or cultural institution.
 if(!id&&!v.sector&&culture.test(scope)&&! /\b(?:no|not|without|avoid|mos|jo|pa|sans|pas de)\s+(?:\w+\s+){0,3}(?:cultural|community|centre culturel|qend\w* kulturor\w*)\b/u.test(scope))id='culture-workshop';
 if((!id||id==='shop')&&(!v.sector||v.sector==='retail')&&recognizeCreativeBusiness(prompt)?.id==='florist')id='floral-arrangement';
 // A sector-specific shop or service must not inherit unrelated home-goods
 // imagery. The vetted creative classifier abstains on mixed or negated briefs.
 const businessPrompt=media.status==='selected'?mediaBusinessBrief(prompt):prompt;
 const subject=recognizeCreativeBusiness(businessPrompt)?.id;
 if(['travel','architecture','fitness','photography'].includes(subject)&&(optOut.test(fold(prompt))||actualOnly.test(fold(prompt))))return {status:'retain',reason:'owner-photo-preference'};
 if(!subject&&creativeBusinessCandidates(businessPrompt).some(id=>Object.hasOwn(nicheImages,id)))return {status:'retain',reason:'ambiguous-sector'};
 const niche=nicheImages[subject];
 if(niche&&(!v.sector||v.sector==='retail'||v.sector==='professional'||['architecture','photography'].includes(subject)&&v.sector==='portfolio'||subject==='fitness'&&v.sector==='appointments')&&(!id||id==='shop'))id=niche;
 // Distinct retail subjects may use a matching library asset, never a generic home-goods photo.
 const retailFashion=/\b(?:fashion (?:boutique|shop|store)|clothing (?:boutique|shop|store)|apparel (?:shop|store)|dyqan\w* (?:per )?(?:veshje\w*|mode)|boutique (?:de |d )?(?:mode|vetements)|magasin de vetements)\b/u;
 const retailElectronics=/\b(?:electronics (?:shop|store|boutique)|technology (?:shop|store)|computer (?:shop|store)|dyqan\w* (?:per )?(?:elektronik\w*|teknologj\w*)|(?:magasin|boutique) (?:d |de )?(?:electronique|informatique))\b/u;
 const retailScope=scope.split(/[.!?;\n]/u).map(x=>x.trim()).find(Boolean)??'';
 const retailMatches=[['fashion-boutique',retailFashion],['electronics-showroom',retailElectronics]].filter(([,re])=>re.test(retailScope));
 if((!id||id==='shop')&&v.sector==='retail'&&retailMatches.length===1&&!/\b(?:not|no|without|or|mos|jo|pa|ose|sans|pas de|ou|and|dhe|et)\b/u.test(retailScope)){
  if(optOut.test(fold(prompt))||actualOnly.test(fold(prompt)))return {status:'retain',reason:'owner-photo-preference'};
  id=retailMatches[0][0];
 }
 if(!id)return {status:'retain',reason:'no-relevant-local-image'};
 if(media.status==='selected'&&!compatibleMediaSubject(id,media.id))return {status:'retain',reason:'incompatible-media-subject'};
 // The generic family brief permits either a welcoming dining-room
 // illustration or pizza/tableware. Explicit cuisine requests keep the
 // grounded existing asset. No stock photo is claimed to be the business.
 if(media.status!=='selected'&&originalComposition&&id==='family-dining'&&!/\b(?:pizza|pizzeri\w*|piceri\w*|picat|italian\w*|italien\w*|italiane)\b/u.test(scope)){
  id=['family-dining','neighborhood-bistro'][createHash('sha256').update('xs-stock:'+seed).digest()[0]%2];
 }
 // New sector variants remain locally pinned and labelled. Preserve the
 // previous asset for direct/legacy paths and let explicit content govern.
 const sectorVariants={museum:'museum-gallery',shop:'shop-homegoods',bakery:'bakery-bread',hotel:'hotel-room'};
 if(media.status!=='selected'&&originalComposition&&sectorVariants[id]&&createHash('sha256').update('xs-sector-stock:'+seed).digest()[0]%2)id=sectorVariants[id];
 if(media.status==='selected')id=media.id;
 const a=stockImageInfo(id);
 return {status:'selected',mode:'local-illustration',...a,alt:descriptions[id][language],caption:captionFor(id,language),...(premiumComposition||media.status==='selected'||id==='floral-arrangement'||Object.values(nicheImages).includes(id)||['fashion-boutique','electronics-showroom'].includes(id)?{presentation:premiumMediaPresentation(id),selection:media.status==='selected'?'explicit-subject':'contextual'}:{})};
}
const css=String.raw`
/* XSUS V7 image intelligence — local AI-generated stock */
main .xs-ai-stock{box-sizing:border-box;min-width:0;margin:clamp(.75rem,2vw,1.5rem) 0;max-width:100%;overflow:hidden;border-radius:.85rem;background:var(--surface);color:var(--text)}
main .xs-ai-stock img{display:block;width:100%;height:auto;max-height:420px;object-fit:cover;object-position:center}
main .xs-ai-stock figcaption{font-size:.875rem;line-height:1.45;padding:.55rem .85rem;background:#0B0B0F;color:#FFFFFF;overflow-wrap:anywhere;text-align:left}
main :is(.xs-hero-art,.xs-brief-art):has(.xs-ai-stock) .xs-ai-stock{position:absolute;inset:0;margin:0;height:100%;border-radius:inherit}
main :is(.xs-hero-art,.xs-brief-art):has(.xs-ai-stock) .xs-ai-stock img{height:100%;max-height:none;object-fit:cover}
main :is(.xs-hero-art,.xs-brief-art):has(.xs-ai-stock) .xs-ai-stock figcaption{position:absolute;inset:auto 0 0;z-index:3}
@media(max-width:640px){main .xs-ai-stock img{max-height:310px}main .xs-ai-stock figcaption{padding:.5rem .65rem}}
`;
const art=/<div class="(?:xs-hero-art(?: xs-art-[a-z]+)?|xs-brief-art)" aria-hidden="true"><span><\/span><span><\/span><span><\/span><\/div>/;
const hero=/<section\b[^>]*(?:data-section-kind="hero"|class="[^"]*\bxs-brief-hero\b[^"]*")[^>]*>[\s\S]*?<\/section>/i;
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function stockImagePlan(id,language='en',variant='original'){
 const a=stockImageInfo(id,variant);return a&&descriptions[id]?.[language]&&labels[language]?{status:'selected',mode:'local-illustration',...a,...(variant==='compact'?{variant}:{}),alt:descriptions[id][language],caption:captionFor(id,language),presentation:premiumMediaPresentation(id),selection:'explicit-subject'}:null;
}
export function stockImageFigure(plan,{scoped=false}={}){
 const a=stockAsset(plan?.id,plan?.variant);if(!a||plan.sha256!==a.sha256||!Object.values(descriptions[plan.id]).includes(plan.alt)||!Object.values(plan.id.startsWith('travel-')?travelLabels:labels).includes(plan.caption))return null;
 const mode=plan.presentation===premiumMediaPresentation(plan.id)?plan.presentation:null;
 const mediaClass=mode?(mode==='preserve-detail'?' xs-v193-detail':' xs-v193-ambient'):'';
 return '<figure class="xs-owner-cover xs-ai-stock'+mediaClass+(scoped?' xs-v193-scoped':'')+'"><img src="'+a.data+'" alt="'+esc(plan.alt)+'" width="'+a.width+'" height="'+a.height+'" loading="eager" decoding="async" fetchpriority="high"><figcaption>'+esc(plan.caption)+'</figcaption></figure>';
}
export function applyImageIntelligence(project,plan,{path='index.html',scoped=false,forceEditorial=false}={}){
 if(typeof path!=='string'||!path.endsWith('.html')||!Object.hasOwn(project?.files??{},path))return {project,placement:null};
 const original=project.files[path];if(project?.status!=='draft'||plan?.status!=='selected'||typeof original!=='string'||typeof project.files['design.css']!=='string')return {project,placement:null};
 if(/<img\b|xs-owner-cover|xs-ai-stock/i.test(original))return {project,placement:null};
 const figure=stockImageFigure(plan,{scoped});if(!figure)return {project,placement:null};
 const match=hero.exec(original),intro=match??(scoped?/<main\b[^>]*>\s*<h1\b[^>]*>[^<>]+<\/h1>/i.exec(original):null);if(!intro)return {project,placement:null};
 const body=/<body\b[^>]*class="([^"]*)"/i.exec(original)?.[1]??'';
 // Integrate into a non-overlay hero when possible; poster, compact,
 // centered or hidden-art layouts retain their composition and get an
 // adjacent editorial image instead of obscuring headlines/disclosure.
 const split= !body.includes('xs-creative-motif-none')&&((/\bxs-creative-hero-(?:split-left|split-right|gallery-wall|panorama|rail)\b/.test(body)||originalHeroes.some(h=>body.split(/\s+/).includes('xs-creative-hero-'+h)))||! /\bxs-creative-hero-(?!inherit\b)/.test(body)&&/\b(?:xs-hero-split|xs-hero-compact|xs-professional-home)\b/.test(body));
 let placement='editorial',html;
 if(!forceEditorial&&split&&match&&art.test(match[0])){
  const updated=match[0].replace(art,m=>m.replace(' aria-hidden="true"','').replace('</div>',figure+'</div>'));
  html=original.replace(match[0],()=>updated);placement='hero';
 }else html=original.replace(intro[0],()=>intro[0]+figure);
 const baseStyle=project.files['design.css'],presentation= premiumMediaCss(plan.presentation===premiumMediaPresentation(plan.id)?plan.presentation:null,{scoped});
 const scopedFrame=scoped?'\n/* XSUS V19.3 scoped media frames */\nmain>.xs-ai-stock.xs-v193-scoped{width:min(100%,56rem);margin-inline:auto;border:1px solid color-mix(in srgb,var(--accent) 25%,var(--surface));border-radius:.5rem}main>.xs-ai-stock.xs-v193-scoped img{width:100%;height:auto;max-height:30rem}main>.xs-ai-stock.xs-v193-scoped figcaption{position:static!important;padding:.65rem .85rem}\n':'';
 const files={...project.files,[path]:html,'design.css':baseStyle+(baseStyle.includes(css)?'':'\n'+css)+(presentation&&!baseStyle.includes(presentation)?presentation:'')+(scopedFrame&&!baseStyle.includes(scopedFrame)?scopedFrame:'')};
 // Keep source, archive and legacy request bounds. Never truncate or discard
 // the reviewed business source just to fit an illustration.
 if(Object.values(files).some(s=>s.length>250000)||Buffer.byteLength(JSON.stringify({files,expectedRevision:0}))>240000)return {project,placement:null};
 const base=validateProject(files),audit=auditGeneratedWebsite(files);if(!base.valid||!audit.valid)return {project,placement:null};
 const manifest=Object.keys(files).sort().map(path=>({path,bytes:Buffer.byteLength(files[path]),sha256:createHash('sha256').update(files[path]).digest('hex')}));
 return {project:{...project,files,manifest,validation:{valid:true,errors:[],technical:audit}},placement};
}
