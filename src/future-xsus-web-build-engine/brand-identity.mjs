// V7.11: procedural brand identity on top of the existing V7 visual system.
// The site name, content, colors, fonts, owner logo and V6 contracts are not replaced.
// The decorative mark is not a verified trademark or an owner-supplied logo.
import {createHash} from 'node:crypto';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
import {inspectPublicationSource} from './publication.mjs';
const fold=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const decode=s=>s.replace(/&(?:amp|lt|gt|quot|#39);/g,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[m]));
const normalize=s=>String(s??'').normalize('NFKC').toLowerCase().trim().replace(/\s+/gu,' ');
export const brandStyles=Object.freeze(['seal','geometric','organic','editorial','ribbon','wordmark']);
const aliases=new Map(Object.entries({
 seal:'seal',badge:'seal',emblem:'seal',vule:'seal',embleme:'seal',sceau:'seal',
 geometric:'geometric',gjeometrik:'geometric',geometrique:'geometric',
 organic:'organic',organik:'organic',organique:'organic',
 editorial:'editorial',revistor:'editorial',
 ribbon:'ribbon',shirit:'ribbon',ruban:'ribbon',
 wordmark:'wordmark',text:'wordmark',tekst:'wordmark',typographique:'wordmark',tipografik:'wordmark',
 auto:'auto',automatic:'auto',automatik:'auto',automatique:'auto',
 none:'none',off:'none',asnje:'none',aucun:'none',aucune:'none'
}));
const boundary=/^\s*(?:website (?:pages|structure|sections)|pages|sections|faqet(?: e website-it)?|struktura|seksionet|pages du site|structure du site|sections du site|faq component|komponent faq|composant faq|comparison table|tabele krahasimi|tableau comparatif|contact component|komponent kontakti|composant contact|data collection|koleksion te dhenash|collection de donnees|program|programi|programme|calculator|kalkulatori|calculateur|question|pyetje|row|rreshti|ligne|texte|text|title|titulli|titre)\s*:/im;
const messages={
 en:'Choose a brand identity style: seal, geometric, organic, editorial, ribbon, wordmark, auto or none. An uploaded logo always takes priority.',
 sq:'Zgjidh identitetin e markës: vulë, gjeometrik, organik, editorial, shirit, tipografik, automatik ose asnjë. Logoja e ngarkuar ka gjithmonë përparësi.',
 fr:'Choisissez une identité de marque : sceau, géométrique, organique, éditorial, ruban, typographique, automatique ou aucun. Un logo importé reste prioritaire.'
};
const label=/^(?:brand (?:identity|identity style|mark style)|(?:identiteti|stili)(?: vizual)?(?: i)?(?: markes)|(?:style|identite)(?: visuel(?:le)?)?(?: de la| de)? marque)$/;
const negative=/\b(?:no|without|avoid|disable|pa|mos perdor|mos shto|caktivizo|sans|pas de|desactivez)\s+(?:(?:generated|automatic|te gjeneruar|automatik|genere|automatique)\s+)?(?:logo\w*|brand marks?|emblem\w*|shenja (?:e |te )?markes)\b/u;
export function parseBrandPreference(prompt,language='en'){
 if(typeof prompt!=='string'||!messages[language])throw TypeError('Invalid brand request');
 let stopped=false,explicit=null,off=false;const lines=[];
 for(const raw of prompt.split(/\r?\n/)){
  const line=fold(raw);if(boundary.test(line))stopped=true;
  const m=/^\s*([^:]{1,60})\s*:\s*(.*?)\s*$/u.exec(raw);
  if(!stopped&&m&&label.test(fold(m[1]))){
   const value=aliases.get(fold(m[2]));
   if(!value||explicit&&value!==explicit)return {status:'clarification_required',questions:[messages[language]]};
   explicit=value;continue;
  }
  if(!stopped)off||=negative.test(line.replace(/"[^"]*"|“[^”]*”|«[^»]*»/g,''));
  lines.push(raw);
 }
 if(off&&explicit&&!['none','auto','wordmark'].includes(explicit))return {status:'clarification_required',questions:[messages[language]]};
 return {status:'ready',prompt:explicit?lines.join('\n').trim():prompt,style:off&&explicit!=='wordmark'?'none':explicit,explicit:!!explicit||off};
}
const profiles={
 'fine-dining':['seal','editorial'],'family-dining':['organic','ribbon','seal'],'quick-service':['geometric','ribbon'],'neighborhood-bistro':['seal','organic'],
 restaurant:['seal','organic','ribbon'],'restaurant-general':['seal','organic','ribbon'],museum:['seal','editorial'],heritage:['seal','editorial'],'community-culture':['seal','ribbon'],
 'architecture-craft':['geometric','editorial'],construction:['geometric','ribbon'],'technology-retail':['geometric','ribbon'],'technology-product':['geometric','ribbon'],
 retail:['geometric','ribbon','organic'],'bakery-cafe':['organic','seal'],'floral-studio':['organic','ribbon'],wellness:['organic','seal'],fitness:['ribbon','geometric'],
 'legal-advisory':['editorial','seal'],'health-practice':['geometric','organic'],'child-learning':['organic','geometric'],education:['seal','geometric'],
 hospitality:['editorial','seal','ribbon'],'coastal-stay':['organic','ribbon'],'business-stay':['editorial','geometric'],portfolio:['editorial','geometric'],
 professional:['geometric','editorial'],'cycle-workshop':['geometric','ribbon'],'automotive-workshop':['geometric','ribbon'],'repair-service':['geometric','ribbon']
};
export function resolveBrandIdentity(preference,{name,positioning,sector,seed}={}){
 const identity=normalize(name);
 if(preference?.status!=='ready'||preference.style==='none'||!identity||identity.length>120)return {status:'retain',reason:preference?.style==='none'?'owner-disabled':'no-identity'};
 const explicit=brandStyles.includes(preference.style);
 if(!explicit&&preference.style!=='auto'&&(typeof seed!=='string'||!seed))return {status:'retain',reason:'disabled'};
 // Name, not transient job ID: the same brand/sector retains its distinctive
 // geometry on fresh generations. Raw user text never enters generated CSS.
 const hash=createHash('sha256').update('xs-brand-v711:'+identity).digest();
 const choices=profiles[positioning]??profiles[sector]??['seal','geometric','organic','editorial','ribbon'];
 const style=explicit?preference.style:choices[hash[0]%choices.length];
 const variant={angle:15+hash.readUInt16BE(1)%150,offset:24+hash[3]%27,width:12+hash[4]%13,shift:30+hash[5]%40};
 return {status:'selected',style,variant,signature:hash.subarray(0,8).toString('hex'),mode:explicit?'owner-preference':'name-and-sector'};
}
export const brandIdentityMarker='/* XSUS V7 brand identity */';
const valid=p=>p?.status==='selected'&&brandStyles.includes(p.style)&&/^[0-9a-f]{16}$/.test(p.signature)&&[['angle',15,164],['offset',24,50],['width',12,24],['shift',30,69]].every(([k,min,max])=>Number.isInteger(p.variant?.[k])&&p.variant[k]>=min&&p.variant[k]<=max);
function recipe(style,v){
 const a=v.angle+'deg',o=v.offset+'%',w=v.width+'%',s=v.shift+'%',end=(v.offset+v.width)+'%';
 // Fully procedural, opaque geometric mark. Color follows the actual theme
 // via CSS variables so later supported palette edits keep the brand coherent.
 const band='linear-gradient('+a+',transparent '+o+',var(--fg) '+o+' '+end+',transparent '+end+')';
 const dot='radial-gradient(circle at '+s+' '+s+',var(--surface) 0 '+w+',transparent '+w+')';
 const cfg={
 seal:['50%',dot+','+band+',var(--accent)','0deg'],
 geometric:['18%',band+',linear-gradient('+((v.angle+90)%180)+'deg,var(--accent) 0 '+s+',var(--surface) '+s+' 100%)','0deg'],
 organic:[v.offset+'% '+(100-v.offset)+'% '+v.shift+'% '+(100-v.shift)+'%',dot+','+band+',var(--accent)','0deg'],
 editorial:['0',band+',linear-gradient(90deg,var(--accent) 0 '+s+',var(--surface) '+s+')','0deg'],
 ribbon:['18% 55% 18% 55%',band+','+dot+',var(--accent)','0deg']
 };
 return cfg[style];
}
export function compileBrandIdentityCss(plan){
 if(!valid(plan))throw TypeError('Invalid brand identity plan');
 // Empty pseudo-elements are decorative; the existing real name remains
 // the accessible wordmark. No generated symbol competes with owner logos.
 const head='body>header:not(:has(.xs-site-logo)) strong:not([class*="xs-ve-"],.xs-assistant-scoped,.xs-assistant-scoped *)';
 const foot='body:not(:has(>header .xs-site-logo))>footer p:last-of-type:not([class*="xs-ve-"],.xs-assistant-scoped,.xs-assistant-scoped *)';
 const stamp='\n'+brandIdentityMarker+'\n/* signature '+plan.signature+'; '+plan.style+' */\n';
 if(plan.style==='wordmark')return stamp+head+'{text-decoration:underline;text-decoration-color:var(--accent);text-decoration-thickness:2px;text-underline-offset:.25em}\n';
 const [radius,bg]=recipe(plan.style,plan.variant);
 return stamp+head+'::before,'+foot+'::before{content:"";display:inline-block;vertical-align:middle;box-sizing:border-box;width:1.75rem;height:1.75rem;margin-inline-end:.55rem;border:1px solid var(--accent);border-radius:'+radius+';background:'+bg+';flex:none}\n'+foot+'::before{width:1.05rem;height:1.05rem;margin-inline-end:.4rem}\n'+
 '@media(max-width:480px){'+head+'::before{width:1.4rem;height:1.4rem;margin-inline-end:.4rem}}\n';
}
export function applyBrandIdentity(project,plan){
 const files=project?.files;if(project?.status!=='draft'||!valid(plan)||typeof files?.['design.css']!=='string'||files['design.css'].includes(brandIdentityMarker))return {project,applied:false};
 const pages=Object.entries(files).filter(([path])=>path.endsWith('.html'));
 // Do not stamp a heterogeneous or imported site whose header identity is
 // not consistently known. Keep all canonical markup and uploaded assets.
 const identities=pages.map(([,html])=>{if(typeof html!=='string'||/<header\b[^>]*>[\s\S]*?class="[^"]*\bxs-site-logo\b[^"]*"/i.test(html.split('</header>')[0]))return null;const m=/<header\b[^>]*>\s*<strong>([^<>]+)<\/strong>/i.exec(html);return m?normalize(decode(m[1])):null});
 if(!pages.length||identities.some(v=>!v||v!==identities[0])||createHash('sha256').update('xs-brand-v711:'+identities[0]).digest().subarray(0,8).toString('hex')!==plan.signature)return {project,applied:false};
 const next={...files,'design.css':files['design.css']+compileBrandIdentityCss(plan)};
 if(next['design.css'].length>250000||Buffer.byteLength(JSON.stringify({files:next,expectedRevision:0}))>248000)return {project,applied:false};
 const base=validateProject(next),technical=auditGeneratedWebsite(next);
 if(!base.valid||!technical.valid||pages.some(([path])=>!inspectPublicationSource(next,path).ok))return {project,applied:false};
 const manifest=Object.keys(next).sort().map(path=>({path,bytes:Buffer.byteLength(next[path]),sha256:createHash('sha256').update(next[path]).digest('hex')}));
 return {project:{...project,files:next,manifest,validation:{valid:true,errors:[],technical}},applied:true,pages:pages.map(([path])=>path)};
}
