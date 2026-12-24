// Natural-language aliases compile to the same reviewed operations. A named
// section/card without a page is resolved only when it is globally unique.
import {compositionForName} from './advanced-composition.mjs';
const fold=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
const q='(?:"([^"]+)"|“([^”]+)”|«([^»]+)»)';
const ref='(?:"[^"]+"|“[^”]+”|«[^»]+»|[\\p{L}\\p{N}_./ -]{1,100}?)';
const quoted='(?:"[^"]+"|“[^”]+”|«[^»]+»)';
const unquote=v=>v.trim().replace(new RegExp('^'+q+'$','u'),(_,a,b,c)=>a??b??c);
const value=(v,limit)=>{const s=unquote(v??'').trim();if(!s||s.length>limit||/[\u0000-\u001f]/u.test(s))throw TypeError('Unsupported contextual edit');return s};
const pagePhrase='(?:ne faqen|në faqen|tek faqja|on (?:the )?page|in (?:the )?page|sur la page|dans la page)';
const sectionWord='(?:seksionin|seksionit|seksion|section)';
const article='(?:(?:the|la|le|du|de la)\\s+)?';
const change='(?:ndrysho|modifiko|change|set|modify|modifie(?:r|z)?|changez)';
const dest='(?:ne|në|to|en|à|:)';
const regex=s=>new RegExp(s,'isu');
export function parseConversationalEdit(command){
 let m;
 // Exact whole-site style, not an instruction to rewrite the content.
 const normalized=fold(command.replace(/[.!]$/u,''));
 m=/^(?:beje(?: (?:faqen|website-in|dizajnin|sitin))?|make (?:it|the website|the site|the design)|rends?(?:ez)? (?:le site|la page|le design))\s+(?:me |more |plus |a bit )?(.+)$/u.exec(normalized);
 if(m){const style=compositionForName(m[1]);if(style)return {kind:'style',style:'composition-'+style}}
 // Natural ordered relocation of a named section; never delete it.
 m=regex('^(?:leviz|lëviz|zhvendos|vendos|move|place|deplace(?:r|z)?|déplace(?:r|z)?)\\s+'+article+'(?:'+sectionWord+'\\s+)?('+quoted+')\\s+(para|pas|before|after|avant|apres|après)\\s+'+article+'(?:'+sectionWord+'\\s+)?('+quoted+')(?:\\s+'+pagePhrase+'\\s+('+ref+'))?[.!]?$').exec(command);
 if(m)return {kind:'move-section',section:value(m[1],200),relative:value(m[3],200),position:/^(?:para|before|avant)$/u.test(fold(m[2]))?'before':'after',...(m[4]?{target:value(m[4],200)}:{})};
 // Rename a named section while preserving its existing ID and anchor links.
 m=regex('^(?:riemerto|riemërto|rename|renomme(?:r|z)?)\\s+'+article+sectionWord+'\\s+('+quoted+')(?:\\s+'+pagePhrase+'\\s+('+ref+'))?\\s+'+dest+'\\s+(.+)$').exec(command);
 if(m)return {kind:'rename-section',section:value(m[1],200),...(m[2]?{target:value(m[2],200)}:{}),value:value(m[3],120)};
 m=regex('^'+change+'\\s+'+article+'(?:titullin e|the (?:heading|title) (?:of|in)(?: the)?|le titre (?:de la|du))\\s+'+sectionWord+'\\s+('+quoted+')(?:\\s+'+pagePhrase+'\\s+('+ref+'))?\\s+'+dest+'\\s+(.+)$').exec(command);
 if(m)return {kind:'rename-section',section:value(m[1],200),...(m[2]?{target:value(m[2],200)}:{}),value:value(m[3],120)};
 // No page name required when the section/card name identifies one block.
 m=regex('^'+change+'\\s+(?:tekstin e|the text (?:of|in)(?: the)?|le texte (?:du|de la))\\s+(seksionit|seksionin|kartes|kartës|section|card|carte)\\s+('+quoted+')\\s+'+dest+'\\s+(.+)$').exec(command);
 if(m)return {kind:/^(?:kart|card|carte)/iu.test(m[1])?'card-text':'section-text',section:value(m[2],200),value:value(m[3],2000)};
 return null;
}
