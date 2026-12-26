// V7 phase 3: adaptive whole-page composition of adjacent, already-generated
// static sections. No nodes are moved, duplicated, hidden or wrapped. Features,
// links, content, identifiers, payment policies and runtime scripts stay intact.
import {createHash} from 'node:crypto';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
const pairs={
 balanced:['xs-flow-balanced-start','xs-flow-balanced-end',6,6],
 lead:['xs-flow-lead-start','xs-flow-lead-end',8,4],
 reverse:['xs-flow-reverse-start','xs-flow-reverse-end',4,8]
};
const trio=['xs-flow-trio-start','xs-flow-trio-middle','xs-flow-trio-end'];
const marker='/* XSUS V7 dynamic page layout */';
const flowTokens=new Set([...Object.values(pairs).flatMap(v=>v.slice(0,2)),...trio]);
const fold=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
const attr=(tag,k)=>new RegExp('(?:^|\\s)'+k+'="([^"]*)"','i').exec(tag)?.[1];
const classes=tag=>(attr(tag,'class')??'').split(/\s+/).filter(Boolean);
const tags=new Set(['h2','h3','p','strong','em','b','i','div','article','span','ul','ol','li','a']);
const sectionRe=/<section\b[^>]*>[\s\S]*?<\/section>/gi;
const mainRe=/<main>([\s\S]*?)<\/main>/gi;
const wordCount=html=>(html.replace(/<[^>]*>/g,' ').replace(/&[a-z#0-9]+;/gi,' ').match(/[\p{L}\p{N}]+/gu)??[]).length;
function explicitLayout(prompt){
 const scope=fold(prompt).split(/^\s*(?:website structure|website sections|sections|pages|website pages|seksionet|struktura(?: e website-it)?|faqet(?: e website-it)?|structure du site|sections du site|pages du site)\s*:/im)[0].slice(0,1800).replace(/"[^"]*"|“[^”]*”|«[^»]*»/gu,' ');
 // Preserve user-controlled page layout including explicit single columns,
 // stacks, exact grids, or a request to avoid side-by-side sections.
 return /(?:^|\n)\s*(?:layout|page layout|page composition|kompozimi|kompozimi i faqes|mise en page|composition de la page)\s*:/m.test(scope)||
 /\b(?:single[- ]column|one column|two columns|three columns|stacked layout|sections (?:in|on) (?:one|two|three) columns|nje kolone|dy kolona|tri kolona|tre kolona|seksionet njera pas tjetres|une colonne|deux colonnes|trois colonnes|sections empilees|no columns|without columns|pa kolona|sans colonnes|no side.by.side|not side.by.side)\b/u.test(scope);
}
function profile(section,index){
 const start=/<section\b[^>]*>/i.exec(section)?.[0];if(!start)return null;
 const cl=classes(start),kind=attr(start,'data-section-kind');
 if(kind!==undefined&&kind!=='features'||kind===undefined&&index===0)return null;
 if((attr(start,'id')??'').startsWith('xs-')||cl.some(c=>!['xs-brief-section','xs-brief-about','xs-brief-custom','xs-brief-services','xs-brief-pricing','xs-original-reading','xs-original-split-reading','xs-original-equal-grid'].includes(c))||!attr(start,'aria-labelledby')||/\b(?:data-xs-|hidden\b|style=)/i.test(start)||cl.some(c=>/^xs-(?:flow-|ve-|assistant-scoped|flex-(?:stack|split|grid)|original-(?:index-grid|lead-grid|question-list|action-band)|brief-(?:hero|gallery|support|events|faq|mission|contact|booking|reservations|catalog|products|menu)|library-|program-|filter-)/.test(c)))return null;
 const inner=section.slice(start.length,-10);
 if(/<section\b|\bdata-xs-|\b(?:hidden\b|style=|contenteditable\b)|class="[^"]*(?:xs-library|xs-owner-cover|xs-brief-actions|xs-hero-actions|xs-site-architecture|xs-ve-|xs-assistant-scoped)/i.test(inner))return null;
 const found=[...inner.matchAll(/<\/?([a-z][a-z0-9-]*)\b[^>]*>/gi)];if(found.some(m=>!tags.has(m[1].toLowerCase())))return null;
 const heading=/<h2\b[^>]*>([^<>]+)<\/h2>/i.exec(inner)?.[1];
 const words=wordCount(inner),articles=(inner.match(/<article\b/gi)??[]).length,links=(inner.match(/<a\b/gi)??[]).length;
 if(!heading||heading.length>150||words<4||words>95||articles>1||links>2||!/<p\b/i.test(inner))return null;
 return {words,articles,links,weight:words+articles*18+links*8,short:words<=24&&articles===0&&links===0};
}
function addToken(section,token){
 return section.replace(/<section\b[^>]*>/i,tag=>attr(tag,'class')!==undefined?tag.replace(/\bclass="([^"]*)"/i,(_,v)=>'class="'+v+' '+token+'"'):tag.replace(/>$/,' class="'+token+'">'));
}
// Source is exclusively compiler-generated. Reject nested sections and require
// byte-adjacency, so a search/form/navigation or other block is never crossed.
export function planDynamicPage(html){
 const mains=[...html.matchAll(mainRe)];if(mains.length!==1)return {html,groups:[]};
 const main=mains[0][1],sections=[...main.matchAll(sectionRe)];
 if(sections.length<2||sections.length>40||(main.match(/<section\b/gi)??[]).length!==sections.length||(main.match(/<\/section>/gi)??[]).length!==sections.length||sections.some(s=>/<section\b[^>]*>[\s\S]*<section\b/i.test(s[0])))return {html,groups:[]};
 const profiles=sections.map((s,i)=>profile(s[0],i)),adjacent=(i,j)=>j<sections.length&&main.slice(sections[i].index+sections[i][0].length,sections[j].index).trim()==='';
 const tokens=new Map(),groups=[];
 for(let i=0;i<sections.length;){
  const a=profiles[i],b=profiles[i+1],c=profiles[i+2];
  if(!a||!b||!adjacent(i,i+1)){i++;continue}
  if(a.short&&b.short&&c?.short&&adjacent(i+1,i+2)){
   trio.forEach((v,j)=>tokens.set(i+j,v));groups.push({kind:'trio',sections:[i,i+1,i+2],columns:[4,4,4]});i+=3;continue;
  }
  let kind;
  if(a.weight>=b.weight*1.65&&b.weight<=33)kind='lead';
  else if(b.weight>=a.weight*1.65&&a.weight<=33)kind='reverse';
  else if(a.weight<=65&&b.weight<=65)kind='balanced';
  if(!kind){i++;continue}
  const [left,right,x,y]=pairs[kind];tokens.set(i,left);tokens.set(i+1,right);groups.push({kind,sections:[i,i+1],columns:[x,y]});i+=2;
 }
 if(!groups.length)return {html,groups};
 let result=main;for(const [i,t] of [...tokens].reverse()){const s=sections[i];result=result.slice(0,s.index)+addToken(s[0],t)+result.slice(s.index+s[0].length)}
 return {html:html.slice(0,mains[0].index)+'<main>'+result+'</main>'+html.slice(mains[0].index+mains[0][0].length),groups};
}
// Runtime CSS checks adjacency and explicit owner edits again. If a grouped
// section is removed, hidden, moved or made interactive, incomplete groups
// revert to ordinary full-width stacking. DOM/focus order is never changed.
const unsafeOwn='[hidden],[data-xs-feature],[class*="xs-ve-"],.xs-assistant-scoped,.xs-flex-stack,.xs-flex-split,.xs-flex-grid';
const unsafeInside='form,input,button,select,textarea,details,table,meter,progress,[data-xs-collection],[data-xs-program],[data-xs-component],[data-xs-feature],[hidden],[class*="xs-ve-"],.xs-assistant-scoped,.xs-library-grid,.xs-owner-cover';
const part=t=>'section.'+t;
const chains=Object.values(pairs).map(([a,b])=>part(a)+' + '+part(b));
chains.push(trio.map(part).join(' + '));
// CSS forbids nested :has(). Use sibling chains to activate the grid and
// separate page-level guards. Any manual or interactive change within a
// previously grouped section conservatively disables the entire dynamic grid.
const root='body:not([class*="xs-assistant-page-"],[class*="xs-redesign-layout-"],[class*="xs-redesign-cards-"]) main:has(> :is('+chains.join(',')+')):not(:has(>section[class*="xs-flow-"]:is('+unsafeOwn+'))):not(:has(>section[class*="xs-flow-"] :is('+unsafeInside+')))';
const active=[];
for(const [a,b,x,y] of Object.values(pairs)){
 active.push([part(a)+':has(+ '+part(b)+')',x],[part(a)+' + '+part(b),y]);
}
const trioChain=trio.map(part).join(' + '),trioStart=part(trio[0])+':has(+ '+part(trio[1])+' + '+part(trio[2])+')';
active.push([trioStart,4],[trioStart+' + '+part(trio[1]),4],[trioChain,4]);
export const dynamicLayoutCss='\n'+marker+'\n@media(min-width:1000px){'+
 root+'{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));column-gap:clamp(.8rem,2vw,1.8rem);align-items:start}'+
 ':where('+root+')>*{grid-column:1/-1;min-width:0}'+
 root+'>section{width:100%;min-width:0}'+
 [4,6,8].map(n=>root+'>:is('+active.filter(([,v])=>v===n).map(([m])=>m).join(',')+'){grid-column:span '+n+';width:100%;max-width:none;min-width:0;align-self:stretch;margin:0 0 1.15rem;display:block;padding:clamp(1rem,2.4vw,2.2rem);overflow-wrap:anywhere;box-sizing:border-box}').join('')+
 '}\n';
export function clearDynamicLayout(html){
 return html.replace(/<section\b[^>]*>/gi,tag=>tag.replace(/\s+class="([^"]*)"/i,(raw,v)=>{
  const next=v.split(/\s+/).filter(c=>!flowTokens.has(c));return next.length?' class="'+next.join(' ')+'"':'';
 }));
}
export function applyDynamicLayout(project,prompt){
 if(project?.status!=='draft'||explicitLayout(prompt)||typeof project.files?.['design.css']!=='string')return {project,groups:[]};
 const files={...project.files},groups=[];
 for(const path of Object.keys(files).filter(p=>p.endsWith('.html'))){
  const next=planDynamicPage(files[path]);if(!next.groups.length)continue;
  files[path]=next.html;groups.push(...next.groups.map(g=>({...g,path})));
 }
 if(!groups.length)return {project,groups};
 if(files['design.css'].includes(marker))return {project,groups:[]};
 files['design.css']+=dynamicLayoutCss;
 // Respect the existing publishing limit and retain the prior valid draft if
 // a new layout cannot be safely represented. No half-applied composition.
 if(files['design.css'].length>250000)return {project,groups:[]};
 const base=validateProject(files),audit=auditGeneratedWebsite(files);
 if(!base.valid||!audit.valid)return {project,groups:[]};
 const manifest=Object.keys(files).sort().map(path=>({path,bytes:Buffer.byteLength(files[path]),sha256:createHash('sha256').update(files[path]).digest('hex')}));
 return {project:{...project,files,manifest,validation:{valid:true,errors:[],technical:audit}},groups};
}
