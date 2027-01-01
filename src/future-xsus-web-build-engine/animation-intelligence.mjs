// V7.8: bounded, CSS-only motion. Source order, controls, scripts and business
// state are untouched. No animation depends on loading a remote resource.
import {createHash} from 'node:crypto';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
const fold=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
export const motionStyles=Object.freeze(['minimal','subtle','cinematic','lively']);
const synonyms=new Map(Object.entries({
 minimal:'minimal',minimalist:'minimal',minimaliste:'minimal',
 subtle:'subtle',gentle:'subtle',light:'subtle',bute:'subtle',lehte:'subtle',lehta:'subtle',doux:'subtle',douce:'subtle',leger:'subtle',legere:'subtle',
 cinematic:'cinematic',kinematografik:'cinematic',kinematografike:'cinematic',cinematique:'cinematic',cinematographique:'cinematic',
 lively:'lively',dynamic:'lively',dinamik:'lively',dinamike:'lively',dynamique:'lively',
 none:'none',off:'none',asnje:'none',pa:'none',aucun:'none',aucune:'none',sans:'none',
 auto:'auto',automatic:'auto',automatik:'auto',automatique:'auto'
}));
const boundary=/^\s*(?:website (?:pages|structure|sections)|pages|sections|faqet(?: e website-it)?|struktura|seksionet|pages du site|structure du site|sections du site|faq component|komponent faq|composant faq|comparison table|tabele krahasimi|tableau comparatif|contact component|komponent kontakti|composant contact|data collection|koleksion te dhenash|collection de donnees|program|programi|programme|calculator|kalkulatori|calculateur|question|pyetje|row|rreshti|ligne|texte|text)\s*:/im;
const label=/^(?:animation (?:style|mode)|motion (?:style|mode)|stili i animacioneve|menyra e animacioneve|style des animations|mode d.animation)$/;
const negative=/\b(?:without|no|disable|turn off|pa|mos shto|caktivizo|hiq|sans|pas d['’]|desactivez|desactiver)\s*(?:(?:subtle|light|te lehta)\s+)?(?:animations?|animacione\w*)\b/u;
const messages={en:'Choose an animation style: minimal, subtle, cinematic, lively, auto or none. Avoid conflicting motion instructions.',sq:'Zgjidh stilin e animacioneve: minimal, i lehtë, kinematografik, dinamik, automatik ose asnjë. Shmang kërkesat kundërshtuese.',fr:'Choisissez un style d’animation : minimal, doux, cinématographique, dynamique, automatique ou aucun. Évitez les instructions contradictoires.'};
export function parseAnimationPreference(prompt,lang='en'){
 if(typeof prompt!=='string'||!messages[lang])throw TypeError('Invalid motion request');
 let stopped=false,explicit=null,off=false;const lines=[];
 for(const raw of prompt.split(/\r?\n/)){
  const line=fold(raw);if(boundary.test(line))stopped=true;
  const m=/^\s*([^:]{1,60})\s*:\s*(.*?)\s*$/u.exec(raw);
  if(!stopped&&m&&label.test(fold(m[1]))){
   const value=synonyms.get(fold(m[2]).replace(/^i /,''));
   if(!value||explicit&&value!==explicit)return {status:'clarification_required',questions:[messages[lang]]};
   explicit=value;continue;
  }
  // Quoted literal content and structured data are not motion instructions.
  if(!stopped&&negative.test(line.replace(/"[^"]*"|“[^”]*”|«[^»]*»/g,'')))off=true;
  lines.push(raw);
 }
 if(off&&explicit&&explicit!=='none'&&explicit!=='auto')return {status:'clarification_required',questions:[messages[lang]]};
 return {status:'ready',prompt:explicit?lines.join('\n').trim():prompt,style:off?'none':explicit,explicit:!!explicit||off};
}
const profiles={'fine-dining':'cinematic','family-dining':'subtle','quick-service':'lively','neighborhood-bistro':'subtle','restaurant-general':'subtle',museum:'minimal',heritage:'minimal',education:'minimal',professional:'minimal',portfolio:'cinematic',retail:'lively',hospitality:'cinematic',appointments:'subtle','museum-editorial':'minimal','museum-cultural':'subtle','bakery-cafe':'subtle','floral-studio':'subtle','architecture-craft':'cinematic','cycle-workshop':'minimal','automotive-workshop':'minimal','cleaning-service':'minimal'};
export function resolveAnimationPlan(preference,{seed,positioning,sector}={}){
 if(preference?.status!=='ready')return {status:'retain'};
 if(preference.style==='none')return {status:'selected',style:'none',mode:'owner-preference'};
 if(motionStyles.includes(preference.style))return {status:'selected',style:preference.style,mode:'owner-preference'};
 if(typeof seed!=='string'||!seed)return {status:'retain'};
 const style=profiles[positioning]??profiles[sector]??motionStyles[createHash('sha256').update('xs-motion:'+seed).digest()[0]%motionStyles.length];
 return {status:'selected',style,mode:'semantic-profile'};
}
const marker='/* XSUS V7 animation intelligence */';
const classes=/^xs-motion-(?:minimal|subtle|cinematic|lively|none)$/;
export function markMotionStyle(html,style){
 return html.replace(/<body\b[^>]*>/i,tag=>{
  const c=/\bclass="([^"]*)"/i.exec(tag),tokens=(c?.[1]??'').split(/\s+/).filter(x=>x&&!classes.test(x));
  tokens.push('xs-motion-'+style);
  return c?tag.replace(c[0],'class="'+tokens.join(' ')+'"'):tag.replace(/^<body\b/i,'<body class="'+tokens.join(' ')+'"');
 });
}
const r='body:is(.xs-motion-minimal,.xs-motion-subtle,.xs-motion-cinematic,.xs-motion-lively)';
const guard=':not([class*="xs-ve-"],.xs-assistant-scoped,.xs-assistant-scoped *)';
const h=r+' main :is(section[data-section-kind=hero],.xs-brief-hero) '+':is(h2,h1)'+guard;
const cards=r+' main :is(.items>article,.xs-flex-cards>article,.xs-brief-cards>article,.xs-library-photo,.xsus-catalog-card)'+guard+':not(:has(input,select,textarea,button,form))';
const links=r+' main :is(.xs-hero-link,.xs-brief-actions>a)'+guard;
const off='body.xs-motion-none';
const reset='animation:none!important;transition:none!important;scroll-behavior:auto!important';
const stopLegacy=':is(.item,.xs-hero-link,.xs-library-photo,.xs-flex-cards>article,.xs-flex-cards>details,.xs-brief-cards details,.xs-brief-gallery img,main button):is(:hover,:focus-visible)';
export const animationIntelligenceCss=String.raw`
${marker}
${r}{--xs-motion-time:300ms;--xs-motion-rise:4px;--xs-motion-hover:-2px}
body.xs-motion-minimal{--xs-motion-time:160ms;--xs-motion-rise:1px;--xs-motion-hover:-1px}
body.xs-motion-cinematic{--xs-motion-time:430ms;--xs-motion-rise:8px;--xs-motion-hover:-3px}
body.xs-motion-lively{--xs-motion-time:240ms;--xs-motion-rise:5px;--xs-motion-hover:-4px}
${off},${off} *,${off} *::before,${off} *::after,html:has(${off}){${reset}}
${off} ${stopLegacy}{transform:none!important;translate:none!important}
@media(prefers-reduced-motion:no-preference){
 @keyframes xs-v7-enter{from{translate:0 var(--xs-motion-rise)}to{translate:0 0}}
 ${h}{animation:xs-v7-enter var(--xs-motion-time) cubic-bezier(.2,.7,.25,1) 1}
 ${r} .xs-brief-kicker,${r} .xs-brief-actions{animation:none}
 @media(hover:hover) and (pointer:fine){
  ${cards},${links}{transition:translate var(--xs-motion-time) ease-out,box-shadow var(--xs-motion-time) ease-out!important}
  ${cards}:hover,${links}:hover{translate:0 var(--xs-motion-hover);box-shadow:0 5px 16px #00000020}
 }
 ${links}:focus-visible{text-decoration:underline}
}
@media(prefers-reduced-motion:reduce){
 ${r},${r} *,${r} *::before,${r} *::after,html:has(${r}){${reset}}
 ${r} ${stopLegacy}{transform:none!important;translate:none!important}
}
`;
// For an explicit later global edit keep the accessibility contract while
// changing only the motion marker; the existing editing pipeline revalidates.
export function setIntelligentMotion(files,enabled){
 if(!files['design.css']?.includes(marker))return false;
 for(const p of Object.keys(files).filter(p=>p.endsWith('.html')))files[p]=markMotionStyle(files[p],enabled?'subtle':'none');
 return true;
}
export function applyAnimationIntelligence(project,plan){
 if(project?.status!=='draft'||plan?.status!=='selected'||!['none',...motionStyles].includes(plan.style)||typeof project.files?.['design.css']!=='string')return {project,applied:false};
 const files={...project.files};
 for(const p of Object.keys(files).filter(p=>p.endsWith('.html')))files[p]=markMotionStyle(files[p],plan.style);
 if(!files['design.css'].includes(marker))files['design.css']+='\n'+animationIntelligenceCss;
 if(Object.values(files).some(s=>s.length>250000)||Buffer.byteLength(JSON.stringify({files,expectedRevision:0}))>248000)return {project,applied:false};
 const base=validateProject(files),audit=auditGeneratedWebsite(files);if(!base.valid||!audit.valid)return {project,applied:false};
 const manifest=Object.keys(files).sort().map(path=>({path,bytes:Buffer.byteLength(files[path]),sha256:createHash('sha256').update(files[path]).digest('hex')}));
 return {project:{...project,files,manifest,validation:{valid:true,errors:[],technical:audit}},applied:true};
}
