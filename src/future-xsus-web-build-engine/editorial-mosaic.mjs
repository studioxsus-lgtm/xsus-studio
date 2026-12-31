// V16.7: original editorial composition of three adjacent grounded text sections.
// A long lead spans two rows, two short supporting sections form an editorial rail.
// No wrappers, hidden content, changed links, new assets or executable code.
import {createHash} from 'node:crypto';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
import {resolveAssistantPage} from './assistant-edits.mjs';
import {clearDynamicLayout,dynamicLayoutCss} from './dynamic-layout.mjs';
const fold=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
const decode=s=>s.replace(/&(?:amp|lt|gt|quot|#39);/g,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[m]));
const directive=/^\s*(?:Editorial mosaic|Mozaiku editorial|Mosa[iï]que [eé]ditoriale)\s*:\s*(.*?)\s*$/iu;
const prefix=/^\s*(?:Editorial mosaic on page|Mozaiku editorial n[eë] faqen|Mosa[iï]que [eé]ditoriale sur la page)\b/iu;
const target=/^\s*(?:Editorial mosaic on page|Mozaiku editorial n[eë] faqen|Mosa[iï]que [eé]ditoriale sur la page)\s+"([^"<>\u0000-\u001f]{1,120})"\s*:\s*"([^"<>\u0000-\u001f]{1,160})"\s*\|\s*"([^"<>\u0000-\u001f]{1,160})"\s*\|\s*"([^"<>\u0000-\u001f]{1,160})"\s*$/iu;
const question={
 en:'Specify Editorial mosaic: adaptive (or off), optionally Editorial mosaic on page "Home": "Lead heading" | "First note" | "Second note". Choose three adjacent informational sections without fixed layouts or controls.',
 sq:'Përcakto Mozaiku editorial: adaptiv (ose jo), sipas dëshirës Mozaiku editorial në faqen "Kreu": "Titulli kryesor" | "Shënimi i parë" | "Shënimi i dytë". Zgjidh tri seksione informative radhazi, pa kompozim të fiksuar ose kontrolle.',
 fr:'Précisez Mosaïque éditoriale : adaptative (ou désactivée), éventuellement Mosaïque éditoriale sur la page "Accueil" : "Titre principal" | "Première note" | "Deuxième note". Choisissez trois sections informatives consécutives sans mise en page imposée ni contrôles.'
};
export const editorialMosaicQuestion=l=>({questions:[question[l]]});
export function parseEditorialMosaic(prompt,l='en'){
 if(typeof prompt!=='string'||!Object.hasOwn(question,l))throw TypeError('Invalid editorial mosaic request');
 const modes=[],targets=[],rest=[];
 for(const line of prompt.split(/\r?\n/)){
  const m=directive.exec(line);if(m){const v=fold(m[1]),mode=/^(adaptive|adaptiv[ei]?|adaptative?)$/.test(v)?'adaptive':/^(off|jo|none|non|desactivee?)$/.test(v)?'off':null;if(!mode)return editorialMosaicQuestion(l);modes.push(mode);continue}
  if(prefix.test(line)){const t=target.exec(line);if(!t||t.slice(1).some(x=>!x.trim()))return editorialMosaicQuestion(l);const headings=t.slice(2).map(x=>x.trim());if(new Set(headings.map(fold)).size!==3)return editorialMosaicQuestion(l);targets.push({page:t[1].trim(),headings});continue}
  rest.push(line);
 }
 if(modes.length>1||targets.length>6||modes[0]==='off'&&targets.length)return editorialMosaicQuestion(l);
 const explicit=!!modes.length||!!targets.length,mode=modes[0]??(targets.length?'adaptive':'off'),clean=rest.join('\n');
 if(explicit&&!clean.trim())return editorialMosaicQuestion(l);
 const normalized=clean.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 const intro=normalized.split(/^\s*(?:#+\s*)?(?:website pages|pages|website sections|sections|faqet(?: e website-it)?|seksionet|pages du site|sections du site)\s*:/im)[0];
 if(mode==='adaptive'&&(/^\s*(?:layout|page layout|kompozimi|mise en page)\s*:/im.test(intro)||/\b(?:single[- ]column|one column|two columns|three columns|nje kolone|dy kolona|tri kolona|une colonne|deux colonnes|trois colonnes|pa kolona|sans colonnes|without columns)\b/u.test(intro)||/^\s*(?:visual rhythm|ritmi vizual|rythme visuel)\s*:\s*adapt/im.test(normalized)||/^\s*(?:visual focus on page|fokusi vizual ne faqen|focus visuel sur la page)\b/im.test(normalized)))return editorialMosaicQuestion(l);
 return {prompt:explicit?clean:prompt,mode,targets};
}
const sectionRe=/<section\b[^>]*>[\s\S]*?<\/section>/gi;
const attr=(tag,k)=>new RegExp('(?:^|\\s)'+k+'="([^"]*)"','i').exec(tag)?.[1];
const allowed=new Set(['xs-brief-section','xs-brief-about','xs-brief-custom','xs-brief-services','xs-brief-pricing','xs-original-reading','xs-original-split-reading','xs-original-equal-grid']);
const marker=/^xs-v167-(?:lead|note-a|note-b|width-[5-8])$/;
const opening=s=>/^<section\b[^>]*>/i.exec(s)?.[0];
function profile(s){
 const tag=opening(s),inner=tag?s.slice(tag.length,-10):'';
 if(!tag||!attr(tag,'aria-labelledby')||attr(tag,'data-section-kind')!=='features'||/\b(?:hidden\b|style=|data-xs-)/i.test(tag)||(attr(tag,'class')??'').split(/\s+/).filter(Boolean).some(c=>!allowed.has(c)))return null;
 const h=/^<h2\b[^>]*>([^<>]+)<\/h2>((?:<p>[^<>]+<\/p>){1,6})$/i.exec(inner);
 if(!h||/<[^>]*\b(?:hidden|style|on[a-z]+|data-xs-[a-z-]+)=/i.test(inner))return null;
 const heading=decode(h[1]),body=decode(h[2].replace(/<[^>]+>/g,' ')),words=(body.match(/[\p{L}\p{N}]+/gu)??[]).length;
 if(!words||heading.length>160||words>220)return null;
 return {heading,words,load:Math.max(3,words+Math.ceil([...heading].length/6))};
}
// Width derives from lead vs combined support burden (bounded 5–8 of 12).
export function mosaicWidth(items){const [lead,a,b]=items.map(x=>Math.sqrt(x.load));return Math.min(8,Math.max(5,Math.round(12*lead/(lead+Math.max(a,b)+.25*Math.min(a,b)))))}
function stripMosaic(html){return html.replace(/<section\b[^>]*>/gi,tag=>tag.replace(/\s+class="([^"]*)"/g,(all,raw)=>{const vals=raw.split(/\s+/).filter(c=>!marker.test(c));return vals.length?' class="'+vals.join(' ')+'"':''}))}
export {stripMosaic as clearEditorialMosaic};
function planPage(html,targets){
 const clean=clearDynamicLayout(html),mains=[...clean.matchAll(/<main>([\s\S]*?)<\/main>/gi)];
 if(mains.length!==1||/<body\b[^>]*class="[^"]*(?:xs-assistant-page-|xs-redesign-layout-|xs-redesign-cards-)/.test(clean))return null;
 const main=mains[0][1],parts=[...main.matchAll(sectionRe)];
 if(parts.length<3||parts.length>40||(main.match(/<section\b/gi)??[]).length!==parts.length||(main.match(/<\/section>/gi)??[]).length!==parts.length)return null;
 const rows=parts.map(p=>profile(p[0])),groups=[],used=new Set();
 const adjacent=i=>i+2<parts.length&&[i,i+1].every(j=>main.slice(parts[j].index+parts[j][0].length,parts[j+1].index).trim()==='');
 const add=i=>{const indexes=[i,i+1,i+2],items=indexes.map(j=>rows[j]);if(!adjacent(i)||items.some(x=>!x)||indexes.some(j=>used.has(j)))return false;const width=mosaicWidth(items);indexes.forEach(j=>used.add(j));groups.push({sections:indexes,headings:items.map(x=>x.heading),width});return true};
 if(targets.length){for(const t of targets){const indices=t.headings.map(h=>rows.flatMap((r,i)=>r&&fold(r.heading)===fold(h)?[i]:[]));if(indices.some(a=>a.length!==1)||indices[1][0]!==indices[0][0]+1||indices[2][0]!==indices[0][0]+2||!add(indices[0][0]))return null}}
 else for(let i=0;i<rows.length-2;i++){const [lead,a,b]=rows.slice(i,i+3);if(lead&&a&&b&&lead.words>=20&&lead.load>=Math.max(a.load,b.load)*1.25&&add(i))i+=2}
 if(!groups.length)return null;
 groups.sort((a,b)=>a.sections[0]-b.sections[0]);
 return {clean,main,mains,parts,groups};
}
function plans(files,pref,pages){
 const requested=new Map();
 for(const t of pref.targets){const matches=pages?.filter(p=>fold(p.title)===fold(t.page))??[];let path;try{path=matches.length===1?matches[0].path:resolveAssistantPage(files,t.page)}catch{return null}if(!Object.hasOwn(files,path))return null;const arr=requested.get(path)??[];arr.push(t);requested.set(path,arr)}
 const result=[];
 for(const path of Object.keys(files).filter(p=>p.endsWith('.html')).sort()){if(requested.size&&!requested.has(path))continue;const p=planPage(files[path],requested.get(path)??[]);if(!p){if(requested.has(path))return null;continue}result.push({...p,path})}
 return result.length?result:null;
}
// Sibling adjacency and conservative guards disable the entire mosaic if
// a later edit inserts controls, hides a section or requests manual layout.
// Normal layout is retained below 1000px, including reading order.
const lead='section.xs-v167-lead',a='section.xs-v167-note-a',b='section.xs-v167-note-b';
const unsafeOwn='[hidden],[data-xs-feature],[class*="xs-ve-"],[class*="xs-assistant-scoped"],.xs-flex-stack,.xs-flex-split,.xs-flex-grid';
const unsafeInside='a,img,figure,form,input,button,select,textarea,details,table,meter,progress,[data-xs-collection],[data-xs-program],[data-xs-component],[data-xs-feature],[hidden],[class*="xs-ve-"],[class*="xs-assistant-scoped"]';
const root='body:not([class*="xs-assistant-page-"],[class*="xs-redesign-layout-"],[class*="xs-redesign-cards-"]) main:has(> '+lead+' + '+a+' + '+b+'):not(:has(>section[class*="xs-v167-"]:is('+unsafeOwn+'))):not(:has(>section[class*="xs-v167-"] :is('+unsafeInside+')))';
const start=lead+':has(+ '+a+' + '+b+')',first=start+' + '+a,second=lead+' + '+a+' + '+b;
const active=root+'>:is('+start+','+first+','+second+')';
export const editorialMosaicCss='\n/* XSUS V16.7 editorial mosaic */\n@media(min-width:1100px){'+
 root+'{display:grid!important;grid-template-columns:repeat(12,minmax(0,1fr))!important;grid-auto-flow:row;gap:clamp(.65rem,1.6vw,1.35rem);align-items:start;box-sizing:border-box;padding-inline:clamp(1rem,3vw,2.5rem)!important}'+
 root+'>*{grid-column:1/-1;min-width:0}'+
 active+'{display:flex!important;flex-direction:column;justify-content:center;align-self:stretch;width:100%!important;max-width:none!important;margin:0!important;min-width:0;min-height:0!important;box-sizing:border-box;overflow-wrap:anywhere;overflow:visible!important;padding:clamp(1.1rem,2vw,2.1rem)!important;text-align:start!important;background:var(--surface)!important;color:var(--fg)!important;border:1px solid var(--accent)!important;box-shadow:none!important;border-radius:.65rem!important}'+
 root+'>'+start+'.xs-v167-lead.xs-v167-lead{grid-row:span 2;border-inline-start:5px solid var(--accent)!important;justify-content:flex-start;padding:clamp(1.5rem,3vw,3rem)!important}'+
 active+'>h2{grid-column:auto!important;grid-row:auto!important;max-width:23ch!important;font-size:clamp(1.35rem,2.3vw,2.1rem)!important;line-height:1.16!important;margin:0 0 .75rem!important;text-wrap:balance;overflow-wrap:anywhere}'+
 root+'>'+start+'.xs-v167-lead.xs-v167-lead.xs-v167-lead>h2{font-size:clamp(1.8rem,3.8vw,3.8rem)!important}'+
 active+'>p{grid-column:auto!important;grid-row:auto!important;line-height:1.65!important;max-width:68ch!important;margin:.35rem 0!important}'+
 [5,6,7,8].map(n=>'.xs-v167-width-'+n+'{--xs-v167-col:'+(n+1)+'}').join('')+
 root+'>'+start+'{grid-column:1 / var(--xs-v167-col,7)}'+root+'>:is('+first+','+second+'){grid-column:var(--xs-v167-col,7) / -1}'+'}\n';
function compilePage(p){let main=p.main;const tokens=new Map();for(const g of p.groups){tokens.set(g.sections[0],['xs-v167-lead','xs-v167-width-'+g.width]);tokens.set(g.sections[1],['xs-v167-note-a','xs-v167-width-'+g.width]);tokens.set(g.sections[2],['xs-v167-note-b','xs-v167-width-'+g.width])}
 for(const [i,t] of [...tokens].sort((a,b)=>b[0]-a[0])){const part=p.parts[i],next=part[0].replace(/^<section\b[^>]*>/i,tag=>/\bclass="/.test(tag)?tag.replace(/\bclass="([^"]*)"/,(_,v)=>'class="'+v+' '+t.join(' ')+'"'):tag.replace(/>$/,' class="'+t.join(' ')+'">'));main=main.slice(0,part.index)+next+main.slice(part.index+part[0].length)}
 return p.clean.slice(0,p.mains[0].index)+'<main>'+main+'</main>'+p.clean.slice(p.mains[0].index+p.mains[0][0].length)
}
export function applyEditorialMosaic(project,pref,lang,pages){
 if(pref.mode!=='adaptive')return {project,groups:[]};
 if(project?.status!=='draft'||typeof project.files?.['design.css']!=='string'||project.files['design.css'].includes(editorialMosaicCss))return editorialMosaicQuestion(lang);
 const result=plans(project.files,pref,pages);if(!result)return editorialMosaicQuestion(lang);
 const files={...project.files},groups=result.flatMap(p=>p.groups.map(g=>({path:p.path,...g})));
 for(const p of result)files[p.path]=compilePage(p);
 // The old V7 grid has no remaining targets on these pages; remove only
 // its exact compiled layer when no page still uses it. Retain all other CSS.
 if(!Object.entries(files).some(([path,html])=>path.endsWith('.html')&&/\bxs-flow-(?:balanced|lead|reverse|trio)-/.test(html))&&files['design.css'].split(dynamicLayoutCss).length===2)files['design.css']=files['design.css'].replace(dynamicLayoutCss,'');
 files['design.css']+=editorialMosaicCss;
 const validation=validateProject(files),technical=auditGeneratedWebsite(files);
 if(!validation.valid||!technical.valid||Object.values(files).some(s=>s.length>250000)||Buffer.byteLength(JSON.stringify({files,expectedRevision:0}))>248000)return editorialMosaicQuestion(lang);
 const manifest=Object.keys(files).sort().map(path=>({path,bytes:Buffer.byteLength(files[path]),sha256:createHash('sha256').update(files[path]).digest('hex')}));
 return {project:{...project,files,manifest,validation:{valid:true,errors:[],technical}},groups};
}
export function verifyEditorialMosaic(files,groups,pref,pages){
 if(!Array.isArray(groups)||!groups.length||typeof files?.['design.css']!=='string'||files['design.css'].split(editorialMosaicCss).length!==2)return false;
 const tokens=Object.entries(files).filter(([path])=>path.endsWith('.html')).flatMap(([,html])=>[...html.matchAll(/\bclass="([^"]*)"/g)].flatMap(m=>m[1].split(/\s+/).filter(c=>c.startsWith('xs-v167-'))));if(tokens.length!==groups.length*6||tokens.some(c=>!marker.test(c)))return false;
 const clean={...files};for(const path of Object.keys(files).filter(p=>p.endsWith('.html')))clean[path]=stripMosaic(files[path]);
 const expected=plans(clean,pref,pages);if(!expected)return false;
 const rebuilt=expected.flatMap(p=>p.groups.map(g=>({path:p.path,...g})));if(JSON.stringify(rebuilt)!==JSON.stringify(groups))return false;
 for(const path of Object.keys(files).filter(p=>p.endsWith('.html'))){const p=expected.find(p=>p.path===path);if((p?compilePage(p):clean[path])!==files[path])return false}
 return true;
}
