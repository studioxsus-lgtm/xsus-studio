import {posix} from 'node:path';
import {resolveAssistantPage} from './assistant-edits.mjs';
import {pageRole} from './content-grounding.mjs';
import {readSeo} from './seo.mjs';
import {menuTokens,menuLinks,menuAttr,menuFold,menuDecode,menuEscape,renderMenuTokens} from './professional-menu-structure.mjs';
import {validateProject} from './quality.mjs';
import {auditGeneratedWebsite} from './quality-audit.mjs';
import {inspectPublicationSource} from './publication.mjs';
import {clarificationError} from './requirements-intent.mjs';
export const menuEditKinds=['menu-group','menu-rename','menu-ungroup','menu-compact'];
const q='"([^"<>\\r\\n]{1,120})"';
const re=s=>new RegExp('^'+s+'[.!]?$','iu');
const rules=[
 ['menu-auto',re('(?:organizo|rregullo|p[eë]rmir[eë]so) (?:automatikisht )?menun[eë](?: e website-it)?(?: automatikisht| n[eë] m[eë]nyr[eë] profesionale)?')],['menu-auto',re('(?:b[eë]je|krijo) (?:nj[eë] )?menu(?:n[eë])? (?:m[eë] )?profesionale')],
 ['menu-auto',re('(?:organize|optimise|optimize|improve) (?:the )?menu(?: automatically| professionally)?')],['menu-auto',re('(?:make|create) (?:a |the )?(?:more )?professional menu')],
 ['menu-auto',re('(?:organisez|optimisez|am[eé]liorez) le menu(?: automatiquement| professionnellement)?')],['menu-auto',re('cr[eé]ez (?:un )?menu professionnel')],
 ['menu-group',re('krijo n[eë]nmenu(?:n[eë])? '+q+' me faqet (.+)')],['menu-group',re('create (?:a )?submenu '+q+' with pages (.+)')],['menu-group',re('cr[eé]ez (?:un )?sous-menu '+q+' avec les pages (.+)')],
 ['menu-rename',re('riem[eë]rto n[eë]nmenun[eë] '+q+' n[eë] '+q)],['menu-rename',re('rename submenu '+q+' to '+q)],['menu-rename',re('renommez le sous-menu '+q+' en '+q)],
 ['menu-ungroup',re('hiq n[eë]nmenun[eë] '+q+'(?: pa fshir[eë] faqet)?')],['menu-ungroup',re('remove submenu '+q+'(?: keeping the pages)?')],['menu-ungroup',re('supprimez le sous-menu '+q+'(?: sans supprimer les pages)?')],
 ['menu-compact',re('p[eë]rdor menun[eë] kompakte')],['menu-compact',re('use compact menu')],['menu-compact',re('utilisez le menu compact')],
 ['menu-compact',re('p[eë]rdor menun[eë] e hapur')],['menu-compact',re('use expanded menu')],['menu-compact',re('utilisez le menu d[eé]ploy[eé]')]
];
export function parseProfessionalMenuEdit(prompt){
 if(typeof prompt!=='string'||prompt.length>1800)return null;
 const input=prompt.trim().replace(/^(?:text|plaintext)\s*\r?\n/iu,'').trim().replace(/[“”«»]/g,'"');
 for(const [kind,r] of rules){const m=r.exec(input);if(!m)continue;
  if(kind==='menu-group'){const names=[...m[2].matchAll(/"([^"<>\r\n]{1,120})"/g)].map(x=>x[1].trim());if(names.length<2||names.length>8||m[2].replace(/"[^"<>\r\n]{1,120}"/g,'').replace(/(?:\s|,|\bdhe\b|\band\b|\bet\b|\.)/giu,'')!=='')return null;return {kind,label:m[1].trim(),pages:names}}
  if(kind==='menu-auto')return {kind};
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
// Diagnose exact source constraints; an extra, hidden page or a different
// ordering of otherwise valid header links is not ambiguity in the requested group.
const reasonCopy={
 en:{source:'The saved website has broken or unsupported source. Review it before changing the menu.',header:p=>'The header menu on '+p+' is missing, ambiguous or not in a supported structure.',links:p=>'The chosen links must be unique top-level links on '+p+'. No page was changed.',name:p=>'The submenu name conflicts with an existing menu item on '+p+'.',page:'One or more named pages could not be resolved uniquely to an existing menu link.',publish:(p,r)=>'The source of '+p+' is not compatible with safe publication ('+r+'). Check this page first.'},
 sq:{source:'Website-i i ruajtur ka kod ose lidhje që nuk janë të vlefshme. Kontrolloje përpara ndryshimit të menusë.',header:p=>'Menuja kryesore në '+p+' mungon, ka disa variante ose strukturë të pambështetur.',links:p=>'Faqet e zgjedhura duhet të jenë lidhje unike të menusë kryesore në '+p+'. Asgjë nuk ndryshoi.',name:p=>'Emri i nënmenusë përplaset me një rubrikë ekzistuese në '+p+'.',page:'Një ose disa faqe të kërkuara nuk u gjetën si lidhje unike në menunë kryesore.',publish:(p,r)=>'Kodi i '+p+' nuk është i përshtatshëm për publikim të sigurt ('+r+'). Kontrollo fillimisht këtë faqe.'},
 fr:{source:'Le site enregistré contient du code ou des liens non valides. Vérifiez-le avant de modifier le menu.',header:p=>'Le menu principal de '+p+' est absent, ambigu ou non pris en charge.',links:p=>'Les pages choisies doivent être des liens principaux uniques dans '+p+'. Aucune page modifiée.',name:p=>'Le nom du sous-menu est déjà utilisé dans '+p+'.',page:'Des pages demandées ne correspondent pas à un lien principal unique.',publish:(p,r)=>'La source de '+p+' est incompatible avec la publication sécurisée ('+r+'). Vérifiez cette page.'}
};
const tokenName=t=>menuFold(t.kind==='group'?t.label:/>([^<>]+)<\/a>$/i.exec(t.links[0])?.[1]);
const linkLabel=a=>menuDecode(/>([^<>]+)<\/a>$/i.exec(a)?.[1]??'');
// Only these editorial roles may be grouped automatically. The main entry,
// bookings, contact, catalogue, orders, tickets and other conversion links
// stay where the owner put them, even when the site is long.
const informationRoles=new Set(['about','services','gallery','projects','faq','announcements','exhibitions','delivery','prices']);
const autoLabels={sq:['Informacion','Më shumë','Zbulo më shumë'],en:['Explore','Information','More'],fr:['Découvrir','Informations','En savoir plus']};
const topRoutes=(entry,p)=>entry.tokens.filter(t=>t.kind==='link').map(t=>route(p,t.links[0])).filter(Boolean);
function automaticGroup(files,menus,language){
 const home=menus.get('index.html'),links=home.tokens.filter(t=>t.kind==='link').map(t=>({path:route('index.html',t.links[0]),label:linkLabel(t.links[0])}));
 // A safe common group is selected from actual links in all existing headers,
 // not guessed from a business title or from an unlinked file.
 const chosen=links.filter(({path,label})=>path&&path!=='index.html'&&Object.hasOwn(files,path)&&informationRoles.has(pageRole({path,title:label||readSeo(files[path]).heading}))&&[...menus].every(([p,entry])=>topRoutes(entry,p).filter(x=>x===path).length===1)).slice(0,8);
 const label=(autoLabels[language]??autoLabels.en).find(v=>[...menus.values()].every(entry=>!entry.tokens.some(t=>tokenName(t)===menuFold(v))));
 return chosen.length>=2&&label&&home.tokens.length>=4?{label,selected:chosen.map(x=>x.path)}:null;
}
function groupMembers(tokens,path,selected,label,fail){
 const chosen=tokens.filter(t=>t.kind==='link'&&selected.includes(route(path,t.links[0])));
 if(chosen.length!==selected.length||selected.some(p=>chosen.filter(t=>route(path,t.links[0])===p).length!==1))fail();
 const insertion=tokens.indexOf(chosen[0]),members=selected.map(p=>chosen.find(t=>route(path,t.links[0])===p).links[0]);
 tokens.splice(insertion,0,{kind:'group',label,links:members});for(const t of chosen)tokens.splice(tokens.indexOf(t),1);
}
export function prepareProfessionalMenuEdit(original,prompt,language='en'){
 const op=parseProfessionalMenuEdit(prompt);if(!op)return null;
 const words=reasonCopy[language]??reasonCopy.en;
 const fail=reason=>{throw clarificationError([reason??questions[language]??questions.en])};
 if(!validateProject(original).valid||typeof original['design.css']!=='string')fail(words.source);
 const paths=Object.keys(original).filter(p=>p.endsWith('.html'));if(paths.length>100)fail(words.source);
 const files={...original},menus=new Map();
 for(const path of paths){const html=files[path];
  // Pages deliberately not linked in the site's header may contain a simple
  // content-only layout. Leave such files untouched rather than invent a menu.
  const head=/<header\b[^>]*>[\s\S]*?<\/header>/i.exec(html);
  if(path!=='index.html'&&!/<nav\b/i.test(head?.[0]??''))continue;
  menus.set(path,headerMenu(html,()=>fail(words.header(path))));
 }
 const home=menus.get('index.html');if(!home)fail(words.header('index.html'));
 const base=topRoutes(home,'index.html'),label=menuFold(op.label),newLabel=menuFold(op.newLabel);const oldGroup=home.tokens.find(t=>t.kind==='group'&&menuFold(t.label)===label);const oldMembers=oldGroup?.links.map(a=>route('index.html',a));let selected,groupLabel=op.label,kind=op.kind,compact=op.kind==='menu-compact'?op.compact:undefined;
 if(op.kind==='menu-auto'){
  const planned=automaticGroup(files,menus,/<html\b[^>]*\blang="(en|sq|fr)"/i.exec(files['index.html'])?.[1]??language);
  if(planned){kind='menu-group';selected=planned.selected;groupLabel=planned.label}else kind='menu-compact';
  compact=true;
 }else if(op.kind==='menu-group'){
  try{selected=op.pages.map(p=>{
   // Exact visible header label is authoritative even when a page's file/title differs.
   const matches=home.tokens.filter(t=>t.kind==='link'&&menuFold(linkLabel(t.links[0]))===menuFold(p)).map(t=>route('index.html',t.links[0]));
   if(matches.length===1&&matches[0]&&Object.hasOwn(files,matches[0]))return matches[0];
   if(matches.length>1)throw Error('Ambiguous');return resolveAssistantPage(files,p);
  })}catch{fail(words.page)};
  if(!label||selected.includes('index.html')||new Set(selected).size!==selected.length||selected.some(p=>!base.includes(p)))fail(words.page);
 }
 for(const [path,{header,nav,tokens}] of menus){
  const html=files[path],names=tokens.map(tokenName);
  if(kind==='menu-group'){
   if(names.includes(menuFold(groupLabel)))fail(words.name(path));
   groupMembers(tokens,path,selected,groupLabel,()=>fail(words.links(path)));
  }else if(kind==='menu-rename'||kind==='menu-ungroup'){
   const groups=tokens.filter(t=>t.kind==='group'&&menuFold(t.label)===label);if(groups.length!==1)fail(words.links(path));const group=groups[0];
   // Do not rename or remove a different group that merely shares its label.
   if(path!=='index.html'&&oldMembers&&JSON.stringify(group.links.map(a=>route(path,a)))!==JSON.stringify(oldMembers))fail(words.links(path));
   if(kind==='menu-rename'){if(!newLabel||names.includes(newLabel)&&label!==newLabel)fail(words.name(path));group.label=op.newLabel}
   else tokens.splice(tokens.indexOf(group),1,...group.links.map(a=>({kind:'link',links:[a]})));
  }
  files[path]=renderHeader(html,header,nav,tokens,/<html\b[^>]*\blang="(en|sq|fr)"/i.exec(html)?.[1]??language,compact,()=>fail(words.header(path)));
  const after=headerMenu(files[path],()=>fail(words.header(path)));if(JSON.stringify(menuLinks(nav[2]).sort())!==JSON.stringify(menuLinks(after.nav[2]).sort()))fail(words.links(path));
 }
 if(!files['design.css'].includes(cssMarker))files['design.css']+=css;
 if(Object.keys(files).every(p=>files[p]===original[p]))throw TypeError('No changes');
 if(!validateProject(files).valid||!auditGeneratedWebsite(files).valid)fail(words.source);
 for(const path of paths){const check=inspectPublicationSource(files,path);if(!check.ok)fail(words.publish(path,check.reason??'unsupported_source'))}
 return {files,operations:[{kind}]};
}
