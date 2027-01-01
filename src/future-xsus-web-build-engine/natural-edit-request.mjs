import {filterPaginationSharedChange} from './filter-synthesis.mjs';
import {calculationRuntimeUpgrade} from './source-synthesis.mjs';
import {compositionForName} from './advanced-composition.mjs';
import {clarificationError} from './requirements-intent.mjs';

const quote=/"[^"\n]*"|“[^”\n]*”|«[^»\n]*»/gu;
const mask=s=>s.replace(quote,m=>'\u0001'.repeat(m.length));
const ref='(?:"[^"]+"|“[^”]+”|«[^»]+»|[\\p{L}\\p{N}_./ -]{1,100}?)';
const re=s=>new RegExp(s,'iu');
const unquote=s=>s.trim().replace(/^(?:"([^"]+)"|“([^”]+)”|«([^»]+)”)$/u,(_,a,b,c)=>a??b??c);
const question={
 en:'Please specify exactly which page or content should change. No other changes will be made.',
 sq:'Përcakto saktësisht cilën faqe ose përmbajtje dëshiron të ndryshosh. Nuk do të bëhen ndryshime të tjera.',
 fr:'Précisez la page ou le contenu à modifier. Aucun autre changement ne sera effectué.'
};
const missingCopy={
 en:'What text should appear on this new page? Supply the page content; XSUS Web will not invent it.',
 sq:'Çfarë teksti duhet të ketë faqja e re? Jep përmbajtjen e saj; XSUS Web nuk do ta shpikë.',
 fr:'Quel texte doit figurer sur cette nouvelle page ? Indiquez son contenu ; XSUS Web ne l’inventera pas.'
};
const guardSuffix=[
 /(?:[.;,!?]\s*|\s+)(?:please\s+)?(?:preserve|keep|retain)\s+(?:all\s+)?(?:the\s+)?other pages\s+and\s+(?:the\s+)?(?:existing\s+)?functionality[.!]?\s*$/iu,
 /(?:[.;,!?]\s*|\s+)(?:ruaj|mbaj)\s+(?:t[eë] gjitha\s+)?faqet e tjera\s+dhe\s+funksionalitetin(?: ekzistues)?[.!]?\s*$/iu,
 /(?:[.;,!?]\s*|\s+)(?:gardez|conservez|pr[eé]servez)\s+(?:toutes\s+)?les autres pages\s+et\s+les fonctionnalit[eé]s(?: existantes)?[.!]?\s*$/iu,
 /(?:[.;,!?]\s*|\s+)ne\s+(?:modifiez|changez|touchez)\s+rien d['’]autre[.!]?\s*$/iu,
 /(?:[.;,!?]\s*|\s+)(?:please\s+)?(?:do not|don't)\s+(?:change|modify|touch)\s+(?:anything else|(?:the )?other pages|(?:the )?rest(?: of the website)?)[.!]?\s*$/iu,
 /(?:[.;,!?]\s*|\s+)without\s+(?:changing|modifying|touching)\s+(?:anything else|(?:the )?other pages|(?:the )?rest(?: of the website)?)[.!]?\s*$/iu,
 /(?:[.;,!?]\s*|\s+)(?:mos\s+(?:ndrysho|prek|modifiko)|pa\s+(?:ndryshuar|prekur|modifikuar))\s+(?:asgj[eë] tjet[eë]r|asnj[eë] nga faqet e tjera|faqet e tjera|pjes[eë]n tjet[eë]r(?: t[eë] website-it)?)[.!]?\s*$/iu,
 /(?:[.;,!?]\s*|\s+)(?:sans\s+(?:modifier|changer|toucher(?: à)?)|ne\s+(?:modifiez|changez|touchez)\s+pas(?: à)?)\s+(?:le reste(?: du site)?|les autres pages|rien d['’]autre)[.!]?\s*$/iu
];
export function extractPreservationRequest(prompt){
 const masked=mask(prompt);
 for(const pattern of guardSuffix){
  const found=pattern.exec(masked);if(!found)continue;
  const command=prompt.slice(0,found.index).trim().replace(/[;,]$/u,'').trim();
  if(command)return {command,preserve:true,...(/:/u.test(command)&&!/[”»"]$/u.test(command)?{ambiguousCopy:true}:{})};
 }
 return {command:prompt,preserve:false};
}
export function normalizeNaturalCommand(command){
 let text=command.trim();
 // Only remove an explicit request wrapper at the beginning, never directive
 // words from quoted content or unsupported instructions.
 const wrappers=[
 /^(?:please[, ]+|(?:could|can|would) you\s+|i (?:would like|want) you to\s+)/iu,
 /^(?:t[eë] lutem[, ]+|ju lutem[, ]+|a mund t[eë]\s+|dua t[eë]\s+)/iu,
 /^(?:s'il vous pla[iî]t[, ]+|(?:pouvez-vous|pourriez-vous|peux-tu|pourrais-tu)\s+|je voudrais\s+(?:(?:que vous\s+)|(?=ajouter\b|modifier\b|renommer\b)))/iu
 ];
 for(let i=0;i<2;i++){const next=wrappers.reduce((s,p)=>s.replace(p,''),text);if(next===text)break;text=next}
 text=text.replace(/^(?:rrit[eë]sh|rris|rritja)\b/iu,'Rrit').replace(/^(?:ul[eë]sh|ulja)\b/iu,'Ul').replace(/^(?:shtosh|shtoj)\b/iu,'Shto').replace(/^(?:ndryshosh|ndryshoj)\b/iu,'Ndrysho').replace(/^(?:riem[eë]rtosh|riem[eë]rtoj)\b/iu,'Riemërto').replace(/^ta b[eë]sh\b/iu,'Bëje').replace(/^t[aë] shtosh\b/iu,'Shto');
 return text;
}
export function parseNaturalPageRequest(command,language){
 // A known gallery page can be prepared without fabricated photographs.
 // All other content-free new pages need owner-supplied text.
 const simpleGallery=/^(?:shto\s+(?:(?:nj[eë]|nj[eë]n)\s+)?(?:(?:faqen?|faqen e)\s+)?(?:galerin[eë]|galeria|galeri)|add\s+(?:(?:a|the)\s+)?(?:gallery(?: page)?|page (?:for (?:the )?)?gallery)|ajoute(?:r|z)?\s+(?:(?:une|la)\s+)?(?:(?:page(?: de)?)\s+)?galerie)\s*[.!?]?$/iu;
 if(simpleGallery.test(command))return {kind:'gallery'};
 const desiredStyle=[
  re('^dua qe\\s+faqja\\s+('+ref+')\\s+te jete\\s+(?:me\\s+)?(.+?)[.!?]?$'),
  re('^i (?:want|would like) (?:the )?('+ref+') page to (?:look|be) (?:more )?(.+?)[.!?]?$'),
  re('^je voudrais que la page\\s+('+ref+')\\s+soit\\s+(?:plus\\s+)?(.+?)[.!?]?$')
 ];
 for(let i=0;i<desiredStyle.length;i++){
  // Preserve accents in target names, but accept inflected Albanian connector
  // spellings without removing accents from the referenced title.
  const text=i===0?command.replace(/^dua q[eë]\s+faqja\s+/iu,'dua qe faqja ').replace(/\s+t[eë] jet[eë]\s+/iu,' te jete ').replace(/\s+m[eë]\s+/iu,' me '):command;
  const found=desiredStyle[i].exec(text);if(!found)continue;
  const style=compositionForName(found[2]);if(style)return {kind:'page-style',target:unquote(found[1]),style};
 }
 const namedPageStyle=[
  re('^(?:make) (?:the )?('+ref+') page (?:more )?(.+?)[.!?]?$'),
  re('^rendez la ('+ref+') page (?:plus )?(.+?)[.!?]?$'),
  re('^je voudrais que la ('+ref+') page soit (?:plus )?(.+?)[.!?]?$')
 ];
 for(const pattern of namedPageStyle){const found=pattern.exec(command);if(found){const style=compositionForName(found[2]);if(style)return {kind:'page-style',target:unquote(found[1]),style}}}
 const m=re('^(?:shto|add|ajoute(?:r|z)?)\\s+(?:(?:nj[eë]|a|the|une|la)\\s+)?(?:faqen?|page)\\s+('+ref+')[.!?]?$').exec(command);
 if(m&&!/[:]/u.test(command))throw clarificationError([missingCopy[language]]);
 return null;
}
const outsideNavigation=html=>html.replace(/<(header|footer)\b[^>]*>[\s\S]*?<\/\1>/gi,shell=>shell.replace(/(<nav\b[^>]*>)[\s\S]*?(<\/nav>)/gi,'$1$2'));
export function assertPreservationRequest(original,files,operations,language){
 if(operations.length!==1)throw clarificationError([question[language]]);
 const op=operations[0],added=Object.keys(files).filter(p=>!Object.hasOwn(original,p));
 let valid=false;
 if(['gallery','add-page'].includes(op.kind)){
  valid=added.length===1&&added[0]===op.path&&Object.keys(original).every(p=>Object.hasOwn(files,p)&&(p.endsWith('.html')?outsideNavigation(original[p])===outsideNavigation(files[p]):original[p]===files[p]));
 }else if(op.kind==='page-style'){
  // Style rules are written by the existing scoped page-style operation.
  // Existing HTML other than the selected page and every non-CSS file remain
  // byte-identical; selected page content is unchanged except its body class.
  const withoutBodyClass=s=>s.replace(/<body\b[^>]*>/i,t=>t.replace(/\sclass="[^"]*"/i,''));
  valid=added.length===0&&Object.keys(original).every(p=>Object.hasOwn(files,p)&&(p==='design.css'?files[p].startsWith(original[p]):p===op.path?withoutBodyClass(original[p])===withoutBodyClass(files[p]):original[p]===files[p]));
 }else if(op.kind==='calculation-rule'){
  valid=added.length===0&&typeof op.path==='string'&&op.path.endsWith('.html')&&Object.hasOwn(original,op.path)&&Object.keys(original).every(p=>Object.hasOwn(files,p)&&(p===op.path||original[p]===files[p]||p==='xs-calculation.js'&&calculationRuntimeUpgrade(original[p],files[p])));
 }else if(op.kind==='filter-pagination'){
  valid=added.length===0&&typeof op.path==='string'&&op.path.endsWith('.html')&&Object.hasOwn(original,op.path)&&Object.keys(original).every(p=>Object.hasOwn(files,p)&&(p===op.path||original[p]===files[p]||filterPaginationSharedChange(original,files,p)));
 }else if(['filter-reorder-entry','filter-add-entry','filter-remove-entry','filter-edit-title','filter-edit-category','filter-edit-description','filter-rename-category','title','legacy-title','headline','text','card-text','section-text','add-section','add-paragraph','calculation-formula','calculation-result-label','calculation-input-label','calculation-add-input','calculation-remove-input'].includes(op.kind)){
  valid=added.length===0&&typeof op.path==='string'&&op.path.endsWith('.html')&&Object.hasOwn(original,op.path)&&Object.keys(original).every(p=>Object.hasOwn(files,p)&&(p===op.path||original[p]===files[p]));
 }
 if(!valid)throw clarificationError([question[language]]);
}
