import {posix} from 'node:path';
import {resolveAssistantPage} from './assistant-edits.mjs';
import {menuTokens,menuLinks,menuAttr,menuFold,menuDecode,menuEscape,renderMenuTokens} from './professional-menu-structure.mjs';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
import {inspectPublicationSource} from './publication.mjs';
import {clarificationError} from './requirements-intent.mjs';
export const menuEditKinds=['menu-group','menu-rename','menu-ungroup','menu-compact'];
const q='"([^"<>\\r\\n]{1,120})"';
const re=s=>new RegExp('^'+s+'[.!]?$','iu');
const rules=[
 ['menu-group',re('krijo n[eë]nmenun[eë] '+q+' me faqet (.+)')],['menu-group',re('create (?:a )?submenu '+q+' with pages (.+)')],['menu-group',re('cr[eé]ez (?:un )?sous-menu '+q+' avec les pages (.+)')],
 ['menu-rename',re('riem[eë]rto n[eë]nmenun[eë] '+q+' n[eë] '+q)],['menu-rename',re('rename submenu '+q+' to '+q)],['menu-rename',re('renommez le sous-menu '+q+' en '+q)],
 ['menu-ungroup',re('hiq n[eë]nmenun[eë] '+q+'(?: pa fshir[eë] faqet)?')],['menu-ungroup',re('remove submenu '+q+'(?: keeping the pages)?')],['menu-ungroup',re('supprimez le sous-menu '+q+'(?: sans supprimer les pages)?')],
 ['menu-compact',re('p[eë]rdor menun[eë] kompakte')],['menu-compact',re('use compact menu')],['menu-compact',re('utilisez le menu compact')],
 ['menu-compact',re('p[eë]rdor menun[eë] e hapur')],['menu-compact',re('use expanded menu')],['menu-compact',re('utilisez le menu d[eé]ploy[eé]')]
];
export function parseProfessionalMenuEdit(prompt){
 if(typeof prompt!=='string'||prompt.length>1800)return null;
 const input=prompt.trim().replace(/[“”«»]/g,'"');
 for(const [kind,r] of rules){const m=r.exec(input);if(!m)continue;
  if(kind==='menu-group'){const names=[...m[2].matchAll(/"([^"<>\r\n]{1,120})"/g)].map(x=>x[1].trim());if(names.length<2||names.length>8||m[2].replace(/"[^"<>\r\n]{1,120}"/g,'').replace(/(?:\s|,|\bdhe\b|\band\b|\bet\b|\.)/giu,'')!=='')return null;return {kind,label:m[1].trim(),pages:names}}
  if(kind==='menu-compact')return {kind,compact:/kompakte|compact/iu.test(input)};
  return {kind,label:m[1].trim(),...(kind==='menu-rename'?{newLabel:m[2].trim()}:{})};
 }
 return null;
}
const cssMarker='/* XSUS professional menu */';
const css=`\n${cssMarker}\nbody header .xs-professional-mobile{min-width:0;max-width:100%}body header .xs-professional-mobile>summary{min-height:44px;min-width:44px;cursor:pointer;padding:.6rem;box-sizing:border-box;font:inherit;font-weight:700;color:var(--fg)}body header nav.xs-professional-nav{display:flex!important;flex-wrap:wrap!important;align-items:flex-start!important;gap:.45rem!important;min-width:0;max-width:100%}body header nav.xs-professional-nav>a,body header nav.xs-professional-nav .xs-menu-group>summary,body header nav.xs-professional-nav .xs-menu-items>a{display:flex!important;align-items:center;min-height:44px;min-width:44px;box-sizing:border-box;max-width:100%;padding:.55rem .8rem;white-space:normal;overflow-wrap:anywhere;line-height:1.35;color:var(--fg)}body header nav.xs-professional-nav .xs-menu-group{min-width:0;max-width:100%;border:1px solid var(--accent);border-radius:.5rem}body header nav.xs-professional-nav .xs-menu-group>summary{cursor:pointer;justify-content:space-between;font-weight:700;gap:.7rem;list-style:none}body header nav.xs-professional-nav .xs-menu-group>summary::after{content:'+';font-weight:700;color:var(--accent)}body header nav.xs-professional-nav .xs-menu-group[open]>summary::after{content:'−'}body header nav.xs-professional-nav .xs-menu-items{display:flex;flex-direction:column;gap:.15rem;padding:.15rem .3rem .4rem}body header nav.xs-professional-nav a[aria-current="page"]{font-weight:700;text-decoration:underline;text-underline-offset:.2em;color:var(--accent)}body header nav.xs-professional-nav :is(a,summary):focus-visible,body header .xs-professional-mobile>summary:focus-visible{outline:2px solid var(--accent);outline-offset:2px}\n@media(min-width:641px){body header .xs-professional-mobile[open]>summary{display:none!important}body header .xs-professional-mobile:not([open])>summary{display:flex!important;align-items:center}body header .xs-professional-mobile:not([open])>nav{display:flex!important}body header .xs-professional-mobile:not([open])::details-content{content-visibility:visible!important;display:block!important}}\n@media(max-width:640px){body header .xs-professional-mobile{width:100%;flex:1 1 100%}body header .xs-professional-mobile>summary{display:flex!important;align-items:center;justify-content:flex-start;border:1px solid var(--accent);border-radius:.5rem}body header nav.xs-professional-nav{display:flex!important;flex-direction:column!important;align-items:stretch!important;gap:.3rem!important;width:100%;padding-top:.4rem}body header nav.xs-professional-nav .xs-menu-group{width:100%;box-sizing:border-box}body header nav.xs-professional-nav .xs-menu-items>a{padding-inline:1.1rem}body header .xs-professional-mobile:not([open])>nav{display:none!important}}\n`;
const questions={en:'Choose one existing header menu, unique group name, and at least two unique top-level pages. Existing page links must be consistent across the website.',sq:'Zgjidh emrin unik të nënmenusë dhe të paktën dy faqe ekzistuese në menunë kryesore. Lidhjet e menusë duhet të përputhen në të gjitha faqet.',fr:'Choisissez un nom de sous-menu unique et au moins deux pages distinctes du menu principal. Les liens doivent correspondre sur toutes les pages.'};
const href=a=>menuAttr(a,'href');
const route=(path,a)=>{const h=href(a);return h&&!h.startsWith('#')&&!h.includes('#')?posix.normalize(posix.join(posix.dirname(path),h)):null};
function headerMenu(html,fail){const heads=[...html.matchAll(/<header\b[^>]*>[\s\S]*?<\/header>/gi)];if(heads.length!==1)fail();const header=heads[0],navs=[...header[0].matchAll(/(<nav\b[^>]*>)([\s\S]*?)(<\/nav>)/gi)];if(navs.length!==1)fail();const nav=navs[0],tokens=menuTokens(nav[2]);if(!tokens||!tokens.flatMap(t=>t.links).length)fail();return {header,nav,tokens}}
const replace=(s,m,v)=>s.slice(0,m.index)+v+s.slice(m.index+m[0].length);
function classify(tag,klass){const old=menuAttr(tag,'class');if(old?.split(/\s+/).includes(klass))return tag;return old!==undefined?tag.replace(/\bclass="[^"]*"/i,()=> 'class="'+old+' '+klass+'"'):tag.replace(/>$/,()=> ' class="'+klass+'">')}
function renderHeader(html,header,nav,tokens,language,compact,fail){
 const rendered=classify(nav[1],'xs-professional-nav')+renderMenuTokens(tokens)+nav[3];
 // Existing generated mobile disclosure has a single summary preceding the nav.
 const before=header[0].slice(0,nav.index),after=header[0].slice(nav.index+nav[0].length);
 const outer=/<details\b([^<>]*)><summary>([^<>]+)<\/summary>\s*$/i.exec(before);let next;
 if(outer){if(!/^\s*<\/details>/i.test(after))fail();let open=classify('<details'+outer[1]+'>','xs-professional-mobile');if(compact!==undefined){open=open.replace(/\sopen(?=\s|>)/gi,'');if(!compact)open=open.replace(/>$/, ' open>')};next=before.slice(0,outer.index)+open+'<summary>'+outer[2]+'</summary>'+rendered+after;}
 else {const label={en:'Menu',sq:'Menuja',fr:'Menu'}[language]??'Menu';next=before+'<details class="xs-professional-mobile"'+(compact?'':' open')+'><summary>'+label+'</summary>'+rendered+'</details>'+after;}
 return replace(html,header,next);
}
export function prepareProfessionalMenuEdit(original,prompt,language='en'){
 const op=parseProfessionalMenuEdit(prompt);if(!op)return null;
 const fail=()=>{throw clarificationError([questions[language]??questions.en])};
 if(!validateProject(original).valid||typeof original['design.css']!=='string')fail();
 const paths=Object.keys(original).filter(p=>p.endsWith('.html'));if(paths.length>100)fail();
 const files={...original},home=headerMenu(files['index.html'],fail),base=home.tokens.flatMap(t=>t.links).map(a=>route('index.html',a));
 if(base.some(p=>!p||!Object.hasOwn(files,p))||new Set(base).size!==base.length||base.length!==paths.length)fail();
 const label=menuFold(op.label),newLabel=menuFold(op.newLabel);let selected;
 if(op.kind==='menu-group'){try{selected=op.pages.map(p=>resolveAssistantPage(files,p))}catch{fail()};if(!label||selected.includes('index.html')||new Set(selected).size!==selected.length||selected.some(p=>!base.includes(p)))fail()}
 const names=home.tokens.map(t=>t.kind==='group'?menuFold(t.label):menuFold(/>([^<>]+)<\/a>$/i.exec(t.links[0])[1]));
 if(op.kind==='menu-group'&&names.includes(label)||op.kind==='menu-rename'&&(!newLabel||names.includes(newLabel)&&label!==newLabel))fail();
 for(const path of paths){const html=files[path],{header,nav,tokens}=headerMenu(html,fail),current=tokens.flatMap(t=>t.links).map(a=>route(path,a));
  if(JSON.stringify(current)!==JSON.stringify(base)||JSON.stringify(tokens.map(t=>[t.kind,t.kind==='group'?menuFold(t.label):'',t.links.length]))!==JSON.stringify(home.tokens.map(t=>[t.kind,t.kind==='group'?menuFold(t.label):'',t.links.length])))fail();
  if(op.kind==='menu-group'){
   const chosen=tokens.filter(t=>t.kind==='link'&&selected.includes(route(path,t.links[0])));if(chosen.length!==selected.length)fail();const destination=tokens.indexOf(chosen[0]),members=selected.map(p=>chosen.find(t=>route(path,t.links[0])===p).links[0]);
   tokens.splice(destination,0,{kind:'group',label:op.label,links:members});for(const t of chosen)tokens.splice(tokens.indexOf(t),1);
  }else if(op.kind!=='menu-compact'){const groups=tokens.filter(t=>t.kind==='group'&&menuFold(t.label)===label);if(groups.length!==1)fail();const group=groups[0];if(op.kind==='menu-rename')group.label=op.newLabel;else tokens.splice(tokens.indexOf(group),1,...group.links.map(a=>({kind:'link',links:[a]})));}
  files[path]=renderHeader(html,header,nav,tokens,/<html\b[^>]*\blang="(en|sq|fr)"/i.exec(html)?.[1]??language,op.kind==='menu-compact'?op.compact:undefined,fail);
  // Retain every original anchor byte, including current page attributes.
  const after=headerMenu(files[path],fail);if(JSON.stringify(menuLinks(nav[2]).sort())!==JSON.stringify(menuLinks(after.nav[2]).sort()))fail();
 }
 if(!files['design.css'].includes(cssMarker))files['design.css']+=css;
 if(Object.keys(files).every(p=>files[p]===original[p]))throw TypeError('No changes');
 if(!validateProject(files).valid||!auditGeneratedWebsite(files).valid||paths.some(p=>!inspectPublicationSource(files,p).ok))fail();
 return {files,operations:[{kind:op.kind}]};
}
