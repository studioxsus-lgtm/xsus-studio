// Content-driven layout synthesis. The input is the already reviewed, grounded
// page model, never arbitrary HTML/CSS and never an external model. Independent
// choices are made for each section; no routes, text or functionality are added.
// Existing explicit layouts, typography, palette and owner media take priority.
import {clearComponentPresentation} from './component-visual-marker.mjs';
import {clearTypographyPresentation} from './typography-intelligence.mjs';
import {clearDynamicLayout} from './dynamic-layout.mjs';
import {naturalCreativeIntent} from './natural-intent.mjs';
import {pageRole} from './content-grounding.mjs';
const fold=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const variants=['reading','split-reading','lead-grid','equal-grid','index-grid','question-list','action-band','hero-reading','hero-explore','hero-action'];
const scopeBoundary=/^\s*(?:website structure|website sections|sections|pages|website pages|seksionet|struktura(?: e website-it)?|faqet(?: e website-it)?|structure du site|sections du site|pages du site)\s*:/im;
const safeScope=prompt=>fold(prompt).split(scopeBoundary)[0].slice(0,1200).replace(/"[^"]*"|“[^”]*”|«[^»]*»/gu,' ');
const field=(scope,pattern)=>scope.match(new RegExp('^\\s*'+pattern+'\\s*:\\s*([^\\n]+)','im'))?.[1]??'';
function anyPositive(value,re){
 return [...value.matchAll(new RegExp(re.source,'gu'))].some(m=>!/\b(?:not|no|without|avoid|mos|jo|pa|nuk|sans|pas de|eviter)\s+(?:[\w'-]+\s+){0,3}$/u.test(value.slice(Math.max(0,m.index-55),m.index)));
}
const signals={
 research:/\b(?:research(?:ers?)?|scholars?|academics?|archivists?|studiues\w*|kerkues\w*|akademik\w*|arkivist\w*|chercheurs?|universitaires?|archivistes?)\b/,
 exploration:/\b(?:families|family|children|visitors?|tourists?|familj\w*|femij\w*|vizitor\w*|turist\w*|familles?|enfants?|visiteurs?|touristes?)\b/,
 action:/\b(?:customers?|clients?|buyers?|shoppers?|patients?|klient\w*|bleres\w*|pacient\w*|acheteurs?|patients?)\b/
};
const goals={
 research:/\b(?:read|study|research|explore archives?|lexoj\w*|studioj\w*|kerkoj\w*|arkiv\w*|lire|etudier|consulter les archives|recherche)\b/,
 exploration:/\b(?:discover|explore|browse|learn|zbuloj\w*|eksploroj\w*|mesoj\w*|decouvrir|explorer|parcourir|apprendre)\b/,
 action:/\b(?:book|reserve|reservations?|contact|order|buy|request|rezerv\w*|kontaktoj\w*|porosit\w*|blej\w*|reserver|contacter|commander|acheter|demander)\b/
};
function exactlyOne(value,rules){const hits=Object.entries(rules).filter(([,re])=>anyPositive(value,re)).map(([k])=>k);return hits.length===1?hits[0]:null}
function intent(prompt){
 const scope=safeScope(prompt),natural=naturalCreativeIntent(prompt);
 const audience=field(scope,'(?:audience|target audience|public|audienca|publiku|public cible)')||natural.audience;
 const goal=field(scope,'(?:primary goal|main goal|objective|qellimi kryesor|objektivi kryesor|objectif principal)')||natural.goal;
 const a=exactlyOne(audience,signals),g=exactlyOne(goal,goals);
 return {audience:a,goal:g,mode:g??a??null,
 // Do not change the hero where the author specified a style, hero composition
 // or full-screen requirement. The existing art-direction compiler owns those.
 heroLocked:/\b(?:hero layout|hero composition|kompozimi i kreut|mise en page du hero|full[- ]screen|plein ecran|ekran i plote|cinematic|cinematograf\w*|cinematographique|design style|style de design|stili i dizajnit|typography|tipografia|typographie)\b/.test(scope)||!!natural.style||/\b(?:two columns|dy kolona|deux colonnes|centered hero|hero centered|hero ne qender|hero centre|compact hero|hero compact)\b/.test(scope)};
}
const catalogRoles=new Set(['catalog','products','menu','rooms','pricing','prices','tickets','ticketSales']);
const actionRoles=new Set(['booking','reservations','contact','appointments','support','delivery','admissions']);
const narrativeRoles=new Set(['about','mission','projects','exhibitions','gallery','announcements']);
const kindOf=s=>s.kind??s.type??(s.role==='hero'?'hero':s.role==='faq'||s.role==='event'||s.role==='mission'?'faq':s.role==='support'?'cta':'features');
function choose(s,p,i,mode,design,lockedHero){
 const role=s.role&&s.role!=='custom'?s.role:pageRole({path:'section.html',title:s.title})??pageRole(p),kind=kindOf(s),items=Array.isArray(s.items)?s.items:[],count=items.length;
 const words=String(Array.isArray(s.body)?s.body.join(' '):s.body??s.text??'').trim().split(/\s+/).filter(Boolean).length;
 const itemLengths=items.map(x=>String(x.body??'').length);
 const long=itemLengths.some(n=>n>220),unequal=count>=3&&Math.max(...itemLengths)-Math.min(...itemLengths)>=100;
 if(s.layout||s.feature||role==='gallery'&&s.role==='gallery')return null;
 if(['split','stack'].includes(design.layout)&&(!mode||count))return null;
 if(kind==='hero'){
  if(p.path!=='index.html'||lockedHero||!mode)return null;
  return {research:'hero-reading',exploration:'hero-explore',action:'hero-action'}[mode]??null;
 }
 if(kind==='faq')return 'question-list';
 if(kind==='cta'||actionRoles.has(role))return count?'equal-grid':'action-band';
 if(count){
  // Diverse presentation owns ordinary short static cards. Keep long,
  // unequal, research and functional panels under the established policy.
  if(design.visualCardsLocked&&!long&&!unequal&&mode!=='research'&&count>1)return null;
  if(catalogRoles.has(role))return long?'index-grid':'equal-grid';
  if(mode==='research'||long)return 'index-grid';
  if(count===1)return 'reading';
  if(count>=3&&(mode==='exploration'||unequal||narrativeRoles.has(role)))return 'lead-grid';
  return 'equal-grid';
 }
 if(words>=45)return 'split-reading';
 if(words>0)return 'reading';
 return null;
}
export function planOriginalComposition(prompt,pages,design={},flexible=null){
 if(typeof prompt!=='string'||!Array.isArray(pages))throw TypeError('Invalid original composition');
 const {mode,heroLocked}=intent(prompt);
 const source=flexible?.pages??pages;
 // A flexible brief already replaces the reviewed generic page layout. Its
 // explicit per-section layout remains authoritative; a global layout request
 // is still respected, but a generic core default does not disable synthesis.
 const globalLayout=/^\s*(?:layout|kompozimi|mise en page)\s*:\s*(?:split|stack|grid|two columns|one column|dy kolona|nje kolone|deux colonnes|une colonne)\b/m.test(safeScope(prompt));
 const sectionDesign=flexible?{...design,layout:undefined}:design;
 const result=Object.create(null);
 if(globalLayout)return {version:1,pages:result};
 for(const p of source){
  const sections=p.sections.map((s,i)=>choose(s,p,i,mode,sectionDesign,heroLocked||design.visualHeroLocked===true));
  if(sections.some(Boolean))result[p.path]=sections;
 }
 return {version:1,pages:result};
}
// Only modify generated section opening tags with a matching reviewed index.
// No wrappers or reordering: editor targets, ARIA, anchor ids and publication
// feature markers remain byte-identical apart from our class tokens.
export function applyOriginalComposition(html,path,plan){
 if(!plan||plan.version!==1||!Object.hasOwn(plan.pages,path))return html;
 const sections=plan.pages[path];if(!Array.isArray(sections)||sections.some(x=>x!==null&&!variants.includes(x)))throw TypeError('Invalid original section layout');
 let index=0;
 const next=html.replace(/<main>([\s\S]*?)<\/main>/i,(_,main)=>'<main>'+main.replace(/<section\b[^>]*>/gi,tag=>{
  const variant=sections[index++];if(!variant||/\bxs-flex-(?:stack|split|grid)\b|\bdata-xs-feature=/.test(tag))return tag;
  const token='xs-original-'+variant;
  return /\bclass="/.test(tag)?tag.replace(/\bclass="([^"]*)"/,(_,value)=>'class="'+value+' '+token+'"'):tag.replace(/>$/,' class="'+token+'">');
 })+'</main>');
 if(index!==sections.length)throw Error('Original composition does not match generated page');
 return next;
}
export function clearOriginalComposition(files){
 for(const path of Object.keys(files).filter(p=>p.endsWith('.html'))){
  files[path]=clearComponentPresentation(clearTypographyPresentation(clearDynamicLayout(files[path]))).replace(/\bclass="([^"]*)"/g,(tag,classes)=>{const tokens=classes.split(/\s+/);const rest=tokens.filter(c=>!variants.some(v=>c==='xs-original-'+v)&&!/^xs-v156-(?:rhythm|hero|story|feature|focus|w(?:8|9|10|11|12)|s[2-6]|r[4-8]|p[3-7])$/.test(c)&&!/^xs-v167-(?:lead|note-a|note-b|width-[5-8])$/.test(c)&&!/^xs-v192-(?:compact|reading|intro|span-[5-9]|art-left|art-right|art-wide)$/.test(c)&&!/^xs-v134-(?:canvas|grid|span-(?:[3-9]|1[0-2]))$/.test(c));return tokens.length===rest.length?tag:rest.length?'class="'+rest.join(' ')+'"':''});
 }
}
// Layout variants are composable across the same reviewed page. Each selector
// is local to the selected section and yields to manual layout/assistant edits.
const section='body main>section[class*="xs-original-"]:not([class*="xs-assistant-scoped"]):not([class*="xs-ve-"]):not(.xs-flex-stack,.xs-flex-split,.xs-flex-grid)';
const cards=':is(.items,.xs-flex-cards):not([class*="xs-ve-layout-"])';
const base=(variant)=>section+'.xs-original-'+variant;
const grid=(variant)=>base(variant)+' > '+cards;
export const originalCompositionCss=`
/* XSUS original composition grammar v1 */
${section}{min-width:0;overflow-wrap:anywhere}
${base('reading')}{max-width:980px;margin-inline:auto;padding:clamp(1.25rem,4vw,3rem);background:transparent;box-shadow:none;border-block-end:1px solid color-mix(in srgb,var(--accent) 25%,var(--surface))}
${base('reading')} > p{max-width:68ch}
${base('action-band')}{background:color-mix(in srgb,var(--accent) 10%,var(--surface));border-inline-start:5px solid var(--accent);padding:clamp(1.25rem,4vw,3rem)}
${base('question-list')} > ${cards}{display:grid;grid-template-columns:minmax(0,1fr);gap:.65rem}
${base('question-list')} details{min-width:0;overflow-wrap:anywhere}
${base('question-list')} summary{min-height:44px;cursor:pointer}
${grid('equal-grid')},${grid('lead-grid')},${grid('index-grid')}{display:grid;grid-template-columns:minmax(0,1fr);gap:clamp(.8rem,2vw,1.6rem)}
${grid('equal-grid')} > article,${grid('lead-grid')} > article,${grid('index-grid')} > article{display:block;grid-column:auto;min-width:0;overflow-wrap:anywhere;padding:clamp(1rem,2.25vw,1.7rem);border:1px solid color-mix(in srgb,var(--accent) 30%,var(--surface));background:var(--surface);box-shadow:none}
${grid('equal-grid')} > article h3,${grid('lead-grid')} > article h3,${grid('index-grid')} > article h3{margin:0 0 .6rem;font-size:clamp(1.17rem,2.1vw,1.6rem)}
${base('hero-reading')},${base('hero-explore')},${base('hero-action')}{scroll-margin-top:1rem}
@media(min-width:761px){
 ${base('split-reading')}{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr);gap:clamp(1rem,3vw,3rem);align-items:start;background:transparent;box-shadow:none;border-block-start:1px solid var(--accent);border-radius:0}
 ${base('split-reading')} > h2{grid-column:1;grid-row:1;margin:0}
 ${base('split-reading')} > :not(h2){grid-column:2;min-width:0}
 ${grid('equal-grid')}{grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr))}
 ${grid('lead-grid')}{grid-template-columns:repeat(2,minmax(0,1fr))}
 ${grid('lead-grid')} > article:first-child{grid-column:1/-1;background:color-mix(in srgb,var(--accent) 10%,var(--surface));border-inline-start:5px solid var(--accent)}
 ${grid('lead-grid')} > article:first-child h3{font-size:clamp(1.7rem,3.8vw,3rem)}
 ${grid('index-grid')} > article{display:grid;grid-template-columns:minmax(0,.75fr) minmax(0,1.25fr);gap:1.2rem;background:transparent;border:0;border-block-start:1px solid var(--accent);border-radius:0}
}
@media(max-width:760px){${base('split-reading')}{display:block}}
/* Hero composition only affects actual existing copy/art. Explicit choices and
   no-art preferences are respected by limiting those selectors to visible art. */
${base('hero-reading')}:is([data-section-kind=hero],.xs-brief-hero){display:block;min-height:0;max-width:1050px;text-align:left;background:transparent;border:0;border-block:1px solid var(--accent);border-radius:0;padding:clamp(1.5rem,5vw,4rem)}
${base('hero-reading')} :is(.xs-hero-art,.xs-brief-art):not(:has(.xs-owner-cover)){display:none}
${base('hero-reading')} :is(.xs-hero-art,.xs-brief-art):has(.xs-owner-cover){display:block;position:relative;inset:auto;opacity:1;width:100%;height:auto;aspect-ratio:16/7;max-height:24rem}
${base('hero-reading')} :is(.xs-hero-copy,.xs-flex-hero-copy){width:100%;max-width:75ch}
${base('hero-reading')} :is(h2,p){margin-inline:0;text-align:left}
${base('hero-reading')} :is(.xs-hero-actions,.xs-brief-actions){justify-content:flex-start}
${base('hero-action')}{min-height:0;border-radius:.5rem;border-inline-start:5px solid var(--accent)}
${base('hero-explore')}{border-radius:clamp(.8rem,3vw,2.5rem);border:1px solid color-mix(in srgb,var(--accent) 45%,var(--surface))}
@media(min-width:761px){
 ${base('hero-explore').replace('body','body:not(.xs-creative-motif-none)')}:has(:is(.xs-hero-art,.xs-brief-art)),${base('hero-action').replace('body','body:not(.xs-creative-motif-none)')}:has(:is(.xs-hero-art,.xs-brief-art)){display:grid;grid-template-columns:minmax(0,1.25fr) minmax(0,.75fr);gap:clamp(1rem,4vw,3rem);align-items:center;text-align:left;justify-items:stretch;min-height:clamp(20rem,38vw,32rem)}
 ${base('hero-explore').replace('body','body:not(.xs-creative-motif-none)')}:has(:is(.xs-hero-art,.xs-brief-art)){grid-template-columns:minmax(0,.9fr) minmax(0,1.1fr);min-height:clamp(23rem,45vw,38rem)}
 ${section}:is(.xs-original-hero-explore,.xs-original-hero-action) :is(.xs-hero-copy,.xs-flex-hero-copy){grid-column:1;grid-row:1;min-width:0;text-align:left}
 ${section.replace('body','body:not(.xs-creative-motif-none)')}:is(.xs-original-hero-explore,.xs-original-hero-action) :is(.xs-hero-art,.xs-brief-art){display:block;grid-column:2;grid-row:1;position:relative;inset:auto;opacity:1;width:100%;height:auto;aspect-ratio:4/3;max-height:28rem}
 ${section}:is(.xs-original-hero-explore,.xs-original-hero-action) :is(.xs-hero-art,.xs-brief-art)::after{display:none}
 ${section}:is(.xs-original-hero-explore,.xs-original-hero-action) :is(h2,p){margin-inline:0;text-align:left}
 ${section}:is(.xs-original-hero-explore,.xs-original-hero-action) :is(.xs-hero-actions,.xs-brief-actions){justify-content:flex-start}
}
`;
