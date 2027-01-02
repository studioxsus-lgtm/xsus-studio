import {originalCreativeBaseCss} from './original-visual-base.mjs';
import {originalHeroes,originalCards,originalNavs} from './original-visual-axes.mjs';
import {diversityFamily} from './design-diversity.mjs';
import {analyzeVisualBusiness} from './visual-intelligence.mjs';
import {restaurantVisualDirections,restaurantVisualCss} from './visual-intelligence-css.mjs';
import {clearRedesignAxes} from './creative-redesign-css.mjs';
// Composable visual grammar. Business category, positioning and explicit
// creative constraints select independent layout/type/rhythm/motif axes.
// No inferred business facts, URLs, external assets or runtime capabilities.
import {pageRole} from './content-grounding.mjs';
import {naturalCreativeIntent} from './natural-intent.mjs';
import {resolveCreativeConcept} from './creative-concept.mjs';
import {recognizeCreativeBusiness} from './creative-content.mjs';
import {newBusinessDirections,newHeroLayouts,newMotifs,businessRhythmIds,creativeLayoutsCss} from './creative-layouts.mjs';
import {posix} from 'node:path';
const fold=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const genericDirections={
 'museum-general':{hero:'poster',type:'serif',cards:'editorial',nav:'masthead',motif:'frames',palette:null},
 'retail-general':{hero:'split-right',type:'sans',cards:'tiles',nav:'compact',motif:'structure',palette:null},
 'portfolio-general':{hero:'gallery-wall',type:'serif',cards:'editorial',nav:'masthead',motif:'frames',palette:null},
 'professional-general':{hero:'rail',type:'sans',cards:'lines',nav:'compact',motif:'structure',palette:null},
 'education-general':{hero:'split-right',type:'round',cards:'tiles',nav:'masthead',motif:'arches',palette:null},
 'hospitality-general':{hero:'panorama',type:'serif',cards:'editorial',nav:'masthead',motif:'waves',palette:null},
 'appointments-general':{hero:'split-right',type:'round',cards:'lines',nav:'compact',motif:'arches',palette:null},
 'service-general':{hero:'rail',type:'sans',cards:'lines',nav:'compact',motif:'structure',palette:null}
};
const genericBySector={museum:'museum-general',retail:'retail-general',portfolio:'portfolio-general',professional:'professional-general',education:'education-general',hospitality:'hospitality-general',appointments:'appointments-general'};
const directions={...genericDirections,
 'fine-dining':{match:/\b(?:fine dining|haute cuisine|gastronomique|gastronomik\w*|restaurant (?:haut de gamme|luxury)|restorant\w* (?:luksoz\w*|gustator\w*))\b/,hero:'poster',type:'serif',cards:'lines',nav:'masthead',motif:'orbital',palette:'espresso'},
 'family-dining':{match:/\b(?:family restaurant|family[- ]friendly restaurant|restorant\w* familjar\w*|restaurant familial|pizzeria familiale|family pizzeria)\b/,hero:'split-right',type:'round',cards:'tiles',nav:'masthead',motif:'arches',palette:'harvest'},
 'quick-service':{hero:'feature-strip',type:'sans',cards:'tiles',nav:'compact',motif:'momentum',palette:'steel'},
 'neighborhood-bistro':{hero:'rail',type:'serif',cards:'editorial',nav:'compact',motif:'grain',palette:'atelier'},
 'restaurant-general':{hero:'split-left',type:'round',cards:'lines',nav:'masthead',motif:'frames',palette:null},
 'bakery-cafe':{match:/\b(?:artisan bakery|bakery|coffee shop|specialty coffee|patisserie|boulangerie|cafe artisanal|furre buke|pasticeri\w*|kafene\w*)\b/,hero:'split-left',type:'serif',cards:'editorial',nav:'masthead',motif:'grain',palette:'harvest'},
 'fashion-editorial':{match:/\b(?:fashion boutique|clothing boutique|clothing store|fashion store|boutique de mode|boutique de vetements|dyqan\w* (?:mode|veshjesh|rrobash))\b/,hero:'split-left',type:'serif',cards:'editorial',nav:'masthead',motif:'frames',palette:'atelier'},
 'technology-retail':{match:/\b(?:electronics store|technology store|electronics shop|computer shop|magasin d.electronique|boutique informatique|dyqan\w* elektronik\w*|dyqan\w* kompjuter\w*)\b/,hero:'split-right',type:'sans',cards:'tiles',nav:'compact',motif:'circuit',palette:'midnight'},
 'technology-product':{match:/\b(?:saas|software startup|software company|technology startup|application software|startup technologique|logiciel saas|kompani\w* softuer\w*|startup\w* teknologjik\w*)\b/,hero:'split-right',type:'sans',cards:'editorial',nav:'compact',motif:'circuit',palette:'midnight'},
 'architecture-craft':{match:/\b(?:architecture studio|architectural studio|architecture firm|design atelier|interior design studio|cabinet d.architectes|studio d.architecture|studio arkitektur\w*|atelie\w* artizan\w*)\b/,hero:'rail',type:'serif',cards:'editorial',nav:'compact',motif:'blueprint',palette:'atelier'},
 construction:{match:/\b(?:construction company|construction firm|building contractor|renovation company|entreprise de construction|entreprise de renovation|kompani\w* ndertim\w*|firma e ndertimit|kompani\w* rinovim\w*)\b/,hero:'split-right',type:'sans',cards:'lines',nav:'compact',motif:'structure',palette:'steel'},
 wellness:{match:/\b(?:wellness studio|wellness centre|wellness center|yoga studio|studio de yoga|centre de bien.etre|qend(?:er|r)\w* mireqen\w*|studio jog\w*)\b/,hero:'poster',type:'serif',cards:'lines',nav:'masthead',motif:'orbital',palette:'garden'},
 fitness:{match:/\b(?:fitness studio|fitness club|fitness center|fitness centre|gym|salle de sport|club de fitness|palest\w*|qend(?:er|r)\w* fitnes\w*)\b/,hero:'feature-strip',type:'sans',cards:'tiles',nav:'compact',motif:'momentum',palette:'midnight'},
 'community-culture':{match:/\b(?:cultural cent(?:er|re)|community cent(?:er|re)|cultural association|centre culturel|centre communautaire|association culturelle|qend(?:er|r)\w* kulturor\w*|shoqat\w* kulturor\w*)\b/,hero:'poster',type:'serif',cards:'editorial',nav:'masthead',motif:'frames',palette:'espresso'},
 'child-learning':{match:/\b(?:primary school|preschool|kindergarten|childcare center|ecole primaire|ecole maternelle|creche|shkoll\w* fillor\w*|kop\w* femij\w*)\b/,hero:'split-right',type:'round',cards:'tiles',nav:'masthead',motif:'arches',palette:'garden'},
 'legal-advisory':{match:/\b(?:law firm|law office|legal practice|legal advisory firm|legal consultancy|legal consulting firm|lawyer(?: office)?|cabinet d.avocats|cabinet juridique|cabinet de conseil juridique|conseil juridique|studio ligjor\w*|zyr\w* avokati|zyr\w* ligjor\w*)\b/,hero:'compact',type:'serif',cards:'lines',nav:'compact',motif:'structure',palette:'atelier'},
 'health-practice':{match:/\b(?:dental clinic|medical clinic|physiotherapy clinic|dentist office|clinique dentaire|cabinet medical|clinique medicale|klinik\w* dentar\w*|klinik\w* mjek\w*|fizioterapi\w*)\b/,hero:'split-right',type:'round',cards:'lines',nav:'compact',motif:'arches',palette:'garden'},
 'coastal-stay':{match:/\b(?:seaside hotel|coastal hotel|beach hotel|beach resort|hotel by the sea|hotel en bord de mer|hotel balneaire|hotel\w* bregdetar\w*|hotel\w* prane detit)\b/,hero:'panorama',type:'serif',cards:'editorial',nav:'masthead',motif:'waves',palette:'coast'},
 'business-stay':{match:/\b(?:business hotel|city hotel|airport hotel|hotel d.affaires|hotel urbain|hotel\w* biznes\w*|hotel\w* urban\w*)\b/,hero:'split-right',type:'sans',cards:'tiles',nav:'compact',motif:'structure',palette:'steel'},
 'travel-agency':{hero:'panorama',type:'serif',cards:'editorial',nav:'compact',motif:'waves',palette:'coast'},
 'cycle-workshop':{hero:'panorama',type:'sans',cards:'lines',nav:'compact',motif:'wheels',palette:'steel'},
 'automotive-workshop':{hero:'split-right',type:'mono',cards:'tiles',nav:'compact',motif:'gauges',palette:'midnight'},
 'floral-studio':{hero:'gallery-wall',type:'serif',cards:'editorial',nav:'masthead',motif:'petals',palette:'garden'},
 'cleaning-service':{hero:'rail',type:'round',cards:'tiles',nav:'compact',motif:'shine',palette:'coast'},
 'photo-portfolio':{match:/\b(?:wedding photographer|photography portfolio|photography studio|photographe de mariage|studio photographique|fotograf\w* dasm\w*|studio fotograf\w*)\b/,hero:'split-left',type:'serif',cards:'editorial',nav:'masthead',motif:'frames',palette:'atelier'}
};
export const creativeDirections=Object.freeze(Object.keys(directions));
const axes={hero:['poster','split-left','split-right','feature-strip','compact','inherit',...newHeroLayouts,...originalHeroes],type:['serif','sans','round','mono','inherit'],cards:['lines','tiles','editorial','inherit',...originalCards],nav:['masthead','compact','inherit',...originalNavs],motif:['orbital','arches','frames','circuit','structure','momentum','none',...newMotifs]};
const extraPalettes=['espresso','harvest','atelier','midnight','steel','garden','coast'];
const declarations={
 industry:/^(?:industry|business type|sector|activity|sektori|lloji i biznesit|aktiviteti|secteur|type d.activite)\s*:\s*(.+)$/im,
 style:/^(?:design style|style|visual direction|brand personality|stili|stili i dizajnit|identiteti vizual|style de design|direction artistique|personnalite de marque)\s*:\s*(.+)$/im,
 goal:/^(?:primary goal|main goal|objective|qellimi kryesor|objektivi kryesor|objectif principal)\s*:\s*(.+)$/im,
 audience:/^(?:audience|target audience|public|audienca|publiku|public cible)\s*:\s*(.+)$/im,
 hero:/^(?:hero layout|hero composition|kompozimi i kreut|layout du hero|mise en page du hero)\s*:\s*(.+)$/im,
 typography:/^(?:typography|font|font family|tipografia|fonti|police|typographie)\s*:\s*(.+)$/im,
 colors:/^(?:colors?|colours?|palette|ngjyrat|couleurs?|theme|tema)\s*:/im
};
function value(source,key){
 const pattern=new RegExp(declarations[key].source.replace('(.+)','(.*)'), 'i'),lines=source.split(/\r?\n/);
 for(let i=0;i<lines.length;i++){const m=pattern.exec(lines[i]);if(!m)continue;const content=m[1]?.trim();if(content)return content;const next=lines.slice(i+1).find(s=>s.trim())?.trim()??'';return /^(?:[-*]|\d+[.)]|[^:]{1,60}:)/.test(next)?'':next}
 return '';
}
const preamble=prompt=>fold(prompt).split(/^\s*(?:website structure|website sections|sections|pages|website pages|seksionet|struktura(?: e website-it)?|faqet(?: e website-it)?|structure du site|sections du site|pages du site)\s*:/im)[0];
const opening=prompt=>preamble(prompt).slice(0,1200);
const rejectNegation=(text,match)=>/\b(?:not|no|without|avoid|mos|jo|pa|sans|pas de|pas un|pas une|eviter)\s+(?:[\w'-]+\s+){0,3}$/i.test(text.slice(Math.max(0,match.index-45),match.index));
function classify(scope){
 const found=[];
 for(const [id,d] of Object.entries(directions)){const match=d.match?.exec(scope);if(match&&!rejectNegation(scope,match))found.push(id)}
 return found.length===1?found[0]:null;
}
const toneRules={
 'elegant':/\b(?:luxury|luxurious|premium|elegant\w*|luksoz\w*|luxe|haut de gamme)\b/,
 'warm':/\b(?:welcoming|friendly|warm|family[- ]friendly|mikprites\w*|i ngroht\w*|chaleureux|accueillant\w*)\b/,
 'technical':/\b(?:technical|industrial|precision|teknik\w*|industrial\w*|technique|industriel\w*)\b/,
 'bold':/\b(?:bold|energetic|dynamic|guximsh\w*|energjik\w*|audacieu\w*|dynamique)\b/,
 'minimal':/\b(?:minimal\w*|clean and simple|epure\w*)\b/,
 'editorial':/\b(?:editorial\w*|magazine|revistore)\b/
};
function requestedTone(source){const hits=Object.entries(toneRules).filter(([,re])=>{const m=re.exec(source);return m&&!rejectNegation(source,m)}).map(([k])=>k);return hits.length===1?hits[0]:null}
const tones={
 elegant:{hero:'poster',type:'serif',cards:'lines',nav:'masthead',motif:'orbital'},
 warm:{hero:'split-right',type:'round',cards:'tiles',nav:'masthead',motif:'arches'},
 technical:{hero:'split-right',type:'sans',cards:'lines',nav:'compact',motif:'structure'},
 bold:{hero:'feature-strip',type:'sans',cards:'tiles',nav:'compact',motif:'momentum'},
 minimal:{hero:'compact',type:'sans',cards:'lines',nav:'compact',motif:'none'},
 editorial:{hero:'split-left',type:'serif',cards:'editorial',nav:'masthead',motif:'frames'}
};
const goals={
 booking:{match:/\b(?:reservations?|book(?:ing)? (?:a table|appointments?|a room)|reserve (?:a table|a room)|rezervojne|rezervoj|reserver|reservent|appointments?|rezervim\w*|takim\w*|rendez-vous)\b/,roles:['reservations','appointments'],flex:['booking']},
 inquiry:{match:/\b(?:contact|inquiries|enquiries|quote\w*|consultation|contact us|na kontaktojne|nous contacter|kerkesa\w*|kontakt\w*|ofert\w*|devis|demande de contact)\b/,roles:['contact','services'],flex:['contact','services']},
 catalog:{match:/\b(?:products?|catalogue|catalog|menu|produkt\w*|katalog\w*|menuja|produits?|boutique)\b/,roles:['products','menu','tickets'],flex:['catalog']},
 portfolio:{match:/\b(?:portfolio|projects?|gallery|portofol\w*|projekt\w*|galeri\w*|realisations)\b/,roles:['projects','gallery'],flex:['gallery']},
 events:{match:/\b(?:events?|eventet|aktivitetet|evenements)\b/,roles:['announcements','exhibitions'],flex:['event']},
 education:{match:/\b(?:courses?|admissions?|enrolment|enrollment|kurse\w*|regjistrim\w*|cours|inscriptions?)\b/,roles:['courses','admissions'],flex:['services']}
};
function primaryGoal(text){const hits=Object.entries(goals).filter(([,g])=>{const m=g.match.exec(text);return m&&!rejectNegation(text,m)}).map(([k])=>k);return hits.length===1?hits[0]:null}
export function creativeActionRoles(p){return p&&Object.hasOwn(goals,p.goal)&&p.actions?goals[p.goal].roles:[]}
export function creativeFlexibleAction(p,model,page){
 if(!p||!p.actions||!Object.hasOwn(goals,p.goal))return null;
 const roles=goals[p.goal].flex;
 const eligible=(s,role)=>s.role===role&&(!['booking','catalog','contact'].includes(role)||s.feature===role);
 for(const role of roles){const local=page.sections.find(s=>eligible(s,role));if(local)return {href:'#'+local.id,label:local.title};
  const candidates=model.pages.filter(q=>q.path!==page.path&&q.sections.some(s=>eligible(s,role)));if(candidates.length===1)return {href:candidates[0].path,label:candidates[0].title}}
 return null;
}
export function resolveCreativeDirection(prompt,design={}, {flexible=false,theme=null,diversityEligibility=false}={}){
 const source=preamble(prompt),scope=opening(prompt),industry=value(source,'industry');
 const sector=recognizeCreativeBusiness(industry?'Create a website for '+industry:prompt);
 const semanticId=sector?newBusinessDirections[sector.id]:null;
 const legacyId=classify(industry||scope);
 // Keep legacy ambiguity policy: a competing explicit old direction must not
 // be overridden by a sector-specific identity inferred from a new rule.
 const visualAnalysis=analyzeVisualBusiness(prompt,{industry});
 const priorId=semanticId&&(!legacyId||legacyId===semanticId)?semanticId:legacyId;
 // Preserve explicit legacy classifications and abstain on conflicting
 // restaurant briefs. New semantic inference may select a direction only
 // when the bounded business evidence supports it.
 const restaurantIds=restaurantVisualDirections;
 const inferred=visualAnalysis.positioning&&Object.hasOwn(directions,visualAnalysis.positioning)?visualAnalysis.positioning:null;
 // The generation boundary may recognize a clear general sector even
 // when no old niche direction exists. Keep conflicting/quoted copy out
 // of the inference; this is presentation advice, not a feature grant.
 const general=diversityEligibility&&visualAnalysis.confidence==='sector-only'?genericBySector[visualAnalysis.sector]??null:null;
 const serviceMatch=/\b(?:professional services|accounting firm|accountancy firm|accounting practice|cabinet comptable|cabinet d.expertise comptable|studio kontabiliteti|zyr\w* kontabiliteti|local service business|service company|business services|sh[eë]rbime profesionale|kompani sh[eë]rbimesh|services professionnels|entreprise de services)\b/u.exec(industry||scope);
 const explicitService=diversityEligibility&&visualAnalysis.confidence==='unclassified'&&serviceMatch&&!rejectNegation(industry||scope,serviceMatch)?'service-general':null;
 const id=visualAnalysis.confidence==='ambiguous'?null:priorId??inferred??general??explicitService;
 const newBusiness=businessRhythmIds.has(id)||Object.hasOwn(genericDirections,id),businessAware=newBusiness||restaurantIds.includes(id)&&visualAnalysis.sector==='restaurant';
 // An explicit creative field can guide an otherwise unclassified project.
 const natural=naturalCreativeIntent(prompt);
 const explicitStyle=value(source,'style'),explicitAudience=value(source,'audience'),explicitGoal=value(source,'goal');
 const style=explicitStyle||natural.style,audience=explicitAudience||natural.audience;
 const family=/\b(?:children|families|femij\w*|familj\w*|enfants|familles)\b/.exec(audience);
 const familyAudience=family&&!rejectNegation(audience,family);
 let tone=requestedTone(style);
 const explicitHero=value(source,'hero'),explicitType=value(source,'typography');
 // Keep exact geometry, typography, no-art requests and structured layout
 // authoritative. A creative concept is opt-in and does not replace them.
 const hasGraphicExclusion=/\b(?:no|without|avoid|mos|pa|sans|pas de)\s+(?:decorative\s+|dekorativ\w*\s+)?(?:graphics|illustrations?|abstract art|artwork|imazhe|ilustrim\w*|grafik\w*|illustration\w*|graphique\w*)\b|\b(?:text only|vetem tekst|texte uniquement)\b/.test(scope);
 const exactGeometry=/\b(?:font|typograph\w*|tipograf\w*|police|layout|kompozim\w*|mise en page|two columns|dy kolona|deux colonnes|centered|centred|full.screen|monospace|sans.serif|serif)\b/.test(scope);
 const concept=visualAnalysis.confidence!=='ambiguous'&&!explicitHero&&!explicitType&&!exactGeometry&&!hasGraphicExclusion&&!['split','stack'].includes(design.layout)?resolveCreativeConcept(style):null;
 if(businessAware&&!tone&&!explicitStyle){
  // Generic 'modern' does not erase the business composition. An explicitly
  // requested advanced style still controls the corresponding axes.
  tone={minimal:'minimal',editorial:'editorial',elegant:'elegant'}[design.advancedStyle]??null;
 }
 const goal=primaryGoal(explicitGoal||natural.goal);
 if(!id&&!tone&&!goal&&!familyAudience&&!concept)return null;
 const base=id?directions[id]:tone?tones[tone]:familyAudience?tones.warm:{hero:'inherit',type:'inherit',cards:'inherit',nav:'inherit',motif:'none'};
 const result={id:id??'custom-positioning',hero:base.hero,type:base.type,cards:base.cards,nav:base.nav,motif:base.motif,palette:base.palette??null};
 // Deliberate user-specified positioning beats inferred sector defaults.
 if(tone){Object.assign(result,tones[tone]);if(newBusiness&&tone!=='minimal')result.motif=base.motif;}
 if(!tone&&familyAudience){result.type='round';result.cards='tiles'}
 const heroMap={split:'split-right','two columns':'split-right','dy kolona':'split-right','deux colonnes':'split-right','split left':'split-left','left image':'split-left','foto majtas':'split-left','image a gauche':'split-left','full screen':'poster','full-screen':'poster','ekran i plote':'poster','plein ecran':'poster',centered:'poster',centred:'poster','ne qender':'poster',centre:'poster',compact:'compact',kompakt:'compact',compacte:'compact',panorama:'panorama',panoramic:'panorama',panoramike:'panorama',panoramique:'panorama','gallery wall':'gallery-wall','mur galerie':'gallery-wall','mur de galerie':'gallery-wall',rail:'rail','narrow rail':'rail'};
 const typeMap={serif:'serif',georgia:'serif','sans-serif':'sans','sans serif':'sans','system-ui':'sans',monospace:'mono',mono:'mono',monoespace:'mono'};
 if(explicitHero)result.hero=heroMap[explicitHero]??'inherit';
 if(explicitType)result.type=typeMap[explicitType]??'inherit';
 // Existing flexible compiler understands exact user style, typography and hero
 // choices. Do not silently override them if the requested style was ambiguous.
 if(explicitStyle&&!tone){if(!explicitHero)result.hero='inherit';if(!explicitType)result.type='inherit';result.nav='inherit';result.cards='inherit'}
 if(flexible&&design.advancedStyle&&!tone&&(!businessAware||design.advancedStyle!=='showcase')){if(!explicitHero)result.hero='inherit';if(!explicitType)result.type='inherit'}
 if(design.advancedStyle&&!tone&&!explicitStyle&&!explicitHero&&(!businessAware||design.advancedStyle!=='showcase')){result.hero='inherit';result.type='inherit'}
 if(hasGraphicExclusion)result.motif='none';
 // Never substitute a preset for an explicitly selected color scheme.
 if(theme||declarations.colors.test(source)||/\b(?:colou?rs?|palette|ngjyr\w*|couleurs?|theme|tema)\b/.test(scope)||/#[a-f0-9]{6}\b/.test(scope))result.palette=null;
 if(design.layout==='split'||design.layout==='stack')result.cards='inherit';
 // A recognized compound mood uses the full composition, not a random
 // diversity reservation. Keep the existing business motif and palette.
 if(concept){for(const k of ['hero','type','cards','nav'])result[k]=concept[k];if(result.motif==='none')result.motif=base.motif==='none'?'frames':base.motif;result.concept=concept.id}
 result.goal=goal;
 if(newBusiness)result.rhythm=!concept&&!explicitStyle&&!tone&&!explicitHero&&!explicitType&&design.layout!=='split'&&design.layout!=='stack';
 if(design.motion===true&&newBusiness)result.motion=true;
 result.actions=!/\b(?:no|without|avoid|mos|pa|sans|pas de)\s+(?:hero\s+)?(?:buttons?|cta|butona?\w*|boutons?)\b/.test(scope);
 // The diversity planner is opt-in at the trusted production generation boundary.
 // Ambiguous or explicitly specified visual choices are never randomized.
 if(diversityEligibility){
  const explicitVisual=!!(concept||explicitStyle||natural.style||explicitHero||explicitType||tone||design.layout==='stack'||design.layout==='split'||result.motif==='none'||result.hero==='inherit'||result.type==='inherit'||result.cards==='inherit'||result.nav==='inherit'||visualAnalysis.confidence==='ambiguous'||/\b(?:font|typograph\w*|tipograf\w*|police|layout|kompozim\w*|mise en page|two columns|dy kolona|deux colonnes|centered|centred|full.screen|monospace|serif|minimal\w*|cinematic|cinematique|kinematograf\w*|editorial\w*)\b/.test(scope));
  Object.defineProperty(result,'diversityEligible',{value:!!id&&!explicitVisual&&!!diversityFamily(id),enumerable:false});
 }
 return result;
}
export function creativeClasses(p){
 if(!p||!(creativeDirections.includes(p.id)||p.id==='custom-positioning')||Object.entries(axes).some(([k,v])=>!v.includes(p[k]))||!(p.palette===null||extraPalettes.includes(p.palette))||typeof p.actions!=='boolean'||(p.rhythm!==undefined&&typeof p.rhythm!=='boolean')||(p.motion!==undefined&&typeof p.motion!=='boolean')||!(p.goal===null||Object.hasOwn(goals,p.goal)))throw TypeError('Invalid creative direction');
 return 'xs-creative xs-creative-identity-'+p.id+' '+Object.keys(axes).map(k=>'xs-creative-'+k+'-'+p[k]).join(' ')+(p.rhythm===true?' xs-creative-rhythm':'')+(p.motion===true?' xs-creative-motion':'');
}
const priority=['services','products','projects','gallery','menu','rooms','courses','exhibitions','tickets','appointments','reservations','contact','about'];
// Add a real hero structure to a generic reviewed page, preserving copy and
// existing sections. Hero links are only existing reviewed routes.
export function markCreativePage(html,path,pages,p){
 const role=pageRole(pages.find(page=>page.path===path)??{path,title:''});
 const classes=creativeClasses(p)+(p.rhythm===true&&role?' xs-creative-page-'+role.toLowerCase():'');
 let next=html.replace(/<body(?: class="([^"]*)")?([^>]*)>/i,(_,old,rest)=>'<body class="'+[old,classes].filter(Boolean).join(' ')+'"'+rest+'>');
 if(!p.actions)next=next.replace(/<div class="xs-hero-actions">[\s\S]*?<\/div>/g,'');
 if(path!=='index.html'||next.includes('xs-hero-copy')||next.includes('xs-flex-hero-copy')||!next.includes('data-section-kind="hero"'))return next;
 const available=pages.filter(page=>page.path!==path);
 const linked=[...new Set([...creativeActionRoles(p),...priority])].map(r=>available.find(page=>pageRole(page)===r)).filter(Boolean).slice(0,2);
 const actions=p.actions===false?'':linked.length?'<div class="xs-hero-actions">'+linked.map((page,i)=>'<a class="xs-hero-link'+(i?' xs-hero-secondary':'')+'" href="'+esc(posix.relative(posix.dirname(path),page.path))+'">'+esc(page.title)+'</a>').join('')+'</div>':'';
 next=next.replace(/(<section\b[^>]*data-section-kind="hero"[^>]*>)([\s\S]*?)(<\/section>)/,(_,start,body,end)=>start+'<div class="xs-hero-copy">'+body+actions+'</div><div class="xs-hero-art" aria-hidden="true"><span></span><span></span><span></span></div>'+end);
 return next;
}
const common=String.raw`
/* XSUS creative direction: composable site-wide presentation */
body.xs-creative{--creative-space:clamp(1.25rem,4vw,3.8rem);--creative-title:system-ui,sans-serif;--creative-weight:760;--creative-radius:1rem}
body.xs-creative-type-serif{--creative-title:Georgia,'Times New Roman',serif;--creative-weight:500;--creative-radius:.2rem}
body.xs-creative-type-round{--creative-title:ui-rounded,system-ui,sans-serif;--creative-weight:700;--creative-radius:1.75rem}
body.xs-creative-type-mono{--creative-title:ui-monospace,monospace;--creative-weight:650;--creative-radius:.35rem}
body.xs-creative-type-sans{--creative-title:system-ui,sans-serif;--creative-weight:800;--creative-radius:.65rem}
body.xs-creative[class*="xs-creative-identity-"][class*="xs-creative-type-"]:not(.xs-creative-type-inherit) :is(main h1,main h2,main h3,header>strong){font-family:var(--creative-title);font-weight:var(--creative-weight);letter-spacing:-.035em;overflow-wrap:anywhere}
body.xs-creative>header{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:1rem;padding:1rem clamp(1rem,4vw,4rem);background:var(--bg)}
body.xs-creative>header strong{min-width:0;max-width:100%;overflow-wrap:anywhere}
body.xs-creative>header nav a{min-height:44px;display:inline-flex;align-items:center}
body.xs-creative-nav-masthead>header{display:flex;flex-direction:column;justify-content:center;text-align:center;align-items:center;gap:.45rem;padding-block:clamp(1rem,2vw,2rem);border-bottom:1px solid var(--accent)}
body.xs-creative-nav-masthead>header strong{font-size:clamp(1.2rem,2.4vw,2.1rem);max-width:100%}
body.xs-creative-nav-masthead>header nav{justify-content:center;flex-wrap:wrap}
body.xs-creative-nav-compact>header{padding-block:.65rem;gap:.8rem;border-bottom:1px solid color-mix(in srgb,var(--accent) 45%,var(--surface))}
body.xs-creative .xs-hero-actions,body.xs-creative .xs-brief-actions{display:flex;flex-wrap:wrap;gap:.75rem}
body.xs-creative .xs-hero-link{display:inline-flex;align-items:center;justify-content:center;padding:.7rem 1.15rem;border:1px solid var(--accent);background:var(--accent);color:var(--bg);font-weight:700;line-height:1.3}
body.xs-creative .xs-hero-secondary{background:transparent;color:var(--accent)}
body.xs-creative :is(.xs-hero-link,.xs-brief-button){border-radius:var(--creative-radius);min-height:44px;text-decoration:none;overflow-wrap:anywhere}
body.xs-creative :is(.xs-hero-link,.xs-brief-button):hover{text-decoration:underline}
body.xs-creative main>section:is([data-section-kind=hero],.xs-brief-hero):has(:is(.xs-hero-art,.xs-brief-art)){position:relative;isolation:isolate;overflow:hidden;min-width:0}
body.xs-creative :is(.xs-hero-copy,.xs-flex-hero-copy){min-width:0;position:relative;z-index:1}
body.xs-creative :is(.xs-hero-copy,.xs-flex-hero-copy) h2{overflow-wrap:anywhere;line-height:1.04}
body.xs-creative[class*="xs-creative-identity-"]:not(.xs-creative-hero-inherit) :is(.xs-hero-copy,.xs-flex-hero-copy) h2{font-size:clamp(2.5rem,5.5vw,5.2rem);margin-block:0 1.15rem;max-width:19ch}
body.xs-creative :is(.xs-hero-art,.xs-brief-art){min-width:0;overflow:hidden;isolation:isolate}
body.xs-creative :is(.xs-hero-art,.xs-brief-art) .xs-owner-cover{position:absolute;inset:0;margin:0;max-width:100%;height:100%;border-radius:inherit}
body.xs-creative :is(.xs-hero-art,.xs-brief-art) .xs-owner-cover img{display:block;width:100%;height:100%;max-height:none;object-fit:cover}
body.xs-creative :is(.xs-hero-art,.xs-brief-art):has(.xs-owner-cover) span{display:none}
body.xs-creative :is(.xs-hero-art,.xs-brief-art):not(:has(.xs-owner-cover)) span{display:block;position:absolute;border:1px solid var(--accent)}
body.xs-creative[class*="xs-creative-identity-"]:is(.xs-creative-hero-split-left,.xs-creative-hero-split-right) main>section:is([data-section-kind=hero],.xs-brief-hero):has(:is(.xs-hero-art,.xs-brief-art)){display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,.95fr);align-items:center;justify-items:stretch;text-align:left;gap:var(--creative-space);padding:var(--creative-space);width:100%;max-width:1320px;margin-inline:auto;min-height:clamp(23rem,42vw,39rem);border-radius:var(--creative-radius);background:var(--surface);border:1px solid color-mix(in srgb,var(--accent) 24%,var(--surface))}
body.xs-creative[class*="xs-creative-identity-"]:is(.xs-creative-hero-split-left,.xs-creative-hero-split-right) :is(.xs-hero-art,.xs-brief-art){display:block;position:relative;inset:auto;opacity:1;z-index:0;aspect-ratio:4/5;width:100%;max-height:34rem;border-radius:var(--creative-radius);grid-column:2;grid-row:1}
body.xs-creative[class*="xs-creative-identity-"]:is(.xs-creative-hero-split-left,.xs-creative-hero-split-right) :is(.xs-hero-copy,.xs-flex-hero-copy){grid-column:1;grid-row:1}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-hero-split-left :is(.xs-hero-art,.xs-brief-art){grid-column:1}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-hero-split-left :is(.xs-hero-copy,.xs-flex-hero-copy){grid-column:2}
@media(min-width:761px){
 body.xs-creative[class*="xs-creative-identity-"].xs-creative-hero-split-left:not([class*="xs-redesign-layout-"]):not(.xs-creative-motif-none) main>section:is([data-section-kind=hero],.xs-brief-hero):has(:is(.xs-hero-art,.xs-brief-art)) :is(.xs-hero-art,.xs-brief-art){grid-column:1;grid-row:1}
 body.xs-creative[class*="xs-creative-identity-"].xs-creative-hero-split-left:not([class*="xs-redesign-layout-"]):not(.xs-creative-motif-none) main>section:is([data-section-kind=hero],.xs-brief-hero):has(:is(.xs-hero-art,.xs-brief-art)) :is(.xs-hero-copy,.xs-flex-hero-copy){grid-column:2;grid-row:1}
}

body.xs-creative[class*="xs-creative-identity-"]:is(.xs-creative-hero-split-left,.xs-creative-hero-split-right) :is(.xs-hero-art,.xs-brief-art):after{display:none}
body.xs-creative[class*="xs-creative-identity-"]:is(.xs-creative-hero-split-left,.xs-creative-hero-split-right) :is(.xs-hero-actions,.xs-brief-actions){justify-content:flex-start}
body.xs-creative[class*="xs-creative-identity-"]:is(.xs-creative-hero-poster,.xs-creative-hero-feature-strip) main>section:is([data-section-kind=hero],.xs-brief-hero):has(:is(.xs-hero-art,.xs-brief-art)){display:grid;grid-template-columns:minmax(0,1fr);align-items:center;justify-items:center;text-align:center;width:100%;max-width:1320px;min-height:clamp(29rem,51vw,48rem);padding:clamp(2rem,8vw,7rem);border-radius:0;border:1px solid var(--accent);background:var(--surface)}
body.xs-creative[class*="xs-creative-identity-"]:is(.xs-creative-hero-poster,.xs-creative-hero-feature-strip) :is(.xs-hero-art,.xs-brief-art){display:block;position:absolute;inset:0;opacity:.24;z-index:0;width:100%;max-height:none;height:100%;aspect-ratio:auto;border-radius:0;border:0}
body.xs-creative[class*="xs-creative-identity-"]:is(.xs-creative-hero-poster,.xs-creative-hero-feature-strip) :is(.xs-hero-art,.xs-brief-art):after{content:'';position:absolute;inset:0;background:linear-gradient(90deg,var(--surface),transparent 30%,transparent 70%,var(--surface));pointer-events:none}
body.xs-creative[class*="xs-creative-identity-"]:is(.xs-creative-hero-poster,.xs-creative-hero-feature-strip) :is(.xs-hero-copy,.xs-flex-hero-copy){grid-row:1;grid-column:1;max-width:64rem;width:100%}
body.xs-creative[class*="xs-creative-identity-"]:is(.xs-creative-hero-poster,.xs-creative-hero-feature-strip) :is(.xs-hero-copy,.xs-flex-hero-copy) h2{font-size:clamp(2.8rem,8vw,7rem);max-width:16ch;margin-inline:auto}
body.xs-creative[class*="xs-creative-identity-"]:is(.xs-creative-hero-poster,.xs-creative-hero-feature-strip) :is(.xs-hero-copy,.xs-flex-hero-copy) p{max-width:56ch;margin-inline:auto}
body.xs-creative[class*="xs-creative-identity-"]:is(.xs-creative-hero-poster,.xs-creative-hero-feature-strip) :is(.xs-hero-actions,.xs-brief-actions){justify-content:center}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-hero-feature-strip main>section:is([data-section-kind=hero],.xs-brief-hero):has(:is(.xs-hero-art,.xs-brief-art)){min-height:clamp(20rem,31vw,30rem);justify-items:start;text-align:left;border:0;border-block:6px solid var(--accent);padding-block:clamp(2rem,5vw,4rem)}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-hero-feature-strip :is(.xs-hero-copy,.xs-flex-hero-copy) h2{font-size:clamp(2.6rem,6.6vw,5.8rem);margin-inline:0;max-width:20ch}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-hero-feature-strip :is(.xs-hero-copy,.xs-flex-hero-copy) p{margin-inline:0}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-hero-feature-strip :is(.xs-hero-actions,.xs-brief-actions){justify-content:flex-start}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-hero-compact main>section:is([data-section-kind=hero],.xs-brief-hero):has(:is(.xs-hero-art,.xs-brief-art)){display:grid;grid-template-columns:minmax(0,1fr);min-height:0;max-width:1080px;padding:clamp(1.5rem,4vw,3.5rem);border:0;border-block:1px solid var(--accent);border-radius:0;background:transparent;text-align:left;justify-items:start}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-hero-compact :is(.xs-hero-art,.xs-brief-art){display:none}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-hero-compact :is(.xs-hero-art,.xs-brief-art):has(.xs-owner-cover){display:block;position:relative;inset:auto;opacity:1;max-height:19rem;width:100%;aspect-ratio:16/7}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-hero-compact :is(.xs-hero-copy,.xs-flex-hero-copy){grid-column:1;grid-row:auto}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-hero-compact :is(.xs-hero-copy,.xs-flex-hero-copy) h2{font-size:clamp(2.2rem,5vw,4.2rem);max-width:24ch}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-motif-none :is(.xs-hero-art,.xs-brief-art):not(:has(.xs-owner-cover)){display:none}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-motif-none main>section:is([data-section-kind=hero],.xs-brief-hero):not(:has(.xs-owner-cover)){grid-template-columns:minmax(0,1fr)}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-motif-none main>section:is([data-section-kind=hero],.xs-brief-hero):not(:has(.xs-owner-cover)) :is(.xs-hero-copy,.xs-flex-hero-copy){grid-column:1}
body.xs-creative main>section:not([data-section-kind=hero]):not(.xs-brief-hero):not(.xsus-public-form){min-width:0}
body.xs-creative-cards-lines main>section:not(.xs-flex-stack,.xs-flex-split,.xs-flex-grid) :is(.items:not([class*="xs-ve-layout-"]),.xs-flex-cards){display:grid;grid-template-columns:minmax(0,1fr);gap:0}
body.xs-creative-cards-lines main>section:not(.xs-flex-stack,.xs-flex-split,.xs-flex-grid) :is(.items:not([class*="xs-ve-layout-"]),.xs-flex-cards)>article{background:transparent;border:0;border-bottom:1px solid color-mix(in srgb,var(--accent) 40%,var(--surface));border-radius:0;padding:1.25rem 0;box-shadow:none}
body.xs-creative-cards-lines main>section:not(.xs-flex-stack,.xs-flex-split,.xs-flex-grid) :is(.items:not([class*="xs-ve-layout-"]),.xs-flex-cards)>article h3{margin:0}
body.xs-creative-cards-tiles main>section:not(.xs-flex-stack,.xs-flex-split,.xs-flex-grid):not([data-section-kind=faq]) :is(.items:not([class*="xs-ve-layout-"]),.xs-flex-cards){display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,16rem),1fr));gap:clamp(.65rem,2vw,1.4rem)}
body.xs-creative-cards-tiles main>section:not(.xs-flex-stack,.xs-flex-split,.xs-flex-grid) :is(.items:not([class*="xs-ve-layout-"]),.xs-flex-cards)>article{padding:clamp(1rem,3vw,2rem);border-radius:var(--creative-radius);border:1px solid color-mix(in srgb,var(--accent) 25%,var(--surface));background:color-mix(in srgb,var(--accent) 5%,var(--surface))}
body.xs-creative-cards-editorial main>section:not(.xs-flex-stack,.xs-flex-split,.xs-flex-grid):not([data-section-kind=faq]) :is(.items:not([class*="xs-ve-layout-"]),.xs-flex-cards){display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:clamp(1rem,3vw,2.5rem)}
body.xs-creative-cards-editorial main>section:not(.xs-flex-stack,.xs-flex-split,.xs-flex-grid) :is(.items:not([class*="xs-ve-layout-"]),.xs-flex-cards)>article{border:0;border-top:1px solid var(--accent);border-radius:0;padding:1.4rem 0;background:transparent;box-shadow:none}
@media(min-width:900px){
 body.xs-creative-cards-editorial main>section:not(.xs-flex-stack,.xs-flex-split,.xs-flex-grid) :is(.items:not([class*="xs-ve-layout-"]),.xs-flex-cards):has(>article:nth-child(3))>article:nth-child(3n+1){grid-column:1/-1}
 body.xs-creative-cards-editorial main>section:not(.xs-flex-stack,.xs-flex-split,.xs-flex-grid) :is(.items:not([class*="xs-ve-layout-"]),.xs-flex-cards):has(>article:nth-child(3))>article:nth-child(3n+1) h3{font-size:clamp(1.6rem,3vw,2.5rem)}
 body.xs-creative-cards-lines main>section:not(.xs-flex-stack,.xs-flex-split,.xs-flex-grid) :is(.items:not([class*="xs-ve-layout-"]),.xs-flex-cards)>article{display:grid;grid-template-columns:minmax(0,.7fr) minmax(0,1.3fr);gap:1rem;align-items:start}
}
@media(max-width:760px){
 body.xs-creative-nav-masthead>header{padding:.75rem 1rem}
 body.xs-creative[class*="xs-creative-identity-"]:is(.xs-creative-hero-split-left,.xs-creative-hero-split-right) main>section:is([data-section-kind=hero],.xs-brief-hero):has(:is(.xs-hero-art,.xs-brief-art)){grid-template-columns:minmax(0,1fr);min-height:0;padding:1.5rem 1rem;gap:1.4rem}
 body.xs-creative[class*="xs-creative-identity-"]:is(.xs-creative-hero-split-left,.xs-creative-hero-split-right) :is(.xs-hero-copy,.xs-flex-hero-copy),body.xs-creative[class*="xs-creative-identity-"]:is(.xs-creative-hero-split-left,.xs-creative-hero-split-right) :is(.xs-hero-art,.xs-brief-art){grid-column:1;grid-row:auto}
 body.xs-creative[class*="xs-creative-identity-"]:is(.xs-creative-hero-split-left,.xs-creative-hero-split-right) :is(.xs-hero-art,.xs-brief-art){aspect-ratio:16/10;max-height:17rem}
 body.xs-creative[class*="xs-creative-identity-"]:not(.xs-creative-hero-inherit) :is(.xs-hero-copy,.xs-flex-hero-copy) h2{font-size:clamp(2.1rem,8vw,3rem)}
 body.xs-creative[class*="xs-creative-identity-"]:is(.xs-creative-hero-poster,.xs-creative-hero-feature-strip) main>section:is([data-section-kind=hero],.xs-brief-hero):has(:is(.xs-hero-art,.xs-brief-art)){padding:2rem 1rem;min-height:22rem}
 body.xs-creative-cards-editorial main>section:not(.xs-flex-stack,.xs-flex-split,.xs-flex-grid) :is(.items:not([class*="xs-ve-layout-"]),.xs-flex-cards){grid-template-columns:minmax(0,1fr)}
}
`;
const motifs=String.raw`
/* Original graphics, not photographs or invented locations/products. */
body.xs-creative[class*="xs-creative-identity-"].xs-creative-motif-orbital :is(.xs-hero-art,.xs-brief-art):not(:has(.xs-owner-cover)){background:radial-gradient(ellipse at 75% 40%,color-mix(in srgb,var(--accent) 24%,var(--surface)),transparent 55%),var(--bg)}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-motif-orbital :is(.xs-hero-art,.xs-brief-art):not(:has(.xs-owner-cover)) span{display:block;inset:12% 20%;width:auto;height:auto;left:20%;top:12%;border-radius:50%;transform:rotate(-25deg);background:transparent}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-motif-orbital :is(.xs-hero-art,.xs-brief-art):not(:has(.xs-owner-cover)) span:nth-child(2){inset:20% 27%;transform:rotate(25deg)}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-motif-orbital :is(.xs-hero-art,.xs-brief-art):not(:has(.xs-owner-cover)) span:nth-child(3){inset:30% 36%;background:color-mix(in srgb,var(--accent) 28%,var(--surface))}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-motif-arches :is(.xs-hero-art,.xs-brief-art):not(:has(.xs-owner-cover)){background:color-mix(in srgb,var(--accent) 12%,var(--surface))}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-motif-arches :is(.xs-hero-art,.xs-brief-art):not(:has(.xs-owner-cover)) span{display:block;width:38%;height:72%;inset:auto 10% 12% auto;border-radius:8rem 8rem 1rem 1rem;background:color-mix(in srgb,var(--accent) 18%,var(--surface));transform:none}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-motif-arches :is(.xs-hero-art,.xs-brief-art):not(:has(.xs-owner-cover)) span:nth-child(2){right:32%;height:60%;background:var(--surface)}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-motif-arches :is(.xs-hero-art,.xs-brief-art):not(:has(.xs-owner-cover)) span:nth-child(3){right:54%;height:45%;background:color-mix(in srgb,var(--accent) 32%,var(--surface))}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-motif-frames :is(.xs-hero-art,.xs-brief-art):not(:has(.xs-owner-cover)){background:linear-gradient(140deg,var(--surface),color-mix(in srgb,var(--accent) 20%,var(--surface)))}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-motif-frames :is(.xs-hero-art,.xs-brief-art):not(:has(.xs-owner-cover)) span{inset:15%;width:auto;height:auto;border-radius:0;transform:rotate(-10deg);background:transparent}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-motif-frames :is(.xs-hero-art,.xs-brief-art):not(:has(.xs-owner-cover)) span:nth-child(2){inset:22%;transform:rotate(12deg)}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-motif-frames :is(.xs-hero-art,.xs-brief-art):not(:has(.xs-owner-cover)) span:nth-child(3){inset:31%;transform:none;background:color-mix(in srgb,var(--accent) 18%,var(--surface))}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-motif-circuit :is(.xs-hero-art,.xs-brief-art):not(:has(.xs-owner-cover)){background:linear-gradient(90deg,color-mix(in srgb,var(--accent) 14%,transparent) 1px,transparent 1px),linear-gradient(color-mix(in srgb,var(--accent) 14%,transparent) 1px,transparent 1px),var(--bg);background-size:2rem 2rem;border:1px solid color-mix(in srgb,var(--accent) 52%,transparent)}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-motif-circuit :is(.xs-hero-art,.xs-brief-art):not(:has(.xs-owner-cover)) span{width:74%;height:22%;inset:15% 13% auto;border-radius:.65rem;background:color-mix(in srgb,var(--accent) 13%,var(--surface));transform:none;box-shadow:0 10px 24px #00000015}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-motif-circuit :is(.xs-hero-art,.xs-brief-art):not(:has(.xs-owner-cover)) span:nth-child(2){top:40%;width:57%;left:29%}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-motif-circuit :is(.xs-hero-art,.xs-brief-art):not(:has(.xs-owner-cover)) span:nth-child(3){top:65%;width:65%;left:13%}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-motif-structure :is(.xs-hero-art,.xs-brief-art):not(:has(.xs-owner-cover)){background:repeating-linear-gradient(135deg,transparent 0 20px,color-mix(in srgb,var(--accent) 10%,transparent) 20px 21px),var(--surface)}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-motif-structure :is(.xs-hero-art,.xs-brief-art):not(:has(.xs-owner-cover)) span{inset:12% 56% 12% 12%;width:auto;height:auto;border-radius:0;transform:none;background:color-mix(in srgb,var(--accent) 10%,var(--surface))}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-motif-structure :is(.xs-hero-art,.xs-brief-art):not(:has(.xs-owner-cover)) span:nth-child(2){inset:24% 34% 12% 44%}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-motif-structure :is(.xs-hero-art,.xs-brief-art):not(:has(.xs-owner-cover)) span:nth-child(3){inset:36% 12% 12% 66%}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-motif-momentum :is(.xs-hero-art,.xs-brief-art):not(:has(.xs-owner-cover)){background:repeating-linear-gradient(-30deg,color-mix(in srgb,var(--accent) 12%,var(--bg)) 0 4rem,var(--bg) 4rem 7rem)}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-motif-momentum :is(.xs-hero-art,.xs-brief-art):not(:has(.xs-owner-cover)) span{inset:15% -15% 15% 35%;height:auto;width:auto;border-width:2px;transform:skewX(-25deg);border-radius:0;background:transparent}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-motif-momentum :is(.xs-hero-art,.xs-brief-art):not(:has(.xs-owner-cover)) span:nth-child(2){inset:25% -5% 25% 45%}
body.xs-creative[class*="xs-creative-identity-"].xs-creative-motif-momentum :is(.xs-hero-art,.xs-brief-art):not(:has(.xs-owner-cover)) span:nth-child(3){inset:35% 5% 35% 55%;background:color-mix(in srgb,var(--accent) 25%,var(--surface))}
`;
export function creativeCss(p){creativeClasses(p);if(originalHeroes.includes(p.hero))return originalCreativeBaseCss;return common+motifs+(businessRhythmIds.has(p.id)||newHeroLayouts.includes(p.hero)||newMotifs.includes(p.motif)?creativeLayoutsCss:'')+(restaurantVisualDirections.includes(p.id)?restaurantVisualCss:'')}

// An explicit later style edit replaces presentation axes, never the owner's content.
export function applyCreativeComposition(files,style){
 const mapping={balanced:{hero:'split-right',type:'sans',cards:'tiles',nav:'compact'},minimal:tones.minimal,editorial:tones.editorial,showcase:tones.bold,elegant:tones.elegant};
 if(!Object.hasOwn(mapping,style))throw TypeError('Invalid creative composition');const selected=mapping[style];
 for(const path of Object.keys(files).filter(p=>p.endsWith('.html'))){files[path]=clearRedesignAxes(files[path],['layout','type','cards','nav']).replace(/<body class="([^"]*)"([^>]*)>/i,(original,raw,rest)=>{const classes=raw.split(/\s+/);if(!classes.includes('xs-creative'))return original;const next=classes.filter(c=>c!=='xs-creative-rhythm').map(c=>{const key=['hero','type','cards','nav'].find(k=>c.startsWith('xs-creative-'+k+'-'));return key?'xs-creative-'+key+'-'+selected[key]:c});return '<body class="'+next.join(' ')+'"'+rest+'>'})}
}
