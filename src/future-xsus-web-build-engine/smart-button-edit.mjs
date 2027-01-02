// Named internal calls to action. Never transform transaction/form controls,
// arbitrary links, navigation menus, or user-supplied scripts.
import {posix} from 'node:path';
import {resolveAssistantPage,validateAssistantFocus} from './assistant-edits.mjs';
import {readSeo} from './seo.mjs';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
import {inspectPublicationSource} from './publication.mjs';
import {clarificationError} from './requirements-intent.mjs';
export const smartButtonKinds=['add-button','style-button','move-button','remove-button'];
const q='"([^"<>\\r\\n]{1,120})"';
const pattern=s=>new RegExp('^'+s+'[.!]?$','iu');
const rules=[
 ['add-button',pattern('shto (?:nj[eë] )?buton(?:in)? '+q+' n[eë] faqen '+q+',? n[eë] seksionin '+q+',? (?:q[eë] (?:lidhet me|hap)|me lidhje te) faqen '+q+'(?:,? te seksioni '+q+')?')],
 ['add-button',pattern('add (?:a )?button '+q+' on page '+q+',? in section '+q+',? (?:linking to|linked to|that opens) page '+q+'(?:,? (?:in|at|to) section '+q+')?')],
 ['add-button',pattern('ajoutez (?:un )?bouton '+q+' sur la page '+q+',? dans la section '+q+',? (?:vers|li[eé] [àa]) la page '+q+'(?:,? dans la section '+q+')?')],
 ['style-button',pattern('b[eë]je butonin '+q+' n[eë] faqen '+q+' (t[eë] rrumbullakosur|me kontur|t[eë] mbushur|katror)')],
 ['style-button',pattern('make (?:the )?button '+q+' on page '+q+' (rounded|outline|solid|square)')],
 ['style-button',pattern('rendez le bouton '+q+' sur la page '+q+' (arrondi|contour|plein|carr[eé])')],
 ['move-button',pattern('zhvendos butonin '+q+' n[eë] faqen '+q+' n[eë] seksionin '+q+' (posht[eë] titullit|n[eë] fund)')],
 ['move-button',pattern('move (?:the )?button '+q+' on page '+q+' (?:to|into) section '+q+' (below the heading|at the end)')],
 ['move-button',pattern('d[eé]placez le bouton '+q+' sur la page '+q+' dans la section '+q+' (sous le titre|[àa] la fin)')],
 ['remove-button',pattern('hiq butonin '+q+' nga faqja '+q)],
 ['remove-button',pattern('remove (?:the )?button '+q+' from page '+q)],
 ['remove-button',pattern('supprimez le bouton '+q+' de la page '+q)]
];
const fold=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dec=v=>String(v).replace(/&(?:amp|lt|gt|quot|#39);/g,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[m]??m));
const styleMap={'te rrumbullakosur':'rounded','me kontur':'outline','te mbushur':'solid','katror':'square',rounded:'rounded',outline:'outline',solid:'solid',square:'square',arrondi:'rounded',contour:'outline',plein:'solid',carre:'square'};
export function parseSmartButtonEdit(prompt){
 if(typeof prompt!=='string'||prompt.length>1200)return null;
 const normalized=prompt.trim().replace(/[“”«»]/g,'"');
 for(const [kind,re] of rules){const m=re.exec(normalized);if(!m)continue;const [,button,target,a,b,c]=m;
  if(!button.trim()||!target.trim())return null;
  return {kind,button:button.trim(),target:target.trim(),...(kind==='add-button'?{section:a.trim(),destination:b.trim(),destinationSection:c?.trim()}:kind==='style-button'?{style:styleMap[fold(a)]}:kind==='move-button'?{section:a.trim(),position:/^(poshte titullit|below the heading|sous le titre)$/.test(fold(b))?'heading':'end'}:{})};
 }
 return null;
}
const cssMarker='/* XSUS smart calls to action */';
const css=`\n${cssMarker}\nbody main .xs-smart-action{margin-block:1rem;grid-column:1/-1;min-width:0}body main a.xs-smart-button{display:inline-flex!important;align-items:center;justify-content:center;min-height:44px;min-width:44px;box-sizing:border-box;max-width:100%;padding:.65rem 1.15rem;white-space:normal;overflow-wrap:anywhere;line-height:1.35;font-weight:700;text-decoration:none;background:var(--accent);color:var(--bg);border:1px solid var(--accent);border-radius:.5rem}body main a.xs-smart-button:hover{text-decoration:underline}body main a.xs-smart-button:focus-visible{outline:2px solid currentColor;outline-offset:3px}body main a.xs-smart-outline{background:transparent!important;color:var(--accent)!important;border-color:var(--accent)!important}body main a.xs-smart-solid{background:var(--accent)!important;color:var(--bg)!important;border-color:var(--accent)!important}body main a.xs-smart-rounded{border-radius:2rem!important}body main a.xs-smart-square{border-radius:.15rem!important}\n`;
const questions={en:'Choose one existing page, unique section or ordinary navigation button by its exact label. Protected actions cannot be edited this way.',sq:'Zgjidh një faqe ekzistuese, seksion unik ose buton navigimi me emrin e saktë. Butonat e funksioneve të mbrojtura nuk ndryshohen kështu.',fr:'Choisissez une page existante, une section unique ou un bouton de navigation par son libellé exact. Les actions protégées ne peuvent pas être modifiées ainsi.'};
const attr=(s,k)=>new RegExp('(?:^|\\s)'+k+'="([^"]*)"','i').exec(s)?.[1];
const replace=(s,m,v)=>s.slice(0,m.index)+v+s.slice(m.index+m[0].length);
function unique(items,fail){if(items.length!==1)fail();return items[0]}
function mainOf(html,fail){return unique([...html.matchAll(/<main\b[^>]*>[\s\S]*?<\/main>/gi)],fail)}
function sectionOf(html,name,fail){const main=mainOf(html,fail);const sections=[...main[0].matchAll(/<section\b([^<>]*)>[\s\S]*?<\/section>/gi)].filter(m=>!/<section\b/i.test(m[0].slice(m[0].indexOf('>')+1))&&fold(dec(/<h2\b[^>]*>([^<>]+)<\/h2>/i.exec(m[0])?.[1]??''))===fold(name));return {main,section:unique(sections,fail)}}
function safeTarget(files,from,op,fail){const path=resolveAssistantPage(files,op.destination);let fragment='';if(op.destinationSection){const {section}=sectionOf(files[path],op.destinationSection,fail);const id=attr(section[1],'id')??attr(/<h2\b[^>]*>/i.exec(section[0])?.[0]??'','id');if(!id||! /^[a-zA-Z0-9_-]+$/.test(id)||[...files[path].matchAll(/\bid="([^"]+)"/g)].filter(m=>m[1]===id).length!==1)fail();fragment='#'+id}return (path===from&&fragment?'':posix.relative(posix.dirname(from),path))+fragment}
function addAt(html,sectionName,block,position,fail){const {main,section}=sectionOf(html,sectionName,fail);if(/\bdata-xs-(?:feature|component|filter|program|calculator|workflow)\b/i.test(section[1]))fail();const edited=position==='heading'?section[0].replace(/<\/h2>/i,()=>'</h2>'+block):section[0].replace(/<\/section>$/i,()=>block+'</section>');return replace(html,main,replace(main[0],section,edited))}
const action=(href,label)=>'<div class="xs-smart-action"><a class="xs-hero-link xs-smart-button" href="'+esc(href)+'">'+esc(label)+'</a></div>';
export function prepareSmartButtonEdit(original,prompt,language='en'){
 const op=parseSmartButtonEdit(prompt);if(!op)return null;
 const fail=()=>{throw clarificationError([questions[language]??questions.en])};
 let path;try{path=resolveAssistantPage(original,op.target)}catch{fail()}
 if(!validateProject(original).valid||typeof original['design.css']!=='string')fail();
 const files={...original},html=original[path],main=mainOf(html,fail);
 const candidates=[...main[0].matchAll(/<a\b([^<>]*)>([^<>]+)<\/a>/gi)].filter(a=>fold(dec(a[2]))===fold(op.button));
 if(op.kind==='add-button'){
  if(candidates.length)fail();let href;try{href=safeTarget(files,path,op,fail)}catch{fail()}
  files[path]=addAt(html,op.section,action(href,op.button),'end',fail);
 }else if(op.kind==='style-button'){
  const a=unique(candidates,fail),classes=attr(a[1],'class')?.split(/\s+/)??[];
  if(!classes.some(c=>['xs-hero-link','xs-brief-button'].includes(c))||/\bdata-xs-|\b(?:onclick|target|download)=/i.test(a[1])||!attr(a[1],'href')||!op.style)fail();
  const group=['outline','solid'].includes(op.style)?['xs-smart-outline','xs-smart-solid']:['xs-smart-rounded','xs-smart-square'];
  const next=classes.filter(c=>!group.includes(c));next.push('xs-smart-'+op.style);const changed='<a'+a[1].replace(/\bclass="[^"]*"/i,()=> 'class="'+next.join(' ')+'"')+'>'+a[2]+'</a>';
  files[path]=replace(html,main,replace(main[0],a,changed));
 }else{
  // Only a button in our exact generated standalone wrapper may be moved or removed.
  const a=unique(candidates,fail);if(!attr(a[1],'class')?.split(/\s+/).includes('xs-smart-button')||/\bdata-xs-|\b(?:onclick|target|download)=/i.test(a[1]))fail();
  const wrapper=unique([...main[0].matchAll(/<div class="xs-smart-action"><a\b[^<>]*>[^<>]+<\/a><\/div>/gi)].filter(m=>m[0].includes(a[0])),fail);
  files[path]=replace(html,main,replace(main[0],wrapper,''));
  if(op.kind==='move-button')files[path]=addAt(files[path],op.section,wrapper[0],op.position,fail);
 }
 if(['add-button','style-button'].includes(op.kind)&&!files['design.css'].includes(cssMarker))files['design.css']+=css;
 if(files[path]===html&&files['design.css']===original['design.css'])throw TypeError('No changes');
 if(!validateProject(files).valid||!auditGeneratedWebsite(files).valid||!inspectPublicationSource(files,path).ok)fail();
 return {files,operations:[{kind:op.kind,path}],focus:validateAssistantFocus(files,{kind:'page',path,name:readSeo(files[path]).heading})};
}
