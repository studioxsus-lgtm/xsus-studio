// V19.6: page-specific, bounded, CSS-only motion. Task pages default to still
// when scoped motion is enabled; no hidden content, control movement or JS.
import {createHash} from 'node:crypto';
import {applyAnimationIntelligence,markMotionStyle,parseAnimationPreference,motionStyles} from './animation-intelligence.mjs';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
import {inspectPublicationSource} from './publication.mjs';
const fold=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const prefix=/^\s*(?:motion on page|animation(?:s)? on page|animacionet? n[eë] faqen|l[eë]vizja n[eë] faqen|animations? sur la page)\b/iu;
const directive=/^\s*(?:motion on page|animation(?:s)? on page|animacionet? n[eë] faqen|l[eë]vizja n[eë] faqen|animations? sur la page)\s+"([^"<>\u0000-\u001f]{1,120})"\s*:\s*([^<>\u0000-\u001f]{1,60})\s*$/iu;
const messages={
 en:'Specify motion for a unique existing page: Motion on page "Home": cinematic, subtle, lively, minimal, auto or none. Do not mix scoped motion with a site-wide fixed animation style.',
 sq:'Përcakto animacionet për një faqe ekzistuese unike: Animacionet në faqen "Kreu": kinematografik, i lehtë, dinamik, minimal, automatik ose asnjë. Mos përziej animacionet sipas faqes me një stil fiks për të gjithë website-in.',
 fr:'Précisez les animations d’une page existante unique : Animations sur la page "Accueil" : cinématique, doux, dynamique, minimal, automatique ou aucune. Ne mélangez pas les animations par page et un style global fixe.'
};
export const scopedAnimationQuestion=language=>({status:'clarification_required',questions:[messages[language]??messages.en],executable:false,publicationAuthorized:false});
export function parseScopedAnimation(prompt,language='en'){
 if(typeof prompt!=='string')throw TypeError('Invalid motion request');
 const remaining=[],requests=[];
 for(const raw of prompt.split(/\r?\n/)){
  if(!prefix.test(raw)){remaining.push(raw);continue}
  const m=directive.exec(raw);if(!m||!m[1].trim())return scopedAnimationQuestion(language);
  const preference=parseAnimationPreference('Animation style: '+m[2].trim(),language);
  if(preference.status!=='ready'||!preference.explicit||!['none','auto',...motionStyles].includes(preference.style))return scopedAnimationQuestion(language);
  requests.push({page:m[1].trim(),style:preference.style});
 }
 if(!requests.length)return {prompt,requests};
 const clean=remaining.join('\n');
 const global=parseAnimationPreference(clean,language);
 if(global.status!=='ready'||global.explicit&&global.style!=='auto')return scopedAnimationQuestion(language);
 // Global labelled lines sometimes follow a structured page list. Treat them
 // as contradictory even where the legacy parser ignores late fields.
 for(const raw of remaining)if(/^\s*(?:animation (?:style|mode)|motion (?:style|mode)|stili i animacioneve|menyra e animacioneve|style des animations|mode d.animation)\s*:/i.test(fold(raw))){
  const declared=parseAnimationPreference(raw,language);if(declared.status!=='ready'||declared.style!=='auto')return scopedAnimationQuestion(language);
 }
 if(requests.length>8||new Set(requests.map(r=>fold(r.page))).size!==requests.length||!clean.trim())return scopedAnimationQuestion(language);
 return {prompt:clean,requests};
}
function bind(pref,pages,files){
 if(!Array.isArray(pages)||!pages.length||pages.length>40)return null;
 const names=new Map();
 for(const r of pref.requests){
  const found=pages.filter(p=>fold(p.title)===fold(r.page)||fold(p.path)===fold(r.page));
  if(found.length!==1||names.has(found[0].path)||!Object.hasOwn(files,found[0].path))return null;
  names.set(found[0].path,r.style);
 }
 const paths=Object.keys(files??{}).filter(x=>x.endsWith('.html')).sort();
 if(paths.length!==pages.length||pages.some(x=>!paths.includes(x.path)))return null;
 return paths.map(path=>({path,requested:names.get(path)??'auto'}));
}
const mainOf=html=>/<main\b[^>]*>([\s\S]*?)<\/main>/i.exec(html)?.[1]??'';
export function adaptivePageMotion(html,path){
 const main=mainOf(html);
 // Inspect source roles, not words in customer-authored copy. Any functional
 // form or interactive generated component takes priority over decoration.
 if(/<(?:form|input|select|textarea)\b|\bdata-xs-(?:collection|program|calculator|component|filter|journey|dashboard)\b|class="[^"]*\b(?:xs-data-collection|xs-program|xs-calculator|xs-component|xsus-public-form|xsus-catalog|xs-journey)\b/i.test(main))return 'none';
 if(/<figure\b[^>]*\bxs-v193-scoped\b/.test(main))return path==='index.html'?'cinematic':'subtle';
 if(path==='index.html'&&/data-section-kind="hero"|xs-brief-hero/.test(main))return 'subtle';
 return 'minimal';
}
const root='body.xs-v196-motion';
const head=':is(main>h1,main>section[data-section-kind=hero]>h2,main>.xs-brief-hero h2):not(.xs-assistant-scoped *)';
const media='main figure.xs-ai-stock.xs-v193-scoped > img';
const protectedBlock='main :is(form,.xs-data-collection,.xs-program,.xs-calculator,.xs-component,.xsus-public-form,.xsus-catalog,.xs-journey)';
const reset='animation:none!important;transition:none!important;scroll-behavior:auto!important;translate:none!important';
export const scopedAnimationCss=String.raw`
/* XSUS V19.6 page motion */
${root} ${protectedBlock},${root} ${protectedBlock} *,${root} ${protectedBlock} *::before,${root} ${protectedBlock} *::after{${reset}}
${root} ${protectedBlock} :is(button,input,select,textarea,a):is(:hover,:focus-visible){transform:none!important;translate:none!important}
${root}.xs-motion-minimal ${head}{animation:none!important}
@media(prefers-reduced-motion:no-preference){
 @keyframes xs-v196-subtle{from{translate:0 3px}to{translate:0 0}}
 @keyframes xs-v196-cinematic{from{translate:0 7px}to{translate:0 0}}
 @keyframes xs-v196-lively{from{translate:0 5px}to{translate:0 0}}
 @keyframes xs-v196-media{from{opacity:.9}to{opacity:1}}
 ${root}.xs-motion-subtle ${head}{animation:xs-v196-subtle 240ms ease-out 1!important}
 ${root}.xs-motion-cinematic ${head}{animation:xs-v196-cinematic 420ms cubic-bezier(.2,.7,.25,1) 1!important}
 ${root}.xs-motion-lively ${head}{animation:xs-v196-lively 200ms ease-out 1!important}
 ${root}.xs-motion-cinematic ${media}{animation:xs-v196-media 420ms ease-out 1}
 ${root}:is(.xs-motion-subtle,.xs-motion-lively,.xs-motion-minimal) header nav a{transition:background-color 160ms ease-out,color 160ms ease-out;text-decoration-thickness:.12em;text-underline-offset:.25em}
 ${root}:is(.xs-motion-subtle,.xs-motion-lively,.xs-motion-cinematic,.xs-motion-minimal) header nav a:focus-visible{text-decoration:underline}
}
@media(prefers-reduced-motion:reduce){
 ${root},${root} *,${root} *::before,${root} *::after,html:has(${root}){${reset}}
}
${root}.xs-motion-none,${root}.xs-motion-none *,${root}.xs-motion-none *::before,${root}.xs-motion-none *::after,html:has(${root}.xs-motion-none){${reset}}
/* XSUS V19.6 end */
`;
function resolved(bound,files){
 return bound.map(({path,requested})=>({path,requested,style:requested==='auto'?adaptivePageMotion(files[path],path):requested}));
}
export function applyScopedAnimation(project,pref,pages,language){
 if(!pref.requests.length)return {project,report:[]};
 const bound=bind(pref,pages,project.files);if(!bound)return scopedAnimationQuestion(language);
 // Establish the legacy motion/accessibility CSS once or preserve it if
 // present. Do not let a missing seed omit required page motion.
 const base=applyAnimationIntelligence(project,{status:'selected',style:'none'});if(!base.applied)return scopedAnimationQuestion(language);
 const files={...base.project.files},report=resolved(bound,files);
 for(const r of report){
  files[r.path]=markMotionStyle(files[r.path],r.style).replace(/<body\b[^>]*\bclass="[^"]*"[^>]*>/i,m=>m.replace('class="','class="xs-v196-motion '));
 }
 if(files['design.css'].includes('/* XSUS V19.6 page motion */'))return scopedAnimationQuestion(language);
 files['design.css']+='\n'+scopedAnimationCss;
 if(Object.values(files).some(s=>s.length>250000)||Buffer.byteLength(JSON.stringify({files,expectedRevision:0}))>248000||!verifyScopedAnimation(files,pref,pages,report))return scopedAnimationQuestion(language);
 const v=validateProject(files),technical=auditGeneratedWebsite(files);if(!v.valid||!technical.valid||report.some(r=>!inspectPublicationSource(files,r.path).ok))return scopedAnimationQuestion(language);
 const manifest=Object.keys(files).sort().map(path=>({path,bytes:Buffer.byteLength(files[path]),sha256:createHash('sha256').update(files[path]).digest('hex')}));
 return {project:{...base.project,files,manifest,validation:{valid:true,errors:[],technical}},report};
}
export function verifyScopedAnimation(files,pref,pages,report){
 const bound=bind(pref,pages,files);if(!bound||!Array.isArray(report)||!files['design.css']?.includes('/* XSUS V7 animation intelligence */')||files['design.css'].split(scopedAnimationCss).length!==2)return false;
 const expected=resolved(bound,files);
 if(JSON.stringify(expected)!==JSON.stringify(report))return false;
 for(const r of expected){
  const body=/<body\b[^>]*\bclass="([^"]*)"[^>]*>/i.exec(files[r.path])?.[1]??'',tokens=body.split(/\s+/);
  if(tokens.filter(x=>x==='xs-v196-motion').length!==1||tokens.filter(x=>/^xs-motion-(?:minimal|subtle|cinematic|lively|none)$/.test(x)).length!==1||!tokens.includes('xs-motion-'+r.style))return false;
 }
 return true;
}
