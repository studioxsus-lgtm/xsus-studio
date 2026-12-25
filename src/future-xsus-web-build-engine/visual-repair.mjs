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
export const visualRepairKinds=Object.freeze(['overflow','clipping','targets','navigation']);
const trigger=/^(?:repair visual (?:issues|problems|defects)|korrigjo problemet vizuale|rregullo problemet vizuale|corrigez les probl[eè]mes visuels)(?:\s|:|$)/iu;
const target=/^(?:repair visual (?:issues|problems|defects) on page|(?:korrigjo|rregullo) problemet vizuale n[eë] faqen|corrigez les probl[eè]mes visuels sur la page)\s+(?:"([^"\n]+)"|“([^”\n]+)”|«([^»\n]+)»|([\p{L}\p{N}_./ -]{1,120}?))\s*:\s*(.+?)[.!]?$/iu;
const aliases=new Map([['overflow','overflow'],['tejkalimin horizontal','overflow'],['tejkalim horizontal','overflow'],['débordement horizontal','overflow'],['clipping','clipping'],['tekst i prerë','clipping'],['tekstin e prerë','clipping'],['texte tronqué','clipping'],['targets','targets'],['kontrolle të vogla','targets'],['zona të vogla prekjeje','targets'],['cibles tactiles','targets'],['navigation','navigation'],['navigimin','navigation'],['navigim','navigation']]);
const question={en:'Choose one existing page and the measured issue: Repair visual issues on page "Home": overflow, clipping, targets, navigation. Contrast with complex backgrounds needs visual review.',sq:'Zgjidh faqen dhe problemin e matur, p.sh. Korrigjo problemet vizuale në faqen "Kreu": tejkalim horizontal, tekst i prerë, kontrolle të vogla, navigim. Kontrasti me sfonde komplekse kërkon kontroll pamor.',fr:'Choisissez une page et un problème mesuré : Corrigez les problèmes visuels sur la page "Accueil" : débordement horizontal, texte tronqué, cibles tactiles, navigation.'};
const fail=l=>{throw clarificationError([question[l]??question.en])};
export function isVisualRepairRequest(prompt){return typeof prompt==='string'&&trigger.test(normalizeNaturalCommand(prompt))}
const multi=/^Repair visual issues:\s*(.+?)[.!]?$/iu;
function parsedKinds(raw,language){
 const kinds=raw.replace(/[.!]$/u,'').split(/\s*,\s*/u).map(x=>aliases.get(x.trim().toLowerCase()));
 if(!kinds.length||kinds.length>4||kinds.some(k=>!k)||new Set(kinds).size!==kinds.length)fail(language);
 return visualRepairKinds.filter(k=>kinds.includes(k));
}
export function parseVisualRepair(prompt,language='en'){
 if(!isVisualRepairRequest(prompt))return null;
 const command=normalizeNaturalCommand(prompt),m=target.exec(command);
 if(m)return [{page:m[1]??m[2]??m[3]??m[4],kinds:parsedKinds(m[5],language)}];
 const batch=multi.exec(command);if(!batch)fail(language);
 const rows=batch[1].split(/;\s*/u);if(rows.length<2||rows.length>100)fail(language);
 return rows.map(row=>{const part=/^"([^"\n]+)"\s*:\s*(.+)$/u.exec(row);if(!part)fail(language);return {page:part[1],kinds:parsedKinds(part[2],language)}});
}
const strip=s=>s.replace(/<body\b[^>]*>/i,t=>t.replace(/\sclass="[^"]*"/i,''));
export function prepareVisualRepair(original,prompt,language='en'){
 const r=parseVisualRepair(prompt,language);if(!r)return null;
 if(!validateProject(original).valid||typeof original['design.css']!=='string')fail(language);
 let targets;try{targets=r.map(t=>({path:resolveAssistantPage(original,t.page),kinds:t.kinds})).sort((a,b)=>a.path.localeCompare(b.path))}catch{fail(language)}
 if(new Set(targets.map(t=>t.path)).size!==targets.length)fail(language);
 if(original['design.css'].includes('/* XSUS verified visual repair v1')&&!original['design.css'].includes(visualRepairCss))fail(language);
 const files={...original,'design.css':original['design.css'].includes(visualRepairCss)?original['design.css']:original['design.css']+visualRepairCss};
 for(const {path,kinds} of targets){
  const html=original[path];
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
 return {files:checked,operations:[{kind:'visual-repair',path}],visualRepair:{version:1,targets},...(single?{focus:validateAssistantFocus(checked,{kind:'page',path,name:readSeo(checked[path]).heading})}:{})};
}
