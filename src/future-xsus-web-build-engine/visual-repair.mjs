import {posix} from 'node:path';
import {resolveAssistantPage,validateAssistantFocus} from './assistant-edits.mjs';
import {normalizeNaturalCommand} from './natural-edit-request.mjs';
import {clarificationError} from './requirements-intent.mjs';
import {createSourceEditor} from './source-editor.mjs';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
import {assertCalculatorsPreserved} from './calculation-edits.mjs';
import {assertFiltersPreserved} from './filter-synthesis.mjs';
import {assertComponentsPreserved} from './component-synthesis.mjs';
import {readSeo} from './seo.mjs';
// Safe, bounded corrections for measured layout defects. They never hide
// overflow with overflow:hidden, remove content, change links, or invent data.
// The corrected candidate must then pass the real browser checks.
export const visualRepairCss=String.raw`
/* XSUS verified visual repair v1 */
body.xs-vrepair-overflow.xs-vrepair-overflow{min-width:0!important;max-width:100%!important;box-sizing:border-box!important}
body.xs-vrepair-overflow.xs-vrepair-overflow :is(main,header,footer,section,article,div,figure,img,table,input,textarea,select,nav,button,output){min-width:0!important;max-width:100%!important;box-sizing:border-box!important}
body.xs-vrepair-overflow.xs-vrepair-overflow :is(h1,h2,h3,h4,h5,h6,p,li,td,th,span,summary,label,a,button,output){min-width:0!important;max-width:100%!important;overflow-wrap:anywhere!important;word-break:normal!important}
body.xs-vrepair-overflow.xs-vrepair-overflow img{height:auto;object-fit:contain}
@media(max-width:768px){body.xs-vrepair-overflow.xs-vrepair-overflow :is(main,header,footer){width:auto!important}body.xs-vrepair-overflow.xs-vrepair-overflow :is(.items,.xs-flex-cards,.xs-brief-cards,.xs-choice-options){grid-template-columns:minmax(0,1fr)!important}body.xs-vrepair-overflow.xs-vrepair-overflow :is(.xs-hero-copy,.xs-flex-hero-copy,.xs-hero-art,.xs-brief-art){min-width:0!important;max-width:100%!important}}
body.xs-vrepair-clipping.xs-vrepair-clipping :is(h1,h2,h3,h4,h5,h6,p,li,dt,dd,summary,button,a,label,small,strong,em,td,th,caption,output){height:auto!important;max-height:none!important;white-space:normal!important;overflow:visible!important;text-overflow:clip!important;overflow-wrap:anywhere!important;-webkit-line-clamp:unset!important}
body.xs-vrepair-clipping.xs-vrepair-clipping span:not([aria-hidden=true]):not(.xs-hero-art *):not(.xs-brief-art *){max-height:none!important;white-space:normal!important;overflow:visible!important;text-overflow:clip!important;overflow-wrap:anywhere!important;-webkit-line-clamp:unset!important}
body.xs-vrepair-targets.xs-vrepair-targets :is(button:not([disabled]),summary,header nav a[href],footer nav a[href],a.xs-hero-link,a.xs-brief-button){min-height:44px!important;min-width:44px!important;max-width:100%!important;box-sizing:border-box!important;overflow-wrap:anywhere!important}
body.xs-vrepair-targets.xs-vrepair-targets :is(header nav a[href],footer nav a[href],a.xs-hero-link,a.xs-brief-button){display:inline-flex!important;align-items:center!important;padding-inline:.5rem!important}
body.xs-vrepair-targets.xs-vrepair-targets :is(input:not([type=hidden]):not([type=radio]):not([type=checkbox]),textarea,select){min-height:44px!important;min-width:44px!important;max-width:100%!important;box-sizing:border-box!important}
body.xs-vrepair-targets.xs-vrepair-targets label:has(input:is([type=radio],[type=checkbox])){min-height:44px!important;min-width:44px!important;max-width:100%!important}
body.xs-vrepair-targets.xs-vrepair-targets label:not(.xs-choice-option):has(input:is([type=radio],[type=checkbox])){display:flex!important;align-items:center;gap:.5rem}
@media(max-width:640px){body.xs-vrepair-navigation.xs-vrepair-navigation header details:has(nav)>summary{display:list-item!important;visibility:visible!important;min-height:44px!important;cursor:pointer!important}body.xs-vrepair-navigation.xs-vrepair-navigation header details:has(nav)[open] nav{display:flex!important;visibility:visible!important;flex-wrap:wrap!important}body.xs-vrepair-navigation.xs-vrepair-navigation header details:has(nav):not([open]) nav{display:none!important}}
`;
// V7.16: additional deterministic, page-scoped CSS. Never copy old content,
// alter global palette tokens, remove media markup or suppress overflow.
export const designRepairCss=String.raw`
/* XSUS measured design repair v2 */
body.xs-vrepair-heading.xs-vrepair-heading main>h1:not(.xs-sr-only):not(.xs-visually-hidden){font-size:clamp(1.65rem,3.8vw,2.4rem)!important;line-height:1.22!important;overflow-wrap:anywhere!important}
body.xs-vrepair-heading.xs-vrepair-heading main>section:first-of-type>h2,body.xs-vrepair-heading.xs-vrepair-heading main>section:first-of-type :is(.xs-hero-copy,.xs-flex-hero-copy)>h2{font-size:clamp(1.65rem,3.8vw,2.4rem)!important;line-height:1.22!important}
body.xs-vrepair-small-text.xs-vrepair-small-text main :is(p,li,td,dd,label,summary,small,output){font-size:max(14px,1em)!important}
body.xs-vrepair-line-height.xs-vrepair-line-height main :is(p,li,td,dd,label,summary,small,output){line-height:1.55!important}
body.xs-vrepair-long-lines.xs-vrepair-long-lines main :is(p,li,dd){max-inline-size:min(100%,65ch)!important;overflow-wrap:anywhere!important}
body.xs-vrepair-overlap.xs-vrepair-overlap main>section{position:relative!important;inset:auto!important;margin-block:1rem!important;transform:none!important;min-width:0!important}
body.xs-vrepair-overlap.xs-vrepair-overlap main :is(.items,.xs-flex-cards)>article{position:relative!important;inset:auto!important;transform:none!important;margin:0!important;min-width:0!important}
body.xs-vrepair-contrast.xs-vrepair-contrast main>section:not(:has(img,video,svg,.xs-hero-art,.xs-brief-art,.xs-depth-scene)){background-color:var(--surface)!important;background-image:none!important;color:var(--fg)!important}
body.xs-vrepair-contrast.xs-vrepair-contrast main :is(.items,.xs-flex-cards)>article:not(:has(img,video,svg,.xs-hero-art,.xs-brief-art,.xs-depth-scene)){background-color:var(--surface)!important;background-image:none!important;color:var(--fg)!important}
body.xs-vrepair-contrast.xs-vrepair-contrast main>section:not(:has(img,video,svg,.xs-hero-art,.xs-brief-art,.xs-depth-scene)) :is(h1,h2,h3,h4,h5,h6,p,li,dd,dt,label,summary,small,strong,em,td,th,caption,output){color:var(--fg)!important}
body.xs-vrepair-contrast.xs-vrepair-contrast main>section:not(:has(img,video,svg,.xs-hero-art,.xs-brief-art,.xs-depth-scene)) :is(a[href],button:not([disabled]),input:not([type=hidden]),select,textarea){background-color:var(--surface)!important;color:var(--fg)!important;background-image:none!important;border-color:var(--accent)!important}
`;
export const visualRepairKinds=Object.freeze(['overflow','clipping','targets','navigation']);
export const designRepairKinds=Object.freeze([...visualRepairKinds,'heading','small-text','line-height','long-lines','overlap','contrast','pointer']);
export const pointerRepairCss='\n/* XSUS V12.7 verified pointer repair */\nbody.xs-vrepair-pointer.xs-vrepair-pointer.xs-v12-immersive figure.xs-ai-stock figcaption button.xs-v12-view-image{pointer-events:auto!important}\n';
// V13.8: allow full static card content to determine its height without
// changing grid spans, colors, text, controls or image cropping.
export const adaptiveCardRepairCss=String.raw`
/* XSUS V13.8 measured adaptive card clipping repair */
body.xs-vrepair-clipping.xs-vrepair-clipping main>section.xs-v134-canvas:not([class*="xs-ve-"]):not([class*="xs-assistant-scoped"])>.xs-v134-grid:not([class*="xs-ve-"])>article.item:not([hidden]):not([class*="xs-ve-"]):not([class*="xs-assistant-scoped"]):has(>h3:first-child+p:last-child):not(:has(h3 *,p *)){height:auto!important;max-height:none!important;min-height:min-content!important}
`;
const designTrigger=/^(?:improve design quality|p[eë]rmir[eë]so cil[eë]sin[eë] e dizajnit|am[eé]liorez la qualit[eé] du design)(?:\s|:|$)/iu;
const designTarget=/^(?:improve design quality on page|p[eë]rmir[eë]so cil[eë]sin[eë] e dizajnit n[eë] faqen|am[eé]liorez la qualit[eé] du design sur la page)\s+(?:"([^"\n]+)"|“([^”\n]+)”|«([^»\n]+)»|([\p{L}\p{N}_./ -]{1,120}?))\s*:\s*(.+?)[.!]?$/iu;
const designMulti=/^(?:improve design quality|p[eë]rmir[eë]so cil[eë]sin[eë] e dizajnit|am[eé]liorez la qualit[eé] du design)\s*:\s*(.+?)[.!]?$/iu;
const trigger=/^(?:repair visual (?:issues|problems|defects)|korrigjo problemet vizuale|rregullo problemet vizuale|corrigez les probl[eè]mes visuels)(?:\s|:|$)/iu;
const target=/^(?:repair visual (?:issues|problems|defects) on page|(?:korrigjo|rregullo) problemet vizuale n[eë] faqen|corrigez les probl[eè]mes visuels sur la page)\s+(?:"([^"\n]+)"|“([^”\n]+)”|«([^»\n]+)»|([\p{L}\p{N}_./ -]{1,120}?))\s*:\s*(.+?)[.!]?$/iu;
const aliases=new Map([['overflow','overflow'],['tejkalimin horizontal','overflow'],['tejkalim horizontal','overflow'],['débordement horizontal','overflow'],['clipping','clipping'],['tekst i prerë','clipping'],['tekstin e prerë','clipping'],['texte tronqué','clipping'],['targets','targets'],['kontrolle të vogla','targets'],['zona të vogla prekjeje','targets'],['cibles tactiles','targets'],['navigation','navigation'],['navigimin','navigation'],['navigim','navigation']]);
for(const [a,b] of [['heading','heading'],['titulli','heading'],['titre','heading'],['small-text','small-text'],['tekst i vogël','small-text'],['petit texte','small-text'],['line-height','line-height'],['hapësira e rreshtave','line-height'],['interligne','line-height'],['long-lines','long-lines'],['rreshta të gjatë','long-lines'],['lignes longues','long-lines'],['overlap','overlap'],['mbivendosje','overlap'],['chevauchement','overlap'],['contrast','contrast'],['kontrast','contrast'],['contraste','contrast'],['pointer','pointer'],['kontroll i bllokuar','pointer'],['contrôle bloqué','pointer']])aliases.set(a,b);
const question={en:'Choose one existing page and the measured issue: Repair visual issues on page "Home": overflow, clipping, targets, navigation. Contrast with complex backgrounds needs visual review.',sq:'Zgjidh faqen dhe problemin e matur, p.sh. Korrigjo problemet vizuale në faqen "Kreu": tejkalim horizontal, tekst i prerë, kontrolle të vogla, navigim. Kontrasti me sfonde komplekse kërkon kontroll pamor.',fr:'Choisissez une page et un problème mesuré : Corrigez les problèmes visuels sur la page "Accueil" : débordement horizontal, texte tronqué, cibles tactiles, navigation.'};
const fail=l=>{throw clarificationError([question[l]??question.en])};
export function isVisualRepairRequest(prompt){return typeof prompt==='string'&&(trigger.test(normalizeNaturalCommand(prompt))||designTrigger.test(normalizeNaturalCommand(prompt)))}
const multi=/^Repair visual issues:\s*(.+?)[.!]?$/iu;
function parsedKinds(raw,language,allowed=visualRepairKinds){
 const kinds=raw.replace(/[.!]$/u,'').split(/\s*,\s*/u).map(x=>aliases.get(x.trim().toLowerCase()));
 if(!kinds.length||kinds.length>allowed.length||kinds.some(k=>!allowed.includes(k))||new Set(kinds).size!==kinds.length)fail(language);
 return allowed.filter(k=>kinds.includes(k));
}
export function parseVisualRepair(prompt,language='en'){
 if(!isVisualRepairRequest(prompt))return null;
 const command=normalizeNaturalCommand(prompt),design=designTrigger.test(command),allowed=design?designRepairKinds:visualRepairKinds,m=(design?designTarget:target).exec(command);
 if(m)return [{page:m[1]??m[2]??m[3]??m[4],kinds:parsedKinds(m[5],language,allowed)}];
 const batch=(design?designMulti:multi).exec(command);if(!batch)fail(language);
 const rows=batch[1].split(/;\s*/u);if(rows.length<2||rows.length>100)fail(language);
 return rows.map(row=>{const part=/^"([^"\n]+)"\s*:\s*(.+)$/u.exec(row);if(!part)fail(language);return {page:part[1],kinds:parsedKinds(part[2],language,allowed)}});
}
const strip=s=>s.replace(/<body\b[^>]*>/i,t=>t.replace(/\sclass="[^"]*"/i,''));
export function prepareVisualRepair(original,prompt,language='en'){
 const r=parseVisualRepair(prompt,language);if(!r)return null;const design=designTrigger.test(normalizeNaturalCommand(prompt));
 if(!validateProject(original).valid||typeof original['design.css']!=='string')fail(language);
 let targets;try{targets=r.map(t=>({path:resolveAssistantPage(original,t.page),kinds:t.kinds})).sort((a,b)=>a.path.localeCompare(b.path))}catch{fail(language)}
 if(new Set(targets.map(t=>t.path)).size!==targets.length)fail(language);
 if(original['design.css'].includes('/* XSUS verified visual repair v1')&&!original['design.css'].includes(visualRepairCss))fail(language);
 if(design&&original['design.css'].includes('/* XSUS measured design repair v2')&&!original['design.css'].includes(designRepairCss))fail(language);
 if(design&&targets.some(t=>t.kinds.includes('contrast'))&&(/background(?:-image)?\s*:[^;{}]*url\s*\(/i.test(original['design.css'])||!['--fg','--surface','--accent'].every(k=>new RegExp(k+'\\s*:\\s*#[0-9a-f]{6}','i').test(original['design.css']))))fail(language);
 const needsOld=!design||targets.some(t=>t.kinds.some(k=>visualRepairKinds.includes(k)));
 let css=original['design.css'];if(needsOld&&!css.includes(visualRepairCss))css+=visualRepairCss;if(design&&targets.some(t=>t.kinds.some(k=>k!=='pointer'))&&!css.includes(designRepairCss))css+=designRepairCss;
 if(targets.some(t=>t.kinds.includes('pointer'))){if(css.includes('/* XSUS V12.7 verified pointer repair */')&&!css.includes(pointerRepairCss))fail(language);if(!css.includes(pointerRepairCss))css+=pointerRepairCss;}
 if(targets.some(t=>t.kinds.includes('clipping')&&/\bxs-v134-canvas\b/.test(original[t.path]))){
  if(css.includes('/* XSUS V13.8 measured adaptive card clipping repair */')&&!css.includes(adaptiveCardRepairCss))fail(language);
  if(!css.includes(adaptiveCardRepairCss))css+=adaptiveCardRepairCss;
 }
 const files={...original,'design.css':css};
 for(const {path,kinds} of targets){
  const html=original[path];
  if(kinds.includes('pointer')&&(!/<body\b[^>]*class="[^"]*\bxs-v12-immersive\b/.test(html)||!/<figure\b[^>]*class="[^"]*\bxs-ai-stock\b/.test(html)))fail(language);
  if(![...html.matchAll(/<link\b[^>]*>/gi)].some(([tag])=>{const href=/\bhref="([^"]+)"/i.exec(tag)?.[1];return href&&/\brel="stylesheet"/i.test(tag)&&posix.normalize(posix.join(posix.dirname(path),href))==='design.css'}))fail(language);
  if(kinds.includes('navigation')&&!/<header\b[^>]*>[\s\S]*?<details\b[^>]*>[\s\S]*?<nav\b[^>]*>[\s\S]*?<\/nav>[\s\S]*?<\/details>[\s\S]*?<\/header>/i.test(html))fail(language);
  const body=[...html.matchAll(/<body\b[^>]*>/gi)];if(body.length!==1)fail(language);
  const tag=body[0][0],m=/\bclass="([^"]*)"/i.exec(tag);if(!m&&/\bclass\s*=/i.test(tag))fail(language);
  const classes=(m?.[1]??'').split(/\s+/).filter(Boolean);
  const added=kinds.map(k=>'xs-vrepair-'+k).filter(c=>!classes.includes(c));if(!added.length)throw TypeError('No changes');
  const next=[...classes,...added].join(' '),updated=m?tag.replace(/\bclass="[^"]*"/i,'class="'+next+'"'):tag.replace(/>$/,' class="'+next+'">');
  files[path]=html.replace(tag,()=>updated);if(strip(files[path])!==strip(html))throw TypeError('Visual repair changed content');
 }
 const checked=createSourceEditor(files).snapshot().files;
 if(!auditGeneratedWebsite(checked).valid||!validateProject(checked).valid)fail(language);
 assertComponentsPreserved(original,checked,language);assertCalculatorsPreserved(original,checked,language);assertFiltersPreserved(original,checked,language);
 const single=targets.length===1,path=single?targets[0].path:'design.css';
 return {files:checked,operations:[{kind:'visual-repair',path}],visualRepair:{version:design?2:1,targets},...(single?{focus:validateAssistantFocus(checked,{kind:'page',path,name:readSeo(checked[path]).heading})}:{})};
}
