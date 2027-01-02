import {isSafeProfessionalNavBody,menuTokens,renderMenuTokens} from './professional-menu-structure.mjs';
import {inheritDesignForPage} from './design-memory.mjs';
import {clearRedesignAxes} from './creative-redesign-css.mjs';
import {posix} from 'node:path';
import {compositionForName} from './advanced-composition.mjs';
import {readSeo} from './seo.mjs';
import {resolveAssistantPage} from './assistant-edits.mjs';
const fold=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const decode=v=>String(v).replace(/&(?:amp|lt|gt|quot|#39);/g,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','#39;':"'",'&#39;':"'"}[m]));
const invalid=()=>{throw TypeError('Invalid contextual target')};
const q='(?:"[^"]+"|“[^”]+”|«[^»]+»)';
const ref='(?:'+q+'|[\\p{L}\\p{N}_./ -]{1,120}?)';
const value=(s,max=200)=>{s=s.trim().replace(/^(?:"([^"]+)"|“([^”]+)”|«([^»]+)»)$/u,(_,a,b,c)=>a??b??c).trim();if(!s||s.length>max||/[\u0000-\u001f]/u.test(s))throw TypeError('Unsupported contextual edit');return s};
const re=s=>new RegExp(s,'isu');
const page='(?:faqen|faqes|faqe|the page|page|la page)';
const dest='(?:ne|në|to|en|à)';
const add='(?:shto|add|ajoute(?:r|z)?)\\s+(?:(?:nj[eë]|a|an|une|un)\\s+)?';
const article='(?:(?:the|la|le)\\s+)?';
const pageOn='(?:ne faqen|në faqen|on (?:the )?page|in (?:the )?page|sur la page|dans la page)';
const btn='(?:butonin|butonit|button|bouton)';
export function parseStructuralEdit(s){
 let m;
 m=re('^(?:beje|bëje|make|rendez)\\s+'+page+'\\s+('+ref+')\\s+(?:me|më|more|plus)\\s+(.+?)\\.?$').exec(s);
 if(m){const style=compositionForName(m[2]);if(style)return {kind:'page-style',target:value(m[1]),style}}
 m=re('^'+add+'(?:faqen?|page)\\s+('+ref+')\\s*:\\s*(.+)$').exec(s);
 if(m)return {kind:'add-page',title:value(m[1],80),body:value(m[2],2000)};
 m=re('^'+add+'(?:aty|there|ici|dans cette page)\\s+(?:(?:nj[eë]|a|une)\\s+)?(?:seksionin|seksion|section)\\s+('+q+')\\s*:\\s*(.+)$').exec(s);
 if(m)return {kind:'add-section',requiresFocus:true,title:value(m[1],120),value:value(m[2],2000)};
 m=re('^(?:zhvendos|leviz|lëviz|move|place|deplace(?:r|z)?|déplace(?:r|z)?)\\s+'+page+'\\s+('+ref+')\\s+(para|pas|before|after|avant|apres|après)\\s+(?:'+page+'\\s+)?('+ref+')[.!]?$').exec(s);
 if(m)return {kind:'move-page',target:value(m[1]),relative:value(m[3]),position:/^(para|before|avant)$/u.test(fold(m[2]))?'before':'after'};
 m=re('^(?:lidhe|lidhi|link|connect|relie(?:r|z)?|liez)\\s+'+article+btn+'\\s+('+q+')\\s+'+pageOn+'\\s+('+ref+')\\s+(?:me|to|à|vers)\\s+'+page+'\\s+('+ref+')(?:\\s+(?:te seksioni|tek seksioni|to section|at section|vers la section|à la section)\\s+('+ref+'))?[.!]?$').exec(s);
 if(m)return {kind:'link-button',button:value(m[1]),target:value(m[2]),destination:value(m[3]),...(m[4]?{destinationSection:value(m[4])}:{})};
 m=re('^(?:ndrysho|change|modifie(?:r|z)?)\\s+(?:tekstin e|the text of(?: the)?|le texte du)\\s+'+btn+'\\s+('+q+')\\s+'+pageOn+'\\s+('+ref+')\\s+'+dest+'\\s+(.+)$').exec(s);
 if(m)return {kind:'button-label',button:value(m[1]),target:value(m[2]),value:value(m[3],120)};
 return null;
}
const attr=(tag,k)=>new RegExp('(?:^|\\s)'+k+'="([^"]*)"','i').exec(tag)?.[1];
function one(source,pattern){const a=[...source.matchAll(pattern)];if(a.length!==1)invalid();return a[0]}
const update=(source,match,next)=>source.slice(0,match.index)+next+source.slice(match.index+match[0].length);
const links=body=>[...body.matchAll(/<a\b([^<>]*)>([^<>]+)<\/a>/gi)];
const siteNav=(html,fn)=>html.replace(/<(header|footer)\b[^>]*>[\s\S]*?<\/\1>/gi,shell=>shell.replace(/(<nav\b[^>]*>)([\s\S]*?)(<\/nav>)/gi,(all,open,body,close)=>open+fn(body)+close));
const route=(path,href)=>href&&!href.startsWith('#')?posix.normalize(posix.join(posix.dirname(path),href.split('#')[0])):null;
const relative=(from,to)=>posix.relative(posix.dirname(from),to);
const link=(href,label,current=false)=>'<a href="'+esc(href)+'"'+(current?' aria-current="page"':'')+'>'+esc(label)+'</a>';
const homeLabels={en:'Home',sq:'Kreu',fr:'Accueil'};
const galleryCopy={en:['Gallery','Photographs and descriptions will be added by the website owner. Only approved images will be published here.'],sq:['Galeria','Fotografitë dhe përshkrimet do të shtohen nga pronari. Këtu do të publikohen vetëm imazhe të miratuara.'],fr:['Galerie','Les photographies et leurs descriptions seront ajoutées par le propriétaire. Seules les images approuvées seront publiées ici.']};
export function addStructuralPage(files,op,language){
 const [title,body]=op.kind==='gallery'?galleryCopy[language]:[op.title,op.body];
 const slug=op.kind==='gallery'?'gallery':fold(title).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,70);
 if(!slug||slug==='index')invalid();
 const path=slug+'.html',pages=Object.keys(files).filter(p=>p.endsWith('.html'));
 if(pages.some(p=>p.toLowerCase()===path||fold(readSeo(files[p]).heading)===fold(title))||op.kind==='gallery'&&pages.some(p=>/(?:^|\/)(?:gallery|galeria|galeri|galerie)\.html$/i.test(p)))throw TypeError('Page already exists');
 if(pages.length>=100||!Object.hasOwn(files,'design.css'))invalid();
 const home=files['index.html'];if(!home)invalid();
 for(const p of pages){
  let count=0;
  files[p]=siteNav(files[p],body=>{
   // Only existing simple generated menus. Never modify footer social links
   // or arbitrary nested navigation if their intended structure is unclear.
   const anchors=links(body);if(!anchors.length||!isSafeProfessionalNavBody(body))invalid();
   count++;return body+link(relative(p,path),title);
  });
  if(!count)invalid();
 }
 // Inherit exactly the home page's reviewed navigation and brand. A fragment
 // in the original menu belongs to HOME, never to the new document.
 const cloneShell=(shell)=>shell.replace(/<a\b([^<>]*)>([^<>]+)<\/a>/gi,(original,attrs,label)=>{
  const href=attr(attrs,'href');if(!href)invalid();
  const next=href.startsWith('#')?'index.html'+href:href;
  const clean=attrs.replace(/\s+aria-current="[^"]*"/gi,'').replace(/\bhref="[^"]*"/i,()=> 'href="'+esc(next)+'"');
  return '<a'+clean+(next===path?' aria-current="page"':'')+'>'+label+'</a>';
 });
 const header=cloneShell(one(files['index.html'],/<header\b[^>]*>[\s\S]*?<\/header>/gi)[0]).replace(/<details class="xs-menu-group" open>/g,'<details class="xs-menu-group">');
 const foot=[...files['index.html'].matchAll(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi)];if(foot.length>1)invalid();
 const oldBody=one(home,/<body\b[^>]*>/gi)[0],{classes,fontLink}=inheritDesignForPage(files,home);
 // Content-only page; no invented bookings/catalog/payments or copied forms.
 // Preserve the flexible marker so a route name cannot activate a feature.
 const open='<body'+(classes.length?' class="'+classes.join(' ')+'"':'') + ' data-xs-flex'+(attr(oldBody,'data-xs-disabled-features')?' data-xs-disabled-features="'+esc(attr(oldBody,'data-xs-disabled-features'))+'"':'')+'>';
 const sectionClass=classes.includes('xs-structured-brief')?' class="xs-brief-section xs-brief-custom"':'';
 files[path]='<!doctype html><html lang="'+language+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>'+esc(title)+'</title><link rel="stylesheet" href="design.css">'+fontLink+'</head>'+open+header+'<main><h1>'+esc(title)+'</h1><section id="information"'+sectionClass+' aria-labelledby="section-0" data-section-kind="features"><h2 id="section-0">'+esc(title)+'</h2><p>'+esc(body)+'</p></section></main>'+(foot[0]?cloneShell(foot[0][0]):'')+'</body></html>';
 return path;
}
export function movePageNavigation(files,op){
 const other=resolveAssistantPage(files,op.relative);if(other===op.path)invalid();
 let moved=0;
 for(const p of Object.keys(files).filter(p=>p.endsWith('.html'))){
  files[p]=siteNav(files[p],body=>{
   const all=links(body),source=all.filter(a=>route(p,attr(a[1],'href'))===op.path&&!attr(a[1],'href').includes('#')),dest=all.filter(a=>route(p,attr(a[1],'href'))===other&&!attr(a[1],'href').includes('#'));
   if(!source.length&&!dest.length)return body;
   const tokens=menuTokens(body);if(source.length!==1||dest.length!==1||!tokens)invalid();
   const sourceToken=tokens.find(t=>t.links.includes(source[0][0])),destToken=tokens.find(t=>t.links.includes(dest[0][0]));
   // Reorder ordinary top-level links, or siblings inside one explicit submenu.
   // Crossing groups would silently change hierarchy, so request an explicit ungroup/regroup instead.
   if(sourceToken===destToken&&sourceToken?.kind==='group'){
    const remaining=sourceToken.links.filter(a=>a!==source[0][0]),at=remaining.indexOf(dest[0][0]);remaining.splice(at+(op.position==='after'?1:0),0,source[0][0]);sourceToken.links=remaining;
   }else if(sourceToken?.kind==='link'&&destToken?.kind==='link'){
    tokens.splice(tokens.indexOf(sourceToken),1);tokens.splice(tokens.indexOf(destToken)+(op.position==='after'?1:0),0,sourceToken);
   }else invalid();
   moved++;return renderMenuTokens(tokens);
  });
 }
 if(!moved)invalid();
}
export function editButton(files,op){
 const html=files[op.path],main=one(html,/<main\b[^>]*>[\s\S]*?<\/main>/gi);
 const candidates=links(main[0]).filter(a=>fold(decode(a[2]))===fold(op.button)&&/(?:^|\s)(?:xs-brief-button|xs-hero-link)(?:\s|$)/.test(attr(a[1],'class')??''));
 if(candidates.length!==1)invalid();const a=candidates[0];
 // Pledges and business-specific actions are not ordinary navigation buttons.
 if(/\bdata-xs-|\b(?:onclick|target)=/i.test(a[1])||!attr(a[1],'href'))invalid();
 let changed;
 if(op.kind==='button-label')changed='<a'+a[1]+'>'+esc(op.value)+'</a>';
 else{
  const path=resolveAssistantPage(files,op.destination);let fragment='';
  if(op.destinationSection){
   const sections=[...files[path].matchAll(/<section\b([^<>]*)>[\s\S]*?<\/section>/gi)].filter(s=>{const h=/<h2\b[^>]*>([^<>]+)<\/h2>/i.exec(s[0]);return h&&fold(decode(h[1]))===fold(op.destinationSection)});
   if(sections.length!==1)invalid();
   const id=attr(sections[0][1],'id')??attr(/<h2\b[^>]*>/i.exec(sections[0][0])?.[0]??'','id');if(!id||! /^[a-zA-Z0-9_-]+$/.test(id))invalid();fragment='#'+id;
  }
  const href=(path===op.path&&fragment?'':relative(op.path,path))+fragment;
  changed='<a'+a[1].replace(/\bhref="[^"]*"/i,()=> 'href="'+esc(href)+'"')+'>'+a[2]+'</a>';
 }
 files[op.path]=update(html,main,update(main[0],a,changed));
}
const pageStyles={
 minimal:'--xs-assistant-page-radius:0px;--xs-assistant-page-font:system-ui,sans-serif;--xs-assistant-page-surface:transparent',
 elegant:'--xs-assistant-page-radius:.25rem;--xs-assistant-page-font:Georgia,serif;--xs-assistant-page-surface:var(--surface)',
 editorial:'--xs-assistant-page-radius:0px;--xs-assistant-page-font:Georgia,serif;--xs-assistant-page-surface:transparent',
 showcase:'--xs-assistant-page-radius:1.5rem;--xs-assistant-page-font:system-ui,sans-serif;--xs-assistant-page-surface:color-mix(in srgb,var(--accent) 10%,var(--surface))',
 balanced:'--xs-assistant-page-radius:.8rem;--xs-assistant-page-font:system-ui,sans-serif;--xs-assistant-page-surface:var(--surface)'
};
export function stylePage(files,op){
 const html=clearRedesignAxes(files[op.path],['layout','type','cards','nav']),open=one(html,/<body\b[^>]*>/gi),classList=(attr(open[0],'class')??'').split(/\s+/).filter(Boolean);
 if(!Object.hasOwn(pageStyles,op.style)||!Object.hasOwn(files,'design.css')||classList.some(x=>x.startsWith('xs-ve-')))invalid();
 const classes=classList.filter(x=>!x.startsWith('xs-assistant-page-')).concat('xs-assistant-page-'+op.style).join(' ');
 const next=attr(open[0],'class')!==undefined?open[0].replace(/\bclass="[^"]*"/,()=> 'class="'+classes+'"'):open[0].replace(/>$/,()=> ' class="'+classes+'">');
 files[op.path]=update(html,open,next);
 if(!files['design.css'].includes('/* XSUS assistant page design */')){
  const scope='body[class*="xs-assistant-page-"] main';
  files['design.css']+='\n/* XSUS assistant page design */\n'+Object.entries(pageStyles).map(([k,v])=>'body.xs-assistant-page-'+k+'{'+v+'}').join('\n')+'\n'+scope+'>h1:not([class*="xs-ve-"]),'+scope+' :is(h2,h3):not([class*="xs-ve-"]):not(.xs-assistant-scoped *){font-family:var(--xs-assistant-page-font)!important}'+scope+' >section:not([class*="xs-ve-"]):not(.xs-assistant-scoped){border-radius:var(--xs-assistant-page-radius)!important;background:var(--xs-assistant-page-surface)!important}\n';
 }
}
export function syncSectionNavigation(files,path,before){
 const menu=html=>[...html.matchAll(/<(?:header|footer)\b[^>]*>[\s\S]*?<\/(?:header|footer)>/gi)].flatMap(m=>[...m[0].matchAll(/<nav\b[^>]*>([\s\S]*?)<\/nav>/gi)].map(n=>links(n[1]).filter(a=>attr(a[1],'href')?.startsWith('#')))).filter(a=>a.length);
 const old=menu(before),now=menu(files[path]);if(!old.length||old.length!==now.length)return;
 const signature=a=>a.map(x=>attr(x[1],'href')).join('|');
 // A generated header and footer normally have identical anchor sets; do
 // not guess which menu was cloned when different groups use the same IDs.
 const map=new Map();
 for(let i=0;i<old.length;i++){
  const key=signature(old[i]),next=now[i];if(!next.length)continue;
  if(map.has(key)&&JSON.stringify(map.get(key).map(x=>x[0]))!==JSON.stringify(next.map(x=>x[0])))invalid();
  map.set(key,next);
 }
 for(const p of Object.keys(files).filter(p=>p.endsWith('.html')&&p!==path)){
  files[p]=siteNav(files[p],body=>{
   const all=links(body),cross=all.filter(a=>route(p,attr(a[1],'href'))===path&&attr(a[1],'href').includes('#'));
   if(!cross.length)return body;
   const key=cross.map(a=>'#'+attr(a[1],'href').split('#')[1]).join('|'),next=map.get(key);
   if(!next)return body;
   let index=0;
   return body.replace(/<a\b[^>]*>[^<>]+<\/a>/gi,a=>{
    if(!cross.some(x=>x[0]===a))return a;
    const i=index++;
    if(i===cross.length-1)return next.slice(i).map(x=>link(relative(p,path)+attr(x[1],'href'),decode(x[2]))).join('');
    return next[i]?link(relative(p,path)+attr(next[i][1],'href'),decode(next[i][2])):'';
   });
  });
 }
}
