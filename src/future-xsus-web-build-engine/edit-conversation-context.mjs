import {compositionForName} from './advanced-composition.mjs';
// Context is an exact page + named block in the authoritative saved source,
// not an untrusted instruction history. Only explicit references may reuse it.
const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const quoted='(?:"[^"]+"|“[^”]+”|«[^»]+»)';
const ref='(?:'+quoted+'|[\\p{L}\\p{N}_./ -]{1,120}?)';
const unquote=v=>v.trim().replace(/^(?:"([^"]+)"|“([^”]+)”|«([^»]+)»)$/u,(_,a,b,c)=>a??b??c).trim();
const value=(v,limit)=>{const s=unquote(v??'');if(!s||s.length>limit||/[\u0000-\u001f]/u.test(s))throw TypeError('Unsupported contextual edit');return s};
const change='(?:ndrysho|modifiko|change|set|modify|modifie(?:r|z)?|changez)';
const dest='(?:ne|në|to|en|à)';
const target='(?:e tij|e saj|tij|saj|e k[eë]saj faqeje|t[eë] atij seksioni|t[eë] asaj karte|of it|of (?:that|this) (?:section|card|page)|de (?:cette|la) (?:section|carte|page)|de celui-ci|de celle-ci)';
const section='(?:seksionin|seksionit|seksion|section)';
const pagePhrase='(?:ne faqen|në faqen|on (?:the )?page|in (?:the )?page|sur la page|dans la page)';
const article='(?:(?:the|la|le|du|de la)\\s+)?';
const column='(nje|një|dy|tri|tre|one|two|three|une|deux|trois|1|2|3)';
const columns=x=>['nje','one','une','1'].includes(fold(x))?'one':['dy','two','deux','2'].includes(fold(x))?'two':'three';
const re=s=>new RegExp(s,'isu');
const continuation=s=>s.trim().replace(/^(?:then|now|pastaj|tani|puis|maintenant)\s*[:,]?\s+/iu,'');
export function parseContextualFollowup(raw){
 const s=continuation(raw);let m;
 m=/^(?:beje|bëje|make it|make that section|make that card|rendez-la|rendez-le)\s+(?:me |më |more |plus )?(.+?)\.?$/iu.exec(s);
 if(m){const style=compositionForName(m[1]);if(style)return {kind:'contextual-style',style,preferFocus:true}}
 // Explicit pronouns only. A plain "change title" retains its old home-page meaning.
 m=re('^(?:'+change+'\\s+(?:(?:the|le|la)\\s+)?(titullin|tekstin|heading|title|text|titre|texte)\\s+'+target+'|'+change+'\\s+(?:its|son|sa)\\s+(heading|title|text|titre|texte))\\s+'+dest+'\\s+(.+)$').exec(s);
 if(m){const key=fold(m[1]??m[2]);return {kind:/text|tekst/.test(key)?'focused-text':'focused-title',requiresFocus:true,value:value(m[3],/text|tekst/.test(key)?2000:120)}}
 m=re('^(?:riemertoje|riemërtoje|rename (?:it|that (?:section|card|page))|renomme(?:z|r)? (?:cette (?:section|carte|page)|la|le))\\s+'+dest+'\\s+(.+)$').exec(s);
 if(m)return {kind:'focused-title',requiresFocus:true,value:value(m[1],120)};
 m=re('^(?:beje|bëje|vendose|make it|set it|make that section|mettez (?:cette section|la)|mettez-la)\\s+(?:ne|në|in|into|to|en)?\\s*'+column+'\\s+(?:kolona?|columns?|colonnes?)\\.?$').exec(s);
 if(m)return {kind:'section-layout',requiresFocus:true,columns:columns(m[1])};
 m=re('^(?:zhvendose|levize|lëvize|move (?:it|that section)|déplacez (?:cette section|la)|deplacez (?:cette section|la)|déplacez-la)\\s+(para|pas|before|after|avant|apres|après)\\s+'+article+'(?:'+section+'\\s+)?('+ref+')[.!]?$').exec(s);
 if(m)return {kind:'move-section',requiresFocus:true,relative:value(m[2],200),position:/^(?:para|before|avant)$/u.test(fold(m[1]))?'before':'after'};
 // Explicit named section styles and layouts can also start a conversation.
 m=re('^(?:beje|bëje|vendos|set|make|mettez|mettre)\\s+'+article+section+'\\s+('+ref+')(?:\\s+'+pagePhrase+'\\s+('+ref+'))?\\s+(?:ne|në|in|into|to|en)\\s+'+column+'\\s+(?:kolona?|columns?|colonnes?)\\.?$').exec(s);
 if(m)return {kind:'section-layout',section:value(m[1],200),...(m[2]?{target:value(m[2],200)}:{}),columns:columns(m[3])};
 m=re('^(?:beje|bëje|make|rendez)\\s+'+article+'(seksionin|seksion|section|kartën|karten|karte|card|carte)\\s+('+ref+')(?:\\s+'+pagePhrase+'\\s+('+ref+'))?\\s+(?:me|më|more|plus)\\s+(.+?)\\.?$').exec(s);
 if(m){const style=compositionForName(m[4]);if(style)return {kind:/^(?:kart|card|carte)/iu.test(m[1])?'card-style':'section-style',section:value(m[2],200),...(m[3]?{target:value(m[3],200)}:{}),style}}
 // New static card in an existing card grid, not a catalog/business record.
 const card='(?:kart[eë]n?|artikullin|card|carte)';
 const add='(?:shto|add|ajoute(?:r|z)?)\\s+(?:(?:nj[eë]|a|an|une|un)\\s+)?';
 m=re('^'+add+'(?:aty|there|ici|dans cette section)\\s+(?:(?:nj[eë]|a|une)\\s+)?'+card+'\\s+('+quoted+')\\s*:\\s*(.+)$').exec(s);
 if(m)return {kind:'add-card',requiresFocus:true,title:value(m[1],120),value:value(m[2],2000)};
 m=re('^'+add+card+'\\s+('+quoted+')\\s+(?:ne|në|in|dans)\\s+'+article+section+'\\s+('+ref+')(?:\\s+'+pagePhrase+'\\s+('+ref+'))?\\s*:\\s*(.+)$').exec(s);
 if(m)return {kind:'add-card',title:value(m[1],120),section:value(m[2],200),...(m[3]?{target:value(m[3],200)}:{}),value:value(m[4],2000)};
 // Natural exact names need not be quoted. Resolve ambiguity against source.
 m=re('^'+change+'\\s+(?:tekstin e|the text (?:of|in)(?: the)?|le texte (?:du|de la))\\s+(seksionit|seksionin|kartes|kartës|section|card|carte)\\s+('+ref+')(?:\\s+'+pagePhrase+'\\s+('+ref+'))?\\s+'+dest+'\\s+(.+)$').exec(s);
 if(m)return {kind:/^(?:kart|card|carte)/iu.test(m[1])?'card-text':'section-text',section:value(m[2],200),...(m[3]?{target:value(m[3],200)}:{}),value:value(m[4],2000)};
 m=re('^(?:riemerto|riemërto|rename|renomme(?:r|z)?)\\s+'+article+'(?:kartën|karten|karte|card|carte)\\s+('+ref+')(?:\\s+'+pagePhrase+'\\s+('+ref+'))?\\s+'+dest+'\\s+(.+)$').exec(s);
 if(m)return {kind:'card-title',section:value(m[1],200),...(m[2]?{target:value(m[2],200)}:{}),value:value(m[3],120)};
 m=re('^(?:riemerto|riemërto|rename|renomme(?:r|z)?)\\s+'+article+section+'\\s+('+ref+')(?:\\s+'+pagePhrase+'\\s+('+ref+'))?\\s+'+dest+'\\s+(.+)$').exec(s);
 if(m)return {kind:'rename-section',section:value(m[1],200),...(m[2]?{target:value(m[2],200)}:{}),value:value(m[3],120)};
 m=re('^(?:leviz|lëviz|zhvendos|vendos|move|place|deplace(?:r|z)?|déplace(?:r|z)?)\\s+'+article+section+'\\s+('+ref+')\\s+(para|pas|before|after|avant|apres|après)\\s+'+article+'(?:'+section+'\\s+)?('+ref+')(?:\\s+'+pagePhrase+'\\s+('+ref+'))?[.!]?$').exec(s);
 if(m)return {kind:'move-section',section:value(m[1],200),relative:value(m[3],200),position:/^(?:para|before|avant)$/u.test(fold(m[2]))?'before':'after',...(m[4]?{target:value(m[4],200)}:{})};
 return null;
}
export function normalizeEditFocus(focus){
 if(!focus||typeof focus!=='object'||Array.isArray(focus)||Object.keys(focus).length!==3||!['section','card','page','filter','faq','table','contact','choice','wizard','configurator'].includes(focus.kind)||typeof focus.path!=='string'||focus.path.length>200||! /^(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.html$/.test(focus.path)||typeof focus.name!=='string'||!focus.name.trim()||focus.name.length>200||/[\u0000-\u001f]/u.test(focus.name))throw TypeError('Invalid contextual target');
 return {kind:focus.kind,path:focus.path,name:focus.name.trim()};
}
export function bindFollowup(op,focus){
 if(!focus)throw TypeError('Contextual reference needs a target');
 if(['filter','faq','table','contact','choice','wizard','configurator'].includes(focus.kind))throw TypeError('Contextual reference needs a target');
 if(focus.kind==='page'){
  if(!['focused-title','focused-text','add-section'].includes(op.kind))throw TypeError('Contextual reference needs a target');
  return {...op,kind:op.kind==='focused-title'?'rename-page':op.kind==='focused-text'?'text':'add-section',target:focus.path,...(op.kind==='add-section'?{}:{pageFocus:true})};
 }
 if(op.kind==='add-section'||focus.kind==='card'&&!['focused-title','focused-text'].includes(op.kind))throw TypeError('Contextual reference needs a target');
 return {...op,kind:op.kind==='focused-title'?(focus.kind==='card'?'card-title':'rename-section'):op.kind==='focused-text'?(focus.kind==='card'?'card-text':'section-text'):op.kind,target:focus.path,section:focus.name};
}
