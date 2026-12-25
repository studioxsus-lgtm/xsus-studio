import {posix} from 'node:path';
const fold=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/\s+/gu,' ');
const ordinalGroups=[
 ['first','1st','e pare','se pare','premiere','premier'],
 ['second','2nd','e dyte','se dyte','deuxieme','seconde','second'],
 ['third','3rd','e trete','se trete','troisieme'],
 ['fourth','4th','e katert','se katert','quatrieme'],
 ['fifth','5th','e peste','se peste','cinquieme'],
 ['sixth','6th','e gjashte','se gjashte','sixieme'],
 ['seventh','7th','e shtate','se shtate','septieme'],
 ['eighth','8th','e tete','se tete','huitieme'],
 ['ninth','9th','e nente','se nente','neuvieme'],
 ['tenth','10th','e dhjete','se dhjete','dixieme']
];
export function navigationOrder(files){
 const pages=Object.keys(files).filter(p=>p.endsWith('.html'));
 const header=[...(files['index.html']??'').matchAll(/<header\b[^>]*>[\s\S]*?<\/header>/gi)];
 if(header.length!==1)return null;
 const nav=[...header[0][0].matchAll(/<nav\b[^>]*>([\s\S]*?)<\/nav>/gi)];
 if(nav.length!==1)return null;
 const paths=[];
 for(const a of nav[0][1].matchAll(/<a\b[^>]*\bhref="([^"]*)"[^>]*>/gi)){
  const href=a[1];
  if(href.startsWith('#'))continue;
  if(!/^(?:\.\/)?(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.html$/u.test(href))return null;
  const path=posix.normalize(href);if(!pages.includes(path)||paths.includes(path))return null;
  paths.push(path);
 }
 return paths.length===pages.length?paths:null;
}
// Never infer ordinal from sorted filenames, storage order or a partial menu.
export function resolveNavigationOrdinal(files,raw){
 const key=fold(raw),number=ordinalGroups.findIndex(g=>g.includes(key));
 const last=['last','e fundit','se fundit','derniere','dernier'].includes(key);
 if(number<0&&!last)return null;
 const order=navigationOrder(files);
 if(!order)return null;
 return last?order.at(-1):order[number]??null;
}
