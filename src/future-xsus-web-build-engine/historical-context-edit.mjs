import {resolveAssistantPage,validateAssistantFocus} from './assistant-edits.mjs';
import {readSeo} from './seo.mjs';
import {assertCalculatorsPreserved} from './calculation-edits.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
import {validateProject} from './quality.mjs';
import {clarificationError} from './requirements-intent.mjs';
const re=s=>new RegExp(s,'iu');
const ref='(?:"[^"]+"|“[^”]+”|«[^»]+»|[\\p{L}\\p{N}_./ -]{1,120}?)';
const unquote=s=>s.trim().replace(/^(?:"([^"]+)"|“([^”]+)”|«([^»]+)”)$/u,(_,a,b,c)=>a??b??c);
const wording={
 en:'Specify an existing page and a saved earlier version. Only a matching plain heading or paragraph can be restored without changing the rest of the site.',
 sq:'Përcakto një faqe ekzistuese dhe një version të mëparshëm të ruajtur. Mund të rikthehet vetëm titulli kryesor ose paragrafi përkatës pa ndryshuar pjesën tjetër të website-it.',
 fr:'Précisez une page existante et une version antérieure enregistrée. Seul un titre ou un paragraphe correspondant peut être restauré sans modifier le reste du site.'
};
const reject=language=>{throw clarificationError([wording[language]])};
export function parseHistoricalEdit(prompt,language='en'){
 if(typeof prompt!=='string'||prompt.length>12000)return null;
 const s=prompt.trim();let m;
 const patterns=[
  re('^(?:rikthe|rivendos)\\s+(titullin kryesor|tekstin|paragrafin)\\s+(?:e|t[eë])\\s+faqes\\s+('+ref+')\\s+(?:nga|sipas)\\s+versioni(?:t)?\\s+([1-9][0-9]{0,14})[.!?]?$'),
  re('^(?:restore|bring back)\\s+(?:the\\s+)?(heading|main heading|text|paragraph)\\s+(?:on|of)\\s+(?:the\\s+)?page\\s+('+ref+')\\s+from\\s+version\\s+([1-9][0-9]{0,14})[.!?]?$'),
  re('^(?:restaurez|restaurer|r[eé]tablissez|r[eé]tablir)\\s+(?:le\\s+)?(titre principal|texte|paragraphe)\\s+de la page\\s+('+ref+')\\s+(?:depuis|de)\\s+la version\\s+([1-9][0-9]{0,14})[.!?]?$')
 ];
 for(const pattern of patterns){m=pattern.exec(s);if(m)return {kind:/titull|heading|titre/i.test(m[1])?'headline':'text',target:unquote(m[2]),revision:Number(m[3])}}
 // Never accidentally route a history-oriented request to generation.
 if(/^(?:rikthe|rivendos|restore|bring back|restaur(?:ez|er)|r[eé]tabli(?:ssez|r))\b/iu.test(s)&&/\b(?:versioni?t?|version)\b/iu.test(s))reject(language);
 return null;
}
const attr=(tag,name)=>new RegExp('(?:^|\\s)'+name+'="([^"]*)"','i').exec(tag)?.[1];
function firstBlock(html,kind,language){
 if(typeof html!=='string')reject(language);
 const mains=[...html.matchAll(/<main\b[^>]*>[\s\S]*?<\/main>/gi)];
 if(mains.length!==1)reject(language);
 const main=mains[0],sections=[...main[0].matchAll(/<section\b[^>]*>[\s\S]*?<\/section>/gi)];
 const section=sections[0]?.[0];if(!section||/<section\b/i.test(section.replace(/^<section\b[^>]*>/i,'')))reject(language);
 const tag=section.match(/^<section\b[^>]*>/i)[0];
 // Do not recover text from form fields, cards, embedded code or widgets.
 const scoped=section.replace(/<(article|form|details|nav|script|style|template|output)\b[^>]*>[\s\S]*?<\/\1>/gi,m=>' '.repeat(m.length));
 const h=[...scoped.matchAll(/<h2\b([^>]*)>([^<>]+)<\/h2>/gi)];
 if(h.length!==1)reject(language);
 const anchor=attr(tag,'id')??attr(tag,'aria-labelledby')??attr(h[0][1],'id');
 if(!anchor||! /^[A-Za-z0-9_-]{1,150}$/.test(anchor))reject(language);
 // Only a stable, matching section anchor identifies old and current copy.
 if(sections.filter(s=>attr(s[0].match(/^<section\b[^>]*>/i)[0],'id')===anchor||attr(s[0].match(/^<section\b[^>]*>/i)[0],'aria-labelledby')===anchor||attr(/<h2\b[^>]*>/i.exec(s[0])?.[0]??'','id')===anchor).length!==1)reject(language);
 const match=kind==='headline'?h:[...scoped.matchAll(/<p\b([^>]*)>([^<>]+)<\/p>/gi)];
 if(match.length!==1)reject(language);
 const node=match[0],content=node[2];
 if(!content.trim()||content.length>(kind==='headline'?200:2000)||/[\u0000-\u001f]/u.test(content))reject(language);
 return {anchor,role:attr(tag,'data-section-kind')??null,section,main,offset:main.index+sections[0].index+node.index,node,content};
}
export function prepareHistoricalEdit({request,current,previous,language,revision}){
 if(!request||request.revision>=revision||!Number.isSafeInteger(request.revision)||request.revision<1)reject(language);
 let path;try{path=resolveAssistantPage(current,request.target)}catch{reject(language)}
 if(!Object.hasOwn(previous,path))reject(language);
 const old=firstBlock(previous[path],request.kind,language),now=firstBlock(current[path],request.kind,language);
 if(old.anchor!==now.anchor||old.role!==now.role||old.content===now.content)reject(language);
 // Transfer only a plain text node (stored encoded in the prior saved version).
 // Keep current markup, attributes, links, CSS, JS and all other pages intact.
 const currentNode=now.node[0],replacement=currentNode.slice(0,currentNode.indexOf('>')+1)+old.content+currentNode.slice(currentNode.lastIndexOf('<'));
 const files={...current,[path]:current[path].slice(0,now.offset)+replacement+current[path].slice(now.offset+currentNode.length)};
 assertCalculatorsPreserved(current,files,language);
 if(!validateProject(files).valid||!auditGeneratedWebsite(files).valid)reject(language);
 const focus=validateAssistantFocus(files,{kind:'page',path,name:readSeo(files[path]).heading});
 return {files,operations:[{kind:request.kind,path}],focus,restoredFrom:request.revision,baseRevision:revision,removedPaths:[],mode:'targeted-edit',contextualEditing:true,reviewRequired:true,executable:false,publicationAuthorized:false};
}
