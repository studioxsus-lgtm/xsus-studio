// Reviewed, bounded edits of existing static content. No model is allowed to
// rewrite source arbitrarily, change an operational record, or invent content.
import {posix} from 'node:path';
import {pageWebsiteFeature} from './website-operations.mjs';
import {resolveAssistantPage} from './assistant-edits.mjs';
import {clarificationError} from './requirements-intent.mjs';
const q='(?:"[^"\\n]+"|“[^”\\n]+”|«[^»\\n]+»)';
const ref='(?:'+q+'|[\\p{L}\\p{N}_./ -]{1,100}?)';
const page='(?:on (?:the )?page|in (?:the )?page|n[eë] faqen|sur la page|dans la page)';
const card='(?:card|kart[eë](?:n|s)?|carte)';
const section='(?:section|seksion(?:in|it)?)';
const article='(?:(?:the|la|le|a|an|nj[eë]|une|un)\\s+)?';
const fold=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase().replace(/\s+/gu,' ');
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const decode=v=>String(v).replace(/&(?:amp|lt|gt|quot|#39);/g,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[m]));
function value(v,max=200){const s=(v??'').trim().replace(/^(?:"([^"]+)"|“([^”]+)”|«([^»]+)»)$/u,(_,a,b,c)=>a??b??c).trim();if(!s||s.length>max||/[\u0000-\u001f]/u.test(s))throw TypeError('Unsupported contextual edit');return s}
const re=s=>new RegExp(s,'isu');
const ending='(?:\\s+'+page+'\\s+('+ref+'))?[.!]?$';
const atPage=m=>m?{target:value(m)}:{};
export function parseAdvancedConversation(command){
 let m;
 // Literal old/new text must be quoted so that conjunctions and scope are
 // never misinterpreted as instructions.
 m=re('^(?:replace|zevend[eë]so|z[eë]vend[eë]so|remplace(?:r|z)?)\\s+(?:(?:the text|text|tekstin|le texte)\\s+)?('+q+')\\s+(?:with|me|par)\\s+('+q+')(?:(?:\\s+(throughout the website|across the website|everywhere on the website|n[eë] t[eë] gjith[eë] website-in|n[eë] t[eë] gjith[eë] faqen|dans tout le site|sur tout le site))|(?:\\s+'+page+'\\s+('+ref+')))?[.!]?$').exec(command);
 if(m)return {kind:'replace-copy',old:value(m[1],1000),value:value(m[2],2000),all:!!m[3],...atPage(m[4])};
 m=re('^(?:move|place|zhvendos|l[eë]viz|d[eé]place(?:r|z)?)\\s+'+article+card+'\\s+('+q+')\\s+(before|after|para|pas|avant|apr[eè]s)\\s+'+article+'(?:'+card+'\\s+)?('+q+')'+ending).exec(command);
 if(m)return {kind:'move-card',section:value(m[1]),relative:value(m[3]),position:/^(?:before|para|avant)$/u.test(fold(m[2]))?'before':'after',...atPage(m[4])};
 m=re('^(?:move (?:it|this card|that card)|zhvendose|l[eë]vize|d[eé]placez cette carte)\\s+(before|after|para|pas|avant|apr[eè]s)\\s+'+article+card+'\\s+('+q+')[.!]?$').exec(command);
 if(m)return {kind:'move-card',cardFocus:true,relative:value(m[2]),position:/^(?:before|para|avant)$/u.test(fold(m[1]))?'before':'after'};
 m=re('^(?:remove|delete|fshi(?:j|ji)?|hiq|supprime(?:r|z)?)\\s+'+article+card+'\\s+('+q+')'+ending).exec(command);
 if(m)return {kind:'remove-card',section:value(m[1]),...atPage(m[2])};
 m=re('^(?:remove|delete|fshi(?:j|ji)?|hiq|supprime(?:r|z)?)\\s+'+article+section+'\\s+('+q+')'+ending).exec(command);
 if(m)return {kind:'remove-section',section:value(m[1]),...atPage(m[2])};
 if(/^(?:remove this section|delete this section|remove that section|hiq k[eë]t[eë] seksion|fshi k[eë]t[eë] seksion|supprimez cette section)[.!]?$/iu.test(command))return {kind:'remove-section',sectionFocus:true};
 if(/^(?:remove this card|delete this card|remove that card|hiq k[eë]t[eë] kart[eë]|fshi k[eë]t[eë] kart[eë]|supprimez cette carte)[.!]?$/iu.test(command))return {kind:'remove-card',cardFocus:true};
 m=re('^(?:duplicate|copy|kopjo|dyfisho|duplique(?:r|z)?|copiez)\\s+'+article+card+'\\s+('+q+')\\s+(?:as|si|sous le nom)\\s+('+q+')'+ending).exec(command);
 if(m)return {kind:'duplicate-card',section:value(m[1]),title:value(m[2],120),...atPage(m[3])};
 m=re('^(?:add|append|shto|ajoute(?:r|z)?)\\s+'+article+'(?:paragraph|paragraf(?:in)?|paragraphe)\\s+(?:to|in|n[eë]|dans)\\s+'+article+section+'\\s+('+q+')(?:\\s+'+page+'\\s+('+ref+'))?\\s*:\\s*(.+)$').exec(command);
 if(m)return {kind:'add-paragraph',section:value(m[1]),...atPage(m[2]),value:value(m[3],2000)};
 m=re('^(?:add|append|shto|ajoute(?:r|z)?)\\s+'+article+'(?:paragraph|paragraf(?:in)?|paragraphe)\\s+(?:there|aty|ici|dans cette section)\\s*:\\s*(.+)$').exec(command);
 if(m)return {kind:'add-paragraph',sectionFocus:true,value:value(m[1],2000)};
 return null
}
const messages={
 en:{target:'I could not identify one exact static section or card. Specify its exact title and page.',copy:'I could not find a unique matching plain paragraph. Quote its exact current text and specify the page; use “throughout the website” only to replace every matching static paragraph.',protected:'This content belongs to a feature, linked card, or non-plain block. Edit it in its own dashboard or choose a static content block.',links:'A button or other link still points to this section. Retarget that link before removing the section.',last:'Keep at least one card in this grid. Edit the last card instead.',relative:'Both cards must exist in the same static card grid. Specify their exact names.',focus:'First select an exact section or card by editing it, then use a follow-up.'},
 sq:{target:'Nuk identifikova një seksion ose kartë statike unike. Shkruaj emrin e saktë dhe faqen.',copy:'Nuk gjeta një paragraf unik me këtë tekst. Shkruaj tekstin aktual në thonjëza dhe faqen; përdor “në të gjithë website-in” vetëm për çdo paragraf statik që përputhet.',protected:'Kjo përmbajtje i përket një funksioni, karte me lidhje ose blloku jo të thjeshtë. Përdor panelin përkatës ose zgjidh përmbajtje statike.',links:'Një buton ose lidhje tjetër drejtohet te ky seksion. Ndrysho destinacionin para se ta heqësh seksionin.',last:'Duhet të mbetet të paktën një kartë në këtë grup. Modifiko kartën e fundit.',relative:'Të dyja kartat duhet të jenë në të njëjtin grup statik. Shkruaj emrat e saktë.',focus:'Së pari identifiko seksionin ose kartën me emër, pastaj përdor një kërkesë pasuese.'},
 fr:{target:'Je ne trouve pas une section ou carte statique unique. Indiquez son titre exact et sa page.',copy:'Je ne trouve pas un paragraphe unique correspondant. Citez le texte actuel exact et indiquez la page ; utilisez « dans tout le site » seulement pour remplacer tous les paragraphes statiques correspondants.',protected:'Ce contenu appartient à une fonctionnalité, une carte liée ou un bloc non simple. Utilisez son tableau de bord ou choisissez un bloc statique.',links:'Un bouton ou un autre lien pointe encore vers cette section. Changez sa destination avant de supprimer la section.',last:'Gardez au moins une carte dans cette grille. Modifiez plutôt la dernière carte.',relative:'Les deux cartes doivent appartenir à la même grille statique. Indiquez leurs titres exacts.',focus:'Identifiez d’abord une section ou une carte par son nom, puis utilisez une instruction de suivi.'}
};
const reject=(language,kind)=>{throw clarificationError([messages[language][kind]])};
const htmlPaths=files=>Object.keys(files).filter(p=>p.endsWith('.html'));
const mainOf=html=>{const m=[...html.matchAll(/<main\b[^>]*>[\s\S]*?<\/main>/gi)];return m.length===1?m[0][0]:null};
const sectionsOf=main=>[...main.matchAll(/<section\b[^>]*>[\s\S]*?<\/section>/gi)];
const heading=(markup,tag)=>{const m=[...markup.matchAll(new RegExp('<'+tag+'\\b[^>]*>([^<>]+)<\\/'+tag+'>','gi'))];return m.length===1?decode(m[0][1]):null};
const tag=markup=>markup.match(/^<[^>]+>/)?.[0]??'';
const protectedSection=markup=>/\bdata-xs-feature=|\bdata-xs-calculator=|\bxs-brief-(?:contact|booking|catalog|support|gallery|events)\b|\bxs-library-gallery\b|<form\b|<script\b|<template\b|<section\b/i.test(markup.slice(tag(markup).length))||/\bdata-xs-feature=|\bdata-xs-calculator=|\bxs-brief-(?:contact|booking|catalog|support|gallery|events)\b|\bxs-library-gallery\b/i.test(tag(markup));
const implicitFeature=(files,path)=>!/<body\b[^>]*\bdata-xs-flex(?:[\s>])/.test(files[path])&&['contact','booking','catalog'].some(k=>pageWebsiteFeature(path,files[path],k));
function targetPath(files,op,language){
 if(!op.target)return null;
 try{return resolveAssistantPage(files,op.target)}catch{reject(language,'target')}
}
function withMain(files,path,main,next){files[path]=files[path].replace(main,()=>next)}
function cardMatches(files,paths,name){
 const out=[];
 for(const path of paths){const main=mainOf(files[path]);if(!main)continue;
  for(const s of sectionsOf(main)){
   for(const a of s[0].matchAll(/<article\b[^>]*>[\s\S]*?<\/article>/gi)){
    const title=heading(a[0],'h3');if(title&&fold(title)===fold(name))out.push({path,main,section:s[0],card:a[0]});
   }
  }
 }
 return out;
}
function staticGrid(block,language){
 if(protectedSection(block))reject(language,'protected');
 const grids=[...block.matchAll(/<div\b[^<>]*\bclass="([^"]*)"[^<>]*>/gi)].filter(m=>m[1].split(/\s+/).some(c=>c==='items'||c==='xs-flex-cards'));
 if(grids.length!==1)reject(language,'protected');const open=grids[0],start=open.index+open[0].length,end=block.indexOf('</div>',start);
 if(end<0)reject(language,'protected');
 const body=block.slice(start,end),cards=[...body.matchAll(/<article\b[^>]*>[\s\S]*?<\/article>/gi)].map(m=>m[0]);
 if(!cards.length||cards.length>32||body.replace(/<article\b[^>]*>[\s\S]*?<\/article>/gi,'').trim()||cards.some(c=>!/^<article\b[^>]*\bclass="[^"]*\bitem\b[^"]*"[^>]*>\s*<h3\b[^>]*>[^<>]+<\/h3>\s*<p\b[^>]*>[^<>]*<\/p>\s*<\/article>$/i.test(c)||/\b(?:id|href|src|data-[\w-]+|on\w+)\s*=/i.test(c)))reject(language,'protected');
 return {start,end,cards};
}
function replaceCopy(files,op,path,language){
 if(op.old===op.value)reject(language,'copy');
 const paths=path?[path]:htmlPaths(files),needle=esc(op.old),replacement=esc(op.value);const updates=[];let total=0;
 for(const p of paths){
  const main=mainOf(files[p]);if(!main)continue;const masked=[];
  for(const m of main.matchAll(/<(form|script|style|template|nav|details)\b[^>]*>[\s\S]*?<\/\1>/gi))masked.push([m.index,m.index+m[0].length]);
  for(const m of sectionsOf(main))if(protectedSection(m[0]))masked.push([m.index,m.index+m[0].length]);
  let count=0;const next=main.replace(/<p\b([^>]*)>([^<>]*)<\/p>/gi,(raw,attrs,text,offset)=>{
   if(!text.includes(needle))return raw;
   if(implicitFeature(files,p)||masked.some(([a,b])=>offset>=a&&offset<b))reject(language,'protected');
   const parts=text.split(needle);count+=parts.length-1;
   return '<p'+attrs+'>'+parts.join(replacement)+'</p>';
  });
  if(count){total+=count;updates.push({path:p,main,next})}
 }
 if(!total||total>100||!op.all&&total!==1)reject(language,'copy');
 for(const u of updates)withMain(files,u.path,u.main,u.next);
 return {path:updates.length===1?updates[0].path:undefined,focus:null};
}
// A section deletion is allowed only for plain editorial content with at
// least one other section. Remove generated navigation anchors to it, but do
// not silently remove or redirect a CTA or any link from page content.
function removeStaticSection(files,path,main,block,language){
 if(implicitFeature(files,path)||protectedSection(block)||/data-section-kind="hero"|xs-brief-hero/i.test(tag(block))||/<(?:img|figure|button|meter|details|iframe|video|audio|input|textarea)\b/i.test(block)||/\bdata-xs-[\w-]+=/i.test(block)||sectionsOf(main).length<2)reject(language,'protected');
 const ids=new Set([...block.matchAll(/\bid="([^"]+)"/gi)].map(m=>m[1]));
 const points=(from,attrs)=>{
  const href=/\bhref=(?:"([^"]+)"|'([^']+)')/i.exec(attrs);if(!href)return false;
  const [route,fragment]=(href[1]??href[2]).split('#');
  return ids.has(fragment)&&(!route?from===path:posix.normalize(posix.join(posix.dirname(from),route))===path);
 };
 const proposed={...files,[path]:files[path].replace(main,()=>main.replace(block,''))};
 for(const p of htmlPaths(proposed)){
  proposed[p]=proposed[p].replace(/(<nav\b[^>]*>)([\s\S]*?)(<\/nav>)/gi,(whole,open,body,close)=>{
   const anchors=[...body.matchAll(/<a\b([^>]*)>[^<>]*<\/a>/gi)];
   if(!anchors.some(a=>points(p,a[1])))return whole;
   if(body.replace(/<a\b[^>]*>[^<>]*<\/a>/gi,'').trim())reject(language,'links');
   const kept=anchors.filter(a=>!points(p,a[1]));if(!kept.length)reject(language,'links');
   return open+kept.map(a=>a[0]).join('')+close;
  });
  if([...proposed[p].matchAll(/<a\b([^>]*)>/gi)].some(a=>points(p,a[1])))reject(language,'links');
 }
 for(const p of htmlPaths(proposed))files[p]=proposed[p];
 return {path,focus:null};
}
export function applyAdvancedConversation(files,op,language,focus){
 if(op.cardFocus||op.sectionFocus){
  if(!focus||focus.kind!==(op.cardFocus?'card':'section'))reject(language,'focus');
  op={...op,target:focus.path,section:focus.name}
 }
 const path=targetPath(files,op,language),paths=path?[path]:htmlPaths(files);
 if(op.kind==='replace-copy')return replaceCopy(files,op,path,language);
 if(op.kind==='add-paragraph'||op.kind==='remove-section'){
  const matches=[];
  for(const p of paths){const main=mainOf(files[p]);if(!main)continue;for(const m of sectionsOf(main)){const h=heading(m[0],'h2');if(h&&fold(h)===fold(op.section))matches.push({path:p,main,block:m[0],title:h})}}
  if(matches.length!==1)reject(language,'target');const {path:p,main,block,title}=matches[0];
  if(op.kind==='remove-section')return removeStaticSection(files,p,main,block,language);
  if(implicitFeature(files,p)||protectedSection(block)||/data-section-kind="hero"|xs-brief-hero/i.test(tag(block))||[...block.matchAll(/<p\b/gi)].length>=30)reject(language,'protected');
  // Insert after the section heading or its last direct plain introduction,
  // before cards/actions. This keeps all existing card and link bytes intact.
  const h=block.match(/<h2\b[^>]*>[^<>]+<\/h2>/i),tail=block.slice(h.index+h[0].length);const introductions=/^(?:\s*<p\b[^>]*>[^<>]*<\/p>)+/i.exec(tail);
  const position=h.index+h[0].length+(introductions?.[0].length??0);
  withMain(files,p,main,main.replace(block,()=>block.slice(0,position)+'<p>'+esc(op.value)+'</p>'+block.slice(position)));
  return {path:p,focus:{kind:'section',path:p,name:title}};
 }
 const match=cardMatches(files,paths,op.section);if(match.length!==1)reject(language,'target');
 const {path:p,main,section:block,card:current}=match[0];if(implicitFeature(files,p))reject(language,'protected');const grid=staticGrid(block,language),cards=grid.cards.slice(),index=cards.indexOf(current);
 if(index<0)reject(language,'protected');
 let nextFocus={kind:'card',path:p,name:heading(current,'h3')};
 if(op.kind==='move-card'){
  const relative=cards.filter(c=>fold(heading(c,'h3'))===fold(op.relative));if(relative.length!==1||relative[0]===current)reject(language,'relative');
  cards.splice(index,1);cards.splice(cards.indexOf(relative[0])+(op.position==='after'?1:0),0,current);
 }else if(op.kind==='remove-card'){
  if(cards.length===1)reject(language,'last');cards.splice(index,1);const title=heading(block,'h2');nextFocus=title?{kind:'section',path:p,name:title}:null;
 }else if(op.kind==='duplicate-card'){
  if(cards.length>=32||cardMatches(files,[p],op.title).length)reject(language,'target');
  const copy=current.replace(/(<h3\b[^>]*>)[^<>]+(<\/h3>)/i,(_,a,b)=>a+esc(op.title)+b);
  cards.splice(index+1,0,copy);nextFocus={kind:'card',path:p,name:op.title};
 }else reject(language,'target');
 const next=block.slice(0,grid.start)+cards.join('')+block.slice(grid.end);
 withMain(files,p,main,main.replace(block,()=>next));
 return {path:p,focus:nextFocus}
}
export const advancedConversationKinds=Object.freeze(['replace-copy','move-card','remove-card','duplicate-card','add-paragraph','remove-section']);
