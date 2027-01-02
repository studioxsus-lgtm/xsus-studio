// V12.3: bounded visual subject vocabulary, never a search or a claim that
// an illustration shows the owner's business. Explicit media lines beat
// random variation, but cannot override sector compatibility or owner assets.
const fold=value=>String(value??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/œ/g,'oe').replace(/[’]/g,"'").trim();
const fields=/^\s*(?:images?|photos?|image subject|media subject|imazhet?|fotot?|subjekti i imazhit|sujet (?:de l.image|des images)|illustrations?)\s*:\s*([^\r\n]+)$/gim;
const natural=/^\s*(?:use (?:an? )?(?:illustration|image) of|show (?:an? )?(?:illustration|image) of|perdor (?:nje )?(?:ilustrim|imazh) (?:te|me)|shfaq (?:nje )?(?:ilustrim|imazh) (?:te|me)|utilisez? (?:une )?(?:illustration|image) (?:de|d['’])|affichez? (?:une )?(?:illustration|image) (?:de|d['’]))\s*([^\r\n]+)$/gim;
const entries=[
 ['fitness-studio',/^(?:gym|fitness studio|fitness equipment|palester|pajisje stervitore|salle de sport|materiel de fitness)$/],
 ['photography-studio',/^(?:photography studio|photo studio|photo equipment|studio fotografike|studio fotografik|pajisje fotografike|studio photo|studio photographique)$/],
 ['fashion-boutique',/^(?:clothing boutique|fashion boutique|clothing rack|dyqan veshjesh|butik veshjesh|veshje|boutique de vetements|boutique de mode)$/],
 ['electronics-showroom',/^(?:electronics showroom|electronics display|electronics shop|dyqan elektronikash|pajisje elektronike|magasin electronique|boutique electronique)$/],
 ['architecture-exterior',/^(?:architecture exterior|architectural exterior|contemporary residence|modern house|modern architecture|arkitekture moderne|eksterier arkitekturor|banese moderne|maison moderne|architecture contemporaine|exterieur architectural)$/],
 ['architecture-interior',/^(?:architecture interior|interior architecture|interior design|modern interior|dizajn i brendshem|ambient i brendshem|interier modern|architecture interieure|interieur moderne|design interieur)$/],
 ['travel-coast',/^(?:travel coast|coastline|coastal scenery|mediterranean coast|bregdet|peizazh bregdetar|bregdet mesdhetar|cote mediterraneenne|littoral)$/],
 ['travel-mountains',/^(?:travel mountains|mountains|alpine valley|mountain scenery|malet|lugine malore|peizazh malor|montagnes|vallee alpine)$/],
 ['bicycle-workshop',/^(?:bicycle workshop|bike workshop|bicycle|bike|city bicycle|bicycle shop|servis bicikletash|biciklete|biciklete urbane|dyqan bicikletash|atelier velo|velo|velo urbain|magasin de velos)$/],
 ['automotive-workshop',/^(?:automotive workshop|car repair workshop|car workshop|car repair|servis automjetesh|servis makinash|garage automobile|atelier automobile)$/],
 ['cleaning-service',/^(?:cleaning kit|cleaning equipment|cleaning service|pajisje pastrimi|sherbime pastrimi|materiel de nettoyage|service de nettoyage)$/],

 ['floral-arrangement',/^(?:floral arrangement|flowers|bouquet|bouquet of flowers|kompozim me lule|lule|buqete|composition florale|fleurs|bouquet de fleurs)$/],
 ['culture-workshop',/^(?:cultural workshop|community workshop|cultural center workshop|atelier culturel|atelier communautaire|punetori kulturore|atelie kulturore|hapsire kulturore|hapesire kulturore)$/],
 ['family-dining',/^(?:pizza|pic[ae]|picat|pizzas)$/],
 ['fine-dining',/^(?:plated (?:vegetable )?dish|fine dining dish|pjate (?:me perime|elegante)|plat (?:de legumes|gastronomique))$/],
 ['quick-service',/^(?:sandwich(?: and fries)?|sandui[cç](?: dhe patate)?|sandwich(?: et frites)?)$/],
 ['neighborhood-bistro',/^(?:bistro table|dining table|tavoline (?:bistroje|restoranti)|table de bistrot)$/],
 ['museum',/^(?:sculpture|classical sculpture|skulpture(?: klasike)?|sculpture classique)$/],
 ['museum-gallery',/^(?:museum gallery|art gallery|artworks|galeri (?:muzeu|arti)|vepra arti|galerie (?:de musee|d.art)|oeuvres d.art)$/],
 ['hotel-room',/^(?:hotel room|bedroom|dhome hoteli|dhome gjumi|chambre d.hotel)$/],
 ['bakery-bread',/^(?:bread|croissants|bread and croissants|buke|kroasante|buke dhe kroasante|pain|pain et croissants)$/],
 ['shop-homegoods',/^(?:home goods|ceramics|home accessories|qeramike|aksesore shtepie|ceramiques|accessoires de maison)$/]
];
const groups=Object.freeze({
 fitness:['fitness-studio'],photography:['photography-studio'],fashion:['fashion-boutique'],electronics:['electronics-showroom'],
 architecture:['architecture-exterior','architecture-interior'],
 travel:['travel-coast','travel-mountains'],
 restaurant:['family-dining','fine-dining','quick-service','neighborhood-bistro'],
 museum:['museum','museum-gallery'],hotel:['hotel','hotel-room'],
 bakery:['bakery','bakery-bread'],shop:['shop','shop-homegoods'],culture:['culture-workshop'],floral:['floral-arrangement'],bicycle:['bicycle-workshop'],automotive:['automotive-workshop'],cleaning:['cleaning-service']
});
export function explicitMediaSubject(prompt){
 const value=String(prompt??'');
 const values=[...value.matchAll(fields),...fold(value).matchAll(natural)].map(m=>fold(m[1]).replace(/[.!]$/,'').trim());
 if(!values.length)return {status:'automatic'};
 if(values.some(v=>/^(?:none|no|off|asnje|jo|aucune?|non|no (?:images|photos)|pa (?:imazhe|foto)|sans (?:images|photos))$/.test(v)))return {status:'retain',reason:'owner-photo-preference'};
 const matches=values.map(v=>entries.find(([,pattern])=>pattern.test(v))?.[0]);
 if(matches.some(x=>!x)||new Set(matches).size!==1)return {status:'retain',reason:'unresolved-media-subject'};
 return {status:'selected',id:matches[0]};
}
// Exclude only recognized directive lines from the sector evidence; an
// illustration of a dish must not reclassify a family restaurant as fine dining.
export function mediaBusinessBrief(prompt){
 return String(prompt).split(/\r?\n/).filter(line=>![...line.matchAll(fields)].length&&![...fold(line).matchAll(natural)].length&&!/^\s*(?:design style|style|stili|style de design)\s*:/i.test(line)).join('\n');
}
export function compatibleMediaSubject(base,requested){
 return Object.values(groups).some(group=>group.includes(base)&&group.includes(requested));
}
// Detail subjects retain the entire composition; broad ambience permits a
// cover crop. The source remains a single raster with its original dimensions.
const detail=new Set(['photography-studio','fashion-boutique','electronics-showroom','architecture-exterior','architecture-interior','bicycle-workshop','museum','museum-gallery','shop','shop-homegoods','bakery','bakery-bread','fine-dining','family-dining','quick-service']);
export function premiumMediaPresentation(id){
 return detail.has(id)?'preserve-detail':'immersive';
}
// Scope to generated stock only, leaving owner images and arbitrary content
// untouched. Captions consume a separate row instead of covering the subject.
export function premiumMediaCss(mode,{scoped=false}={}){
 if(!['preserve-detail','immersive'].includes(mode))return '';
 const fit=mode==='preserve-detail'?'contain':'cover';
 const pos=mode==='preserve-detail'?'center':'50% 45%';
 const stock='.xs-ai-stock'+(scoped?(mode==='preserve-detail'?'.xs-v193-detail.xs-v193-scoped':'.xs-v193-ambient.xs-v193-scoped'):'');
 const fig='main '+stock,container='main :is(.xs-hero-art,.xs-brief-art):has('+stock+')',art=container+' '+stock;
 return '\n/* XSUS V12.3 media presentation: '+mode+(scoped?' scoped':'')+' */\n'+
 fig+'{background:var(--surface)}'+
 fig+' img{object-fit:'+fit+'!important;object-position:'+pos+'!important}'+
 'body '+art+'{display:grid!important;grid-template-rows:minmax(0,1fr) auto;align-content:stretch;min-height:0}'+
 'body '+art+' img{object-fit:'+fit+'!important;object-position:'+pos+'!important;min-height:0;height:100%;max-height:none}'+
 'body '+art+' figcaption{position:static!important;inset:auto!important;min-width:0;align-self:end}'+
 '@media(max-width:640px){body '+container+'{height:auto!important;min-height:0!important;max-height:none!important;aspect-ratio:auto!important}body '+art+'{display:block!important;position:relative!important;inset:auto!important;height:auto!important;width:100%}body '+art+' img{height:auto!important;max-height:none!important;object-fit:contain!important;object-position:center!important}}\n';
}
