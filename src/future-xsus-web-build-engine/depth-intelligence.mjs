// V7.9. Bounded procedural CSS 3D geometry, not an external 3D model service.
// Real six-face solids and a native keyboard/touch view-angle switch.
// No generated JavaScript, network assets, business data or new backend actions.
import {createHash} from 'node:crypto';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
import {inspectPublicationSource} from './publication.mjs';
const fold=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
export const depthStyles=Object.freeze(['sculpture','showcase','architecture','layers']);
const names=new Map(Object.entries({
 sculpture:'sculpture',skulpture:'sculpture',skulptura:'sculpture',sculptural:'sculpture',
 showcase:'showcase',product:'showcase',producte:'showcase',produkt:'showcase',produkte:'showcase',vitrine:'showcase',produit:'showcase',
 architecture:'architecture',architectural:'architecture',arkitekture:'architecture',arkitekturor:'architecture',arkitekturale:'architecture',
 layers:'layers',layered:'layers',shtresa:'layers',couches:'layers',
 auto:'auto',automatic:'auto',automatik:'auto',automatique:'auto',
 none:'none',off:'none',asnje:'none',aucun:'none',aucune:'none',sans:'none'
}));
const boundary=/^\s*(?:website (?:pages|structure|sections)|pages|sections|faqet(?: e website-it)?|struktura|seksionet|pages du site|structure du site|sections du site|faq component|komponent faq|composant faq|comparison table|tabele krahasimi|tableau comparatif|contact component|komponent kontakti|composant contact|data collection|koleksion te dhenash|collection de donnees|program|programi|programme|calculator|kalkulatori|calculateur|question|pyetje|row|rreshti|ligne|texte|text|title|titulli|titre)\s*:/im;
const label=/^(?:3d (?:style|visual style|scene|design)|(?:stili|dizajni|skena)(?: vizual)?(?: i| e)? 3d|(?:style|design|scene)(?: de la| du| des)? 3d)$/;
const negative=/\b(?:no|without|avoid|disable|pa|mos perdor|caktivizo|sans|pas de|desactivez)\s+(?:any\s+|elemente?\s+|elements?\s+)?3d\b/u;
const illustrationOff=/\b(?:no|without|avoid|pa|mos perdor|sans|pas de)\s+(?:illustrations?|ilustrime|generated (?:images|graphics)|imazhe te gjeneruara|images generees)\b/u;
const messages={en:'Choose a 3D style: sculpture, showcase, architecture, layers, auto or none. The engine creates abstract geometry, not a model of a real product or building.',sq:'Zgjidh stilin 3D: skulpturë, produkt, arkitekturë, shtresa, automatik ose asnjë. Motori krijon gjeometri abstrakte, jo model të një objekti real.',fr:'Choisissez un style 3D : sculpture, vitrine, architecture, couches, automatique ou aucun. Le moteur crée une géométrie abstraite, pas la réplique d’un objet réel.'};
export const depthCopy={
 en:{label:'Abstract 3D illustration',angle:'Change 3D viewing angle',alternate:'Alternate view'},
 sq:{label:'Ilustrim abstrakt 3D',angle:'Ndrysho këndin e pamjes 3D',alternate:'Pamje alternative'},
 fr:{label:'Illustration abstraite 3D',angle:'Changer l’angle de vue 3D',alternate:'Vue alternative'}
};
export function parseDepthPreference(prompt,language='en'){
 if(typeof prompt!=='string'||!messages[language])throw TypeError('Invalid 3D request');
 let stopped=false,explicit=null,off=false,noIllustration=false;const lines=[];
 for(const raw of prompt.split(/\r?\n/)){
  const line=fold(raw);if(boundary.test(line))stopped=true;
  const m=/^\s*([^:]{1,60})\s*:\s*(.*?)\s*$/u.exec(raw);
  if(!stopped&&m&&label.test(fold(m[1]))){
   const value=names.get(fold(m[2]));
   if(!value||explicit&&value!==explicit)return {status:'clarification_required',questions:[messages[language]]};
   explicit=value;continue;
  }
  if(!stopped){const scope=line.replace(/"[^"]*"|“[^”]*”|«[^»]*»/g,'');off||=negative.test(scope);noIllustration||=illustrationOff.test(scope)}
  lines.push(raw);
 }
 if((off||noIllustration)&&explicit&&!['none','auto'].includes(explicit))return {status:'clarification_required',questions:[messages[language]]};
 return {status:'ready',prompt:explicit?lines.join('\n').trim():prompt,style:off||noIllustration?'none':explicit,explicit:!!explicit||off};
}
const profiles={'fine-dining':'sculpture','family-dining':'sculpture','quick-service':'showcase','neighborhood-bistro':'sculpture','restaurant-general':'sculpture',restaurant:'sculpture',museum:'sculpture',heritage:'sculpture','museum-editorial':'sculpture','museum-cultural':'sculpture',retail:'showcase','bakery-cafe':'showcase','floral-studio':'sculpture',hospitality:'architecture','architecture-craft':'architecture',portfolio:'layers',education:'layers',professional:'layers','cycle-workshop':'layers','automotive-workshop':'layers'};
export function resolveDepthPlan(preference,{seed,positioning,sector,confidence}={}){
 if(preference?.status!=='ready'||preference.style==='none')return {status:'retain',reason:preference?.style==='none'?'owner-disabled':'disabled'};
 const explicit=depthStyles.includes(preference.style);
 if(!explicit&&preference.style!=='auto'&&(typeof seed!=='string'||!seed))return {status:'retain',reason:'disabled'};
 const style=explicit?preference.style:confidence==='ambiguous'?null:profiles[positioning]??profiles[sector];
 if(!style&&preference.style!=='auto')return {status:'retain',reason:'no-relevant-scene'};
 const selected=style??depthStyles[createHash('sha256').update('xs-depth:'+String(seed??'auto')).digest()[0]%depthStyles.length];
 // A fixed set of verified geometry recipes, with four bounded camera variants.
 const camera=createHash('sha256').update('xs-depth-camera:'+String(seed??selected)).digest()[0]%4;
 return {status:'selected',style:selected,camera,mode:explicit?'owner-preference':'semantic-profile'};
}
const marker='/* XSUS V7 spatial geometry */';
const sides=['front','back','right','left','top','bottom'];
function solid(n){return '<div class="xs-depth-solid xs-depth-solid-'+n+'">'+sides.map(s=>'<div class="xs-depth-face xs-depth-'+s+'"></div>').join('')+'</div>'}
function scene(plan,copy){
 const n=plan.style==='sculpture'?2:3;
 return '<div class="xs-depth-scene xs-depth-'+plan.style+' xs-depth-camera-'+plan.camera+'"><p class="xs-depth-label">'+copy.label+'</p><details class="xs-depth-angle"><summary>'+copy.angle+'</summary><p>'+copy.alternate+'</p></details><div class="xs-depth-stage" aria-hidden="true"><div class="xs-depth-world">'+Array.from({length:n},(_,i)=>solid(i+1)).join('')+'</div></div></div>';
}
const css=String.raw`
${marker}
main .xs-depth-scene{box-sizing:border-box;max-width:100%;width:100%;min-width:0;grid-column:1/-1;justify-self:stretch;align-self:stretch;position:relative;z-index:1;margin:1rem 0 0;padding:clamp(.65rem,2vw,1.2rem);border:1px solid var(--accent);border-radius:.7rem;background:var(--surface);color:var(--fg);text-align:left;overflow-wrap:anywhere;--xs-depth-y:-34deg;--xs-depth-x:-24deg}
main .xs-depth-scene.xs-depth-camera-1{--xs-depth-y:32deg;--xs-depth-x:-25deg}
main .xs-depth-scene.xs-depth-camera-2{--xs-depth-y:-45deg;--xs-depth-x:-18deg}
main .xs-depth-scene.xs-depth-camera-3{--xs-depth-y:40deg;--xs-depth-x:-32deg}
main .xs-depth-label{margin:.25rem 0;color:var(--fg);font-size:.875rem;font-weight:650}
main .xs-depth-scene>.xs-depth-angle{background:var(--bg);color:var(--fg);border:1px solid var(--accent);border-radius:.4rem;padding:0 .6rem;margin:.5rem 0;box-shadow:none}
main .xs-depth-scene>.xs-depth-angle>summary{cursor:pointer;min-height:44px;box-sizing:border-box;padding:.65rem .15rem;color:var(--fg);font-weight:600;overflow-wrap:anywhere}
main .xs-depth-scene>.xs-depth-angle>summary:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
main .xs-depth-angle>p{margin:0 0 .6rem;font-size:.875rem}
main .xs-depth-stage{display:grid;place-items:center;min-height:235px;overflow:hidden;perspective:640px;perspective-origin:50% 45%;background:radial-gradient(ellipse at 50% 65%,color-mix(in srgb,var(--accent) 17%,var(--surface)),var(--surface) 72%);border-radius:.5rem}
.xs-depth-world{position:relative;width:170px;height:170px;transform-style:preserve-3d;transform:rotateX(var(--xs-depth-x)) rotateY(var(--xs-depth-y))}
.xs-depth-angle[open]+.xs-depth-stage .xs-depth-world{transform:rotateX(-19deg) rotateY(calc(var(--xs-depth-y) + 115deg))}
.xs-depth-solid{position:absolute;width:var(--w);height:var(--h);left:50%;top:50%;transform:translate3d(calc(-50% + var(--px,0px)),calc(-50% + var(--py,0px)),var(--pz,0px));transform-style:preserve-3d;--w:72px;--h:72px;--d:72px;--tone:var(--accent)}
.xs-depth-face{position:absolute;left:50%;top:50%;width:var(--w);height:var(--h);box-sizing:border-box;background:color-mix(in srgb,var(--tone) 75%,var(--surface));border:1px solid color-mix(in srgb,var(--tone) 45%,var(--fg));backface-visibility:hidden}
.xs-depth-front{transform:translate(-50%,-50%) translateZ(calc(var(--d) / 2))}
.xs-depth-back{transform:translate(-50%,-50%) rotateY(180deg) translateZ(calc(var(--d) / 2));background:color-mix(in srgb,var(--tone) 55%,var(--bg))}
.xs-depth-right,.xs-depth-left{width:var(--d);background:color-mix(in srgb,var(--tone) 57%,var(--bg))}
.xs-depth-right{transform:translate(-50%,-50%) rotateY(90deg) translateZ(calc(var(--w) / 2))}
.xs-depth-left{transform:translate(-50%,-50%) rotateY(-90deg) translateZ(calc(var(--w) / 2))}
.xs-depth-top,.xs-depth-bottom{height:var(--d);background:color-mix(in srgb,var(--tone) 43%,var(--surface))}
.xs-depth-top{transform:translate(-50%,-50%) rotateX(90deg) translateZ(calc(var(--h) / 2))}
.xs-depth-bottom{transform:translate(-50%,-50%) rotateX(-90deg) translateZ(calc(var(--h) / 2))}
.xs-depth-sculpture .xs-depth-solid-1{--w:112px;--h:26px;--d:92px;--py:48px;--tone:var(--fg)}
.xs-depth-sculpture .xs-depth-solid-2{--w:58px;--h:96px;--d:48px;--py:-13px;transform:translate3d(-50%,-50%,0) translateY(-13px) rotateY(22deg)}
.xs-depth-showcase .xs-depth-solid-1{--w:78px;--h:84px;--d:64px;--px:-35px;--py:5px}
.xs-depth-showcase .xs-depth-solid-2{--w:48px;--h:47px;--d:50px;--px:37px;--py:23px;--pz:17px;--tone:var(--fg)}
.xs-depth-showcase .xs-depth-solid-3{--w:138px;--h:12px;--d:100px;--py:53px;--tone:var(--fg)}
.xs-depth-architecture .xs-depth-solid-1{--w:52px;--h:110px;--d:53px;--px:-40px;--py:-10px}
.xs-depth-architecture .xs-depth-solid-2{--w:68px;--h:63px;--d:65px;--px:29px;--py:14px;--pz:10px;--tone:var(--fg)}
.xs-depth-architecture .xs-depth-solid-3{--w:145px;--h:14px;--d:112px;--py:53px}
.xs-depth-layers .xs-depth-solid-1{--w:108px;--h:12px;--d:89px;--py:42px}
.xs-depth-layers .xs-depth-solid-2{--w:94px;--h:12px;--d:77px;--py:1px;--tone:var(--fg)}
.xs-depth-layers .xs-depth-solid-3{--w:78px;--h:12px;--d:65px;--py:-40px}
@media(prefers-reduced-motion:no-preference){body:not(.xs-motion-none) .xs-depth-world{transition:transform 300ms ease-out}}
@media(prefers-reduced-motion:reduce){.xs-depth-world{transition:none!important}}
@media(min-width:850px){main .xs-depth-scene{display:grid;grid-template-columns:minmax(0,.8fr) minmax(0,1.2fr);grid-template-rows:1fr 1fr;column-gap:1.2rem;align-items:center}main .xs-depth-label{align-self:end}main .xs-depth-angle{grid-column:1;align-self:start}main .xs-depth-stage{grid-column:2;grid-row:1/3;min-height:260px}.xs-depth-world{scale:1.12}}
@media(max-width:600px){main .xs-depth-stage{min-height:220px}.xs-depth-world{scale:.78}}
@supports not (transform-style:preserve-3d){.xs-depth-scene>.xs-depth-angle{display:none}.xs-depth-world{transform:none!important}.xs-depth-face:not(.xs-depth-front){display:none}.xs-depth-front{transform:translate(-50%,-50%)}}
`;
const hero=/<section\b[^>]*(?:data-section-kind="hero"|class="[^"]*\bxs-brief-hero\b[^"]*")[^>]*>[\s\S]*?<\/section>/i;
export function applyDepthIntelligence(project,plan,language='en'){
 const html=project?.files?.['index.html'];if(project?.status!=='draft'||plan?.status!=='selected'||!depthStyles.includes(plan.style)||!Number.isInteger(plan.camera)||plan.camera<0||plan.camera>3||!depthCopy[language]||typeof html!=='string'||typeof project.files['design.css']!=='string')return {project,applied:false};
 if(html.includes('class="xs-depth-scene ')||project.files['design.css'].includes(marker))return {project,applied:false};
 const match=hero.exec(html);if(!match)return {project,applied:false};
 // Insert as the final hero child (full-width grid row), not a sibling
 // between canonical sections: section reordering must remain valid.
 const end=match.index+match[0].length-'</section>'.length;
 const files={...project.files,'index.html':html.slice(0,end)+scene(plan,depthCopy[language])+html.slice(end),'design.css':project.files['design.css']+'\n'+css};
 if(Object.values(files).some(s=>s.length>250000)||Buffer.byteLength(JSON.stringify({files,expectedRevision:0}))>248000)return {project,applied:false};
 const base=validateProject(files),audit=auditGeneratedWebsite(files);if(!base.valid||!audit.valid||!inspectPublicationSource(files,'index.html').ok)return {project,applied:false};
 const manifest=Object.keys(files).sort().map(path=>({path,bytes:Buffer.byteLength(files[path]),sha256:createHash('sha256').update(files[path]).digest('hex')}));
 return {project:{...project,files,manifest,validation:{valid:true,errors:[],technical:audit}},applied:true,solids:plan.style==='sculpture'?2:3};
}
