import {setIntelligentMotion} from './animation-intelligence.mjs';
import {clearRedesignAxes} from './creative-redesign-css.mjs';
import {componentState} from './component-synthesis.mjs';
import {filterSourceState} from './filter-synthesis.mjs';
import {resolveNavigationOrdinal} from './navigation-context.mjs';
import {normalizeEditFocus} from './edit-conversation-context.mjs';
import {parseConversationalEdit} from './conversational-edit.mjs';
import {clearOriginalComposition} from './original-composition.mjs';
import {applyCreativeComposition} from './creative-direction.mjs';
import {posix} from 'node:path';
import {readSeo} from './seo.mjs';
import {compositionForName,withComposition,withMotion,ensureSectionLayouts} from './advanced-composition.mjs';
const fold=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const decode=v=>String(v).replace(/&(?:amp|lt|gt|quot|#39);/g,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[m]));
const invalid=()=>{throw TypeError('Invalid contextual target')};
const unsupported=()=>{throw TypeError('Unsupported contextual edit')};
const unquote=v=>v.trim().replace(/^(?:"([^"]+)"|“([^”]+)”|«([^»]+)»)$/u,(_,a,b,c)=>a??b??c);
const value=(v,limit)=>{const s=unquote(v).trim();if(!s||s.length>limit||/[\u0000-\u001f]/u.test(s))unsupported();return s};
// Quoted page/section names are accepted in all three languages. Unquoted
// short page names are accepted for direct page edits and matched exactly.
const ref='(?:"[^"]+"|“[^”]+”|«[^»]+»|[\\p{L}\\p{N}_./ -]{1,100}?)';
const q='(?:"[^"]+"|“[^”]+”|«[^»]+»)';
const page=(x)=>value(x,200);
const label=x=>value(x,200);
const paragraph=x=>value(x,2000);
function match(command,source){return new RegExp(source,'isu').exec(command)}
export function parseAssistantEdit(command){
 let m;
 // Precise named sections/cards, with explicit replacement text.
 m=match(command,'^(?:ndrysho|modifiko|change|set|modifie(?:r|z)?|changez)\\s+(?:tekstin e|the text (?:of|in)(?:\\s+the)?|le texte (?:du|de la))\\s+(seksionit|kartes|kartës|section|card|carte)\\s+('+q+')\\s+(?:ne faqen|në faqen|on (?:the )?page|dans la page|sur la page)\\s+('+ref+')\\s+(?:ne|në|to|en|à)\\s+(.+)$');
 if(m)return {kind:/^(?:kart|card|carte)/iu.test(m[1])?'card-text':'section-text',target:page(m[3]),section:label(m[2]),value:paragraph(m[4])};
 // In a selected named section, append a new explicit text block only; this
 // does not activate booking/payment/catalogue operations or add a new route.
 m=match(command,'^(?:shto|add|ajoute(?:r|z)?)\\s+(?:(?:nje|një|a|an|une|un)\\s+)?(?:seksionin|seksion|section)\\s+('+q+')\\s+(?:ne faqen|në faqen|on (?:the )?page|dans la page|sur la page)\\s+('+ref+')\\s*:\\s*(.+)$');
 if(m)return {kind:'add-section',target:page(m[2]),title:value(m[1],120),value:paragraph(m[3])};
 m=match(command,'^(?:riemerto|riemërto|rename|renomme(?:r|z)?)\\s+(?:(?:faqen|the page|page|la page)\\s+)?('+ref+')\\s+(?:ne|në|to|en|à)\\s+(.+)$');
 if(m)return {kind:'rename-page',target:page(m[1]),value:value(m[2],80)};
 // Canonical scoped introduction: only the unique static paragraph in the
 // first section, never the description of a product or a form field.
 m=match(command,'^Change the introductory paragraph on page ('+ref+') to (.+)$');
 if(m)return {kind:'text',target:page(m[1]),value:paragraph(m[2]),pageFocus:true};
 // Natural page names, not only file paths. Explicitly identify the field.
 m=match(command,'^(?:ndrysho|modifiko|change|set|modifie(?:r|z)?|changez)\\s+(?:(?:the|le|la)\\s+)?(titullin kryesor|titullin|tekstin|heading|title|text|titre principal|titre|texte)\\s+(?:e faqes|te faqes|të faqes|on (?:the )?page|of (?:the )?page|de la page|sur la page)\\s+('+ref+')\\s+(?:ne|në|to|en|à)\\s+(.+)$');
 if(m){const key=fold(m[1]);return {kind:/tekst|text/.test(key)?'text':/kryesor|heading|principal/.test(key)?'headline':'title',target:page(m[2]),value:value(m[3],/tekst|text/.test(key)?2000:200)}}
 // Style changes preserve the current files, palette and functional content.
 m=match(command,'^(?:ndrysho|vendos|change|set|modifie(?:r|z)?|changez)\\s+(?:(?:the|le|la)\\s+)?(?:stilin|stil|dizajnin|design style|style|design)\\s+(?:ne|në|to|en|à)\\s+(.+)$');
 if(m){const style=compositionForName(m[1].replace(/[.!]$/u,''));if(!style)unsupported();return {kind:'style',style:'composition-'+style}}
 m=match(command,'^(?:vendos|beje|bëje|set|make|mettez|mettre)\\s+(?:(?:the|la)\\s+)?(?:seksionin|section)\\s+('+q+')\\s+(?:ne faqen|në faqen|on (?:the )?page|dans la page|sur la page)\\s+('+ref+')\\s+(?:ne|në|to|en|à)\\s+(nje|një|dy|tri|tre|one|two|three|une|deux|trois|1|2|3)\\s+(?:kolona?|columns?|colonnes?)\\.?$');
 if(m){const key=fold(m[3]);const columns=['nje','one','une','1'].includes(key)?'one':['dy','two','deux','2'].includes(key)?'two':'three';return {kind:'section-layout',target:page(m[2]),section:label(m[1]),columns}}
 const normalized=fold(command.replace(/[.!]$/u,''));
 if(/^(?:aktivizo animacionet?(?: te lehta)?|enable (?:subtle |light )?animations?|active(?:z|r)? les animations?(?: legeres?)?)$/u.test(normalized))return {kind:'style',style:'motion-on'};
 if(/^(?:caktivizo animacionet?|hiq animacionet?|disable animations?|turn off animations?|desactive(?:z|r)? les animations?)$/u.test(normalized))return {kind:'style',style:'motion-off'};
 const styles=[
  ['large-text',/^(?:beje tekstin me te madh|rrit madhesine e tekstit|make (?:the )?text larger|increase (?:the )?text size|agrandis(?:sez)? le texte|augmente(?:r|z)? la taille du texte)$/u],
  ['regular-text',/^(?:rikthe madhesine normale te tekstit|restore (?:the )?normal text size|retablis(?:sez)? la taille normale du texte)$/u],
  ['round-buttons',/^(?:beji butonat (?:me cepa )?te rrumbullakosur|rrumbullakos butonat|make (?:the )?buttons rounded|round (?:the )?buttons|arrondis(?:sez)? les boutons)$/u],
  ['square-buttons',/^(?:beji butonat me cepa katrore|make (?:the )?buttons square|rends? les boutons carres|rendez les boutons carres)$/u]
 ].find(([,re])=>re.test(normalized));
 if(styles)return {kind:'style',style:styles[0]};
 return parseConversationalEdit(command);
}
export function resolveAssistantPage(files,raw){
 const target=unquote(raw);if(Object.hasOwn(files,target)&&target.endsWith('.html'))return target;
 const key=fold(target);
 const pages=Object.keys(files).filter(p=>p.endsWith('.html'));
 const navNames=new Map();
 // Resolve labels actually visible in the site's navigation. Only exact
 // relative references to existing saved HTML files count as aliases.
 for(const shell of (files['index.html']??'').matchAll(/<(header|footer)\b[^>]*>[\s\S]*?<\/\1>/gi)){
  for(const nav of shell[0].matchAll(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi)){
   for(const a of nav[0].matchAll(/<a\b[^>]*\bhref="((?:\.\/)?[a-zA-Z0-9_-]+(?:\/[a-zA-Z0-9_-]+)*\.html)"[^>]*>([^<>]+)<\/a>/gi)){
    const path=posix.normalize(a[1]);if(!pages.includes(path))continue;
    const labels=navNames.get(path)??[];labels.push(decode(a[2]));navNames.set(path,labels);
   }
  }
 }
 const matches=pages.filter(path=>{
  const meta=readSeo(files[path]),base=posix.basename(path,'.html').replace(/[-_]/g,' ');
  const names=[meta.heading,meta.title,base,...(navNames.get(path)??[])];
  if(path==='index.html')names.push('home','homepage','home page','index','kreu','kryefaqja','kryefaqes','ballina','ballines','accueil','page d’accueil');
  return names.some(x=>x&&fold(x)===key);
 });
 if(matches.length===1)return matches[0];
 if(matches.length===0){const ordinal=resolveNavigationOrdinal(files,target);if(ordinal)return ordinal}
 invalid();
}
function unique(source,pattern){
 const matches=[...source.matchAll(pattern)];if(matches.length!==1)invalid();return matches[0];
}
function replace(source,pattern,fn){const found=unique(source,pattern);return source.slice(0,found.index)+fn(found)+source.slice(found.index+found[0].length)}
function findNamedBlocks(html,kind,heading){
 const main=unique(html,/<main\b[^>]*>[\s\S]*?<\/main>/gi)[0];
 const card=kind==='card-text'||kind==='card-title'||kind==='card-style';
 const blocks=card?[...main.matchAll(/<article\b[^>]*>[\s\S]*?<\/article>/gi)]:[...main.matchAll(/<section\b[^>]*>[\s\S]*?<\/section>/gi)];
 const tag=card?'h3':'h2';
 const matches=blocks.filter(m=>{
  if(new RegExp('<'+(card?'article':'section')+'\\b','gi').test(m[0].replace(/^<[^>]*>/,'')))return false;
  const title=new RegExp('<'+tag+'\\b[^>]*>([^<>]+)</'+tag+'>','i').exec(m[0]);return title&&fold(decode(title[1]))===fold(heading);
 });
 return {main,matches};
}
function matchingBlock(html,kind,heading){
 const {main,matches}=findNamedBlocks(html,kind,heading);if(matches.length!==1)invalid();return {main,block:matches[0][0]};
}
export function resolveAssistantSectionPage(files,op){
 const candidates=[];for(const [path,html] of Object.entries(files)){if(!path.endsWith('.html'))continue;const {matches}=findNamedBlocks(html,op.kind,op.section);for(const match of matches)candidates.push(path)}
 if(candidates.length!==1)invalid();return candidates[0];
}
export function validateAssistantFocus(files,raw){
 const focus=normalizeEditFocus(raw);
 if(!Object.hasOwn(files,focus.path))invalid();
 if(['faq','table','contact','choice','wizard','configurator'].includes(focus.kind)){const state=componentState(files,focus.path);if(!state.ok||state.blocks.filter(b=>b.kind===focus.kind&&fold(b.title)===fold(focus.name)).length!==1)invalid()}else if(focus.kind==='filter'){const state=filterSourceState(files,focus.path);if(!state.ok||state.blocks.filter(b=>fold(b.title)===fold(focus.name)).length!==1)invalid()}else if(focus.kind==='page'){const seo=readSeo(files[focus.path]);if(seo.h1Count!==1||fold(seo.heading)!==fold(focus.name))invalid()}else matchingBlock(files[focus.path],focus.kind==='card'?'card-text':'section-text',focus.name);
 return focus;
}
function replaceNamedText(html,op){
 const {main,block}=matchingBlock(html,op.kind,op.section);
 // Only a unique simple paragraph may be edited. Ambiguous text, nested
 // markup and card-only sections are rejected rather than rewriting content.
 const scoped=op.kind==='section-text'?block.replace(/<(article|form|details|nav)\b[^>]*>[\s\S]*?<\/\1>/gi,m=>' '.repeat(m.length)):block;
 const candidate=unique(scoped,/<p\b([^>]*)>[^<>]*<\/p>/gi);
 const updated=block.slice(0,candidate.index)+'<p'+candidate[1]+'>'+esc(op.value)+'</p>'+block.slice(candidate.index+candidate[0].length);
 return html.replace(main,()=>main.replace(block,()=>updated));
}
function renameCard(html,op){
 const {main,block}=matchingBlock(html,'card-text',op.section);
 const h=unique(block,/<h3\b([^>]*)>([^<>]+)<\/h3>/gi);
 if([...main.matchAll(/<h3\b[^>]*>([^<>]+)<\/h3>/gi)].some(m=>fold(decode(m[1]))===fold(op.value)&&fold(decode(m[1]))!==fold(op.section)))invalid();
 const edited=block.slice(0,h.index)+'<h3'+h[1]+'>'+esc(op.value)+'</h3>'+block.slice(h.index+h[0].length);
 return html.replace(main,()=>main.replace(block,()=>edited));
}
function appendCard(html,op){
 const {main,block}=matchingBlock(html,'section-text',op.section);
 // Business data belongs to the owner dashboard. This operation adds static
 // editorial content only to an existing simple article grid.
 if(/\bdata-xs-feature=/i.test(block.match(/^<section\b[^>]*>/i)[0]))invalid();
 // A wrapper div may consume the grid's closing tag in a regex scan; locate
 // the class directly as a separate bounded match if necessary.
 const openings=[...block.matchAll(/<div\b[^<>]*\bclass="([^"]*)"[^<>]*>/gi)].filter(m=>m[1].split(/\s+/).some(c=>c==='items'||c==='xs-flex-cards'));
 if(openings.length!==1)invalid();
 const open=openings[0],start=open.index+open[0].length,end=block.indexOf('</div>',start);
 if(end<0)invalid();const inner=block.slice(start,end),cards=[...inner.matchAll(/<article\b[^>]*>[\s\S]*?<\/article>/gi)];
 if(!cards.length||cards.length>=32||inner.replace(/<article\b[^>]*>[\s\S]*?<\/article>/gi,'').trim()||cards.some(m=>!/^<article\b[^>]*\bclass="[^"]*\bitem\b[^"]*"/i.test(m[0])||/<article\b/i.test(m[0].replace(/^<[^>]*>/,''))))invalid();
 if([...main.matchAll(/<h3\b[^>]*>([^<>]+)<\/h3>/gi)].some(m=>fold(decode(m[1]))===fold(op.title)))invalid();
 const card='<article class="item"><h3>'+esc(op.title)+'</h3><p>'+esc(op.value)+'</p></article>';
 return html.replace(main,()=>main.replace(block,()=>block.slice(0,end)+card+block.slice(end)));
}
function renameSection(html,op){
 const {main,block}=matchingBlock(html,'section-text',op.section);
 const h=unique(block,/<h2\b([^>]*)>([^<>]+)<\/h2>/gi);
 if([...main.matchAll(/<h2\b[^>]*>([^<>]+)<\/h2>/gi)].some(m=>fold(decode(m[1]))===fold(op.value)&&fold(decode(m[1]))!==fold(op.section)))invalid();
 const tag=block.match(/^<section\b[^>]*>/i)[0], ids=new Set([/\bid="([^"]+)"/i.exec(tag)?.[1],/\bid="([^"]+)"/i.exec(h[1])?.[1]].filter(Boolean));
 const updated=block.slice(0,h.index)+'<h2'+h[1]+'>'+esc(op.value)+'</h2>'+block.slice(h.index+h[0].length);
 // Keep anchors stable. Update only links that already point at this exact
 // section and use its old heading as the link's entire label.
 return html.replace(main,()=>main.replace(block,()=>updated)).replace(/<a\b([^>]*)>([^<>]+)<\/a>/gi,(original,attrs,text)=>{
  const href=/\bhref="#([^"]+)"/i.exec(attrs)?.[1];
  return ids.has(href)&&fold(decode(text))===fold(op.section)?'<a'+attrs+'>'+esc(op.value)+'</a>':original;
 });
}
function moveSection(html,op){
 const {main,block}=matchingBlock(html,'section-text',op.section),reference=matchingBlock(html,'section-text',op.relative).block;
 if(block===reference||/data-section-kind="hero"/i.test(block)||op.position==='before'&&/data-section-kind="hero"/i.test(reference))invalid();
 // Generated main sections are siblings. Refuse ambiguous/nested structures;
 // move the original bytes, including IDs, forms, gallery and business data.
 const sections=[...main.matchAll(/<section\b[^>]*>[\s\S]*?<\/section>/gi)];
 if(sections.length!==[...main.matchAll(/<section\b/gi)].length||sections.some(m=>/<section\b/i.test(m[0].replace(/^<[^>]*>/,'')))||sections.slice(1).some((m,i)=>main.slice(sections[i].index+sections[i][0].length,m.index).trim()))invalid();
 const reordered=main.replace(block,'').replace(reference,()=>op.position==='before'?block+reference:reference+block);
 const ids=[...reordered.matchAll(/<section\b[^>]*\bid="([^"]+)"/gi)].map(m=>m[1]);
 // Section navigation follows the new order when it is a complete local
 // anchor menu. Preserve other navigation, labels and link attributes.
 return html.replace(main,()=>reordered).replace(/(<nav\b[^>]*>)([\s\S]*?)(<\/nav>)/gi,(original,start,body,end)=>{
  const links=[...body.matchAll(/<a\b[^>]*>[^<>]+<\/a>/gi)];
  const local=links.map(x=>({html:x[0],id:/\bhref="#([^"]+)"/i.exec(x[0])?.[1]})).filter(x=>x.id);
  if(!ids.length||local.length!==ids.length||new Set(local.map(m=>m.id)).size!==ids.length||ids.some(id=>!local.some(m=>m.id===id))||body.replace(/<a\b[^>]*>[^<>]+<\/a>/gi,'').trim())return original;
  let i=0;return start+body.replace(/<a\b[^>]*>[^<>]+<\/a>/gi,a=>{if(!/\bhref="#[^"]+"/i.test(a))return a;const id=ids[i++];return local.find(x=>x.id===id).html})+end;
 });
}
function appendSection(html,op){
 const main=unique(html,/<main\b[^>]*>[\s\S]*?<\/main>/gi)[0];
 if([...main.matchAll(/<section\b/gi)].length>=40||[...main.matchAll(/<h2\b[^>]*>([^<>]+)<\/h2>/gi)].some(m=>fold(decode(m[1]))===fold(op.title)))invalid();
 const ids=new Set([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]));
 let i=0;while(ids.has('xsus-assistant-'+i))i++;
 const id='xsus-assistant-'+i,sectionId='xsus-assistant-block-'+i;
 if(ids.has(sectionId))invalid();
 const section='<section id="'+sectionId+'"'+(/\bdata-xs-flex(?:\s|>)/.test(html)?' class="xs-brief-section xs-brief-custom"':'')+' aria-labelledby="'+id+'" data-section-kind="features"><h2 id="'+id+'">'+esc(op.title)+'</h2><p>'+esc(op.value)+'</p></section>';
 const previousIds=[...main.matchAll(/<section\b[^>]*\bid="([^"]+)"/gi)].map(m=>m[1]);
 return html.replace(main,()=>main.replace(/<\/main>$/i,()=>section+'</main>')).replace(/(<nav\b[^>]*>)([\s\S]*?)(<\/nav>)/gi,(all,open,body,close)=>{
  const local=[...body.matchAll(/<a\b[^>]*\bhref="#([^"]+)"[^>]*>[^<>]+<\/a>/gi)];
  if(!previousIds.length||local.length!==previousIds.length||previousIds.some(id=>!local.some(m=>m[1]===id)))return all;
  const last=local.at(-1),at=last.index+last[0].length;
  return open+body.slice(0,at)+'<a href="#'+sectionId+'">'+esc(op.title)+'</a>'+body.slice(at)+close;
 });
}
function renamePage(files,op){
 const old=readSeo(files[op.path]).heading;
 if(!old||Object.keys(files).filter(p=>p.endsWith('.html')&&p!==op.path).some(p=>fold(readSeo(files[p]).heading)===fold(op.value)))invalid();
 let html=files[op.path];
 html=replace(html,/<h1>[^<>]+<\/h1>/gi,()=>'<h1>'+esc(op.value)+'</h1>');
 // Preserve a custom SEO title; rename the default generated title only.
 html=replace(html,/<title>([^<>]+)<\/title>/gi,m=>{
  const title=decode(m[1]);if(title===old)return '<title>'+esc(op.value)+'</title>';
  if(title.startsWith(old+' | ')||title.startsWith(old+' · '))return '<title>'+esc(op.value+title.slice(old.length))+'</title>';
  return m[0];
 });
 const matchingH2=[...html.matchAll(/<h2\b([^>]*)>([^<>]+)<\/h2>/gi)].filter(m=>fold(decode(m[2]))===fold(old));
 if(matchingH2.length===1)html=html.replace(matchingH2[0][0],()=>'<h2'+matchingH2[0][1]+'>'+esc(op.value)+'</h2>');
 files[op.path]=html;
 for(const path of Object.keys(files).filter(p=>p.endsWith('.html'))){
  const href=posix.relative(posix.dirname(path),op.path);
  files[path]=files[path].replace(/<a\b([^>]*)>([^<>]+)<\/a>/gi,(original,attrs,text)=>{
   const dest=/\bhref="([^"]+)"/i.exec(attrs)?.[1];
   return dest===href&&fold(decode(text))===fold(old)?'<a'+attrs+'>'+esc(op.value)+'</a>':original;
  });
 }
}
const styles={
 'large-text':{key:'text',css:'main p,main .item p,main label{font-size:clamp(1.1rem,2vw,1.3rem)!important;line-height:1.7!important}'},
 'regular-text':{key:'text',css:''},
 'round-buttons':{key:'button',css:'body.xs-professional-home .xs-hero-link,body.xs-creative :is(.xs-hero-link,.xs-brief-button),body .xs-hero-link,main button,.xsus-public-form button{border-radius:2rem}'},
 'square-buttons':{key:'button',css:'body.xs-professional-home .xs-hero-link,body.xs-creative :is(.xs-hero-link,.xs-brief-button),body .xs-hero-link,main button,.xsus-public-form button{border-radius:.2rem}'}
};
function editSectionCardLayout(files,op){
 const html=files[op.path],{main,block}=matchingBlock(html,'section-text',op.section);
 const candidates=[...block.matchAll(/<div\b([^<>]*\bclass="([^"]*)"[^<>]*)>/gi)].filter(m=>m[2].split(/\s+/).some(c=>c==='items'||c==='xs-flex-cards'));
 if(candidates.length!==1||!['one','two','three'].includes(op.columns))invalid();
 const count=[...block.matchAll(/<article\b[^<>]*\bclass="([^"]*)"[^<>]*>/gi)].filter(m=>m[1].split(/\s+/).includes('item')).length;
 if(count<({one:1,two:2,three:3}[op.columns]))invalid();
 const open=candidates[0][0],classes=candidates[0][2].split(/\s+/).filter(Boolean).filter(c=>!/^xs-ve-layout-(?:one|two|three)$/.test(c));
 classes.push('xs-ve-layout-'+op.columns);
 const updated=block.replace(open,()=>open.replace(/\bclass="[^"]*"/,()=> 'class="'+classes.join(' ')+'"'));
 files[op.path]=html.replace(main,()=>main.replace(block,()=>updated));
 if(!Object.hasOwn(files,'design.css'))invalid();
 files['design.css']=ensureSectionLayouts(files['design.css']);
}
const scopedStyles={
 minimal:'background:transparent!important;box-shadow:none!important;border:0!important;border-bottom:1px solid var(--accent)!important;border-radius:0!important',
 elegant:'background:var(--surface)!important;box-shadow:none!important;border:1px solid var(--accent)!important;border-radius:.2rem!important',
 editorial:'background:transparent!important;border:0!important;border-top:1px solid var(--accent)!important;border-radius:0!important;box-shadow:none!important',
 showcase:'background:color-mix(in srgb,var(--accent) 10%,var(--surface))!important;border:1px solid var(--accent)!important;border-radius:1.5rem!important',
 balanced:'background:var(--surface)!important;border:1px solid color-mix(in srgb,var(--accent) 35%,var(--surface))!important;border-radius:.8rem!important'
};
const scopeCss='\n/* XSUS assistant scoped design */\n'+Object.entries(scopedStyles).map(([style,css])=>{
 const base='body main :is(section,article).xs-assistant-scoped.xs-assistant-tone-'+style+':not([class*="xs-ve-"])';
 const font=['elegant','editorial'].includes(style)?"Georgia,serif":"system-ui,sans-serif";
 return base+'{'+css+'}'+base+'>:is(h2,h3):not([class*="xs-ve-"]){font-family:'+font+'!important;letter-spacing:-.025em}';
}).join('\n')+'\n';
function applyScopedStyle(files,op){
 const html=files[op.path],{main,block}=matchingBlock(html,op.kind,op.section);
 if(!Object.hasOwn(scopedStyles,op.style)||!Object.hasOwn(files,'design.css'))invalid();
 const tag=block.match(/^<(?:section|article)\b[^>]*>/i)[0];
 // Preserve layout, identifiers, media and the user's manual overrides.
 const match=/\bclass="([^"]*)"/i.exec(tag);if(match?.[1].split(/\s+/).some(c=>c.startsWith('xs-ve-')))invalid();const classes=(match?.[1]??'').split(/\s+/).filter(Boolean).filter(c=>c!=='xs-assistant-scoped'&&!c.startsWith('xs-assistant-tone-'));
 classes.push('xs-assistant-scoped','xs-assistant-tone-'+op.style);
 const updated=match?tag.replace(match[0],()=> 'class="'+classes.join(' ')+'"'):tag.replace(/>$/,()=> ' class="'+classes.join(' ')+'">');
 files[op.path]=html.replace(main,()=>main.replace(block,()=>updated+block.slice(tag.length)));
 if(!files['design.css'].includes('/* XSUS assistant scoped design */'))files['design.css']+=scopeCss;
}
export function applyAssistantEdit(files,op){
 if(op.kind==='style'){
  if(!Object.hasOwn(files,'design.css'))invalid();
  if(op.style.startsWith('composition-')){files['design.css']=withComposition(files['design.css'],op.style.slice(12));applyCreativeComposition(files,op.style.slice(12));clearOriginalComposition(files);return}
  if(op.style==='motion-on'||op.style==='motion-off'){for(const path of Object.keys(files).filter(p=>p.endsWith('.html')))files[path]=clearRedesignAxes(files[path],['motion']);if(!setIntelligentMotion(files,op.style==='motion-on'))files['design.css']=withMotion(files['design.css'],op.style==='motion-on');return}
  if(!Object.hasOwn(styles,op.style))invalid();
  const {key,css}=styles[op.style],marker=new RegExp('\\n?/\\* XSUS assistant '+key+' start \\*/[\\s\\S]*?/\\* XSUS assistant '+key+' end \\*/\\n?','g');
  const source=files['design.css'];const before=source.replace(marker,'');
  if(!css){files['design.css']=before;return}
  files['design.css']=before+'\n/* XSUS assistant '+key+' start */'+css+'/* XSUS assistant '+key+' end */\n';return;
 }
 if(op.kind==='section-style'||op.kind==='card-style'){applyScopedStyle(files,op);return}
 if(op.kind==='section-layout'){editSectionCardLayout(files,op);return}
 if(op.kind==='rename-page'){renamePage(files,op);return}
 if(op.kind==='card-title'){files[op.path]=renameCard(files[op.path],op);return}
 if(op.kind==='add-card'){files[op.path]=appendCard(files[op.path],op);return}
 if(op.kind==='rename-section'){files[op.path]=renameSection(files[op.path],op);return}
 if(op.kind==='move-section'){files[op.path]=moveSection(files[op.path],op);return}
 if(op.kind==='add-section'){files[op.path]=appendSection(files[op.path],op);return}
 if(op.kind==='card-text'||op.kind==='section-text'){files[op.path]=replaceNamedText(files[op.path],op);return}
 invalid();
}
