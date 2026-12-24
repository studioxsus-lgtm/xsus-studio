// Portable metadata generation, technical audit and responsive defaults.
// Never fabricates business facts or guarantees search rankings.
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const decode=s=>String(s??'').replace(/&(?:amp|lt|gt|quot|#39);/g,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[m]));
const plain=s=>String(s??'').replace(/\s+/gu,' ').trim();
const strip=s=>plain(decode(String(s??'').replace(/<[^>]*>/g,' ')));
const bounded=(s,n)=>{const a=Array.from(plain(s));if(a.length<=n)return a.join('');const cut=a.slice(0,n).join(''),i=cut.lastIndexOf(' ');return (i>n*.65?cut.slice(0,i):cut).trim()};
const metaTags=head=>[...head.matchAll(/<meta\b[^<>]*>/gi)].map(m=>m[0]);
function attr(tag,name){const m=new RegExp('(?:^|\\s)'+name+'\\s*=\\s*(?:"([^"]*)"|\'([^\']*)\')','i').exec(tag);return m?decode(m[1]??m[2]):null}
const named=(head,name)=>metaTags(head).filter(t=>attr(t,'name')?.toLowerCase()===name);
const headOf=html=>/<head\b[^>]*>([\s\S]*?)<\/head>/i.exec(html)?.[1]??'';
const brandOf=html=>strip(/<header\b[^>]*>\s*<strong>([\s\S]*?)<\/strong>/i.exec(html)?.[1]);
const headingOf=html=>strip(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i.exec(html)?.[1]);
export function readSeo(html){
 const head=headOf(html);
 const title=strip(/<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(head)?.[1]);
 const descriptions=named(head,'description');
 const description=plain(descriptions.length?attr(descriptions[0],'content'):'');
 const viewport=named(head,'viewport');
 const main=/<main\b[^>]*>([\s\S]*?)<\/main>/i.exec(html)?.[1]??'';
 return {title,description,descriptionCount:descriptions.length,viewport:viewport.length===1&&/width\s*=\s*device-width/i.test(attr(viewport[0],'content')??'')&&/initial-scale\s*=\s*1(?:[.0]*)(?:\s*[,;]|\s*$)/i.test(attr(viewport[0],'content')??''),h1Count:[...html.matchAll(/<h1(?:\s|>)/gi)].length,brand:brandOf(html),heading:headingOf(html),body:strip(/<p\b[^>]*>([\s\S]*?)<\/p>/i.exec(main)?.[1]),language:/<html\s[^>]*lang="(en|sq|fr)"/i.exec(html)?.[1]??null}
}
export function suggestSeo(html,{name}={}){
 const current=readSeo(html),brand=strip(name??current.brand);const heading=current.heading||current.title;
 const original=current.title, generic=!original||original===heading||original===brand;
 const title=generic?bounded(heading&&brand&&heading!==brand?heading+' | '+brand:heading||brand,68):bounded(original,120);
 const description=current.description?bounded(current.description,250):bounded(current.body||[heading,brand].filter(Boolean).join(' · '),155);
 return {title,description}
}
export function writeSeo(html,{title,description}){
 if(typeof html!=='string'||html.length>250000||typeof title!=='string'||!title.trim()||title.trim().length>120||typeof description!=='string'||!description.trim()||description.trim().length>250||/[\u0000-\u001f]/u.test(title+description))throw TypeError('Invalid SEO metadata');
 if(!/<head\b[^>]*>[\s\S]*?<\/head>/i.test(html))throw TypeError('Unsupported SEO source');
 return html.replace(/(<head\b[^>]*>)([\s\S]*?)(<\/head>)/i,(_,open,head,end)=>{
  head=head.replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi,'');
  for(const tag of [...named(head,'description'),...named(head,'viewport')])head=head.replace(tag,'');
  return open+head+'<title>'+escape(title.trim())+'</title><meta name="description" content="'+escape(description.trim())+'"><meta name="viewport" content="width=device-width, initial-scale=1">'+end
 });
}
export const mobileCss=String.raw`
/* XSUS V3 mobile and performance */
html{-webkit-text-size-adjust:100%;text-size-adjust:100%}body{min-width:0}img{max-width:100%;height:auto}input,select,textarea,button{box-sizing:border-box;max-width:100%;min-width:0}main,section,article,.item,.xs-grid>*,.items>*{min-width:0;overflow-wrap:anywhere}body>header nav a{max-width:100%;overflow-wrap:anywhere}.xs-hero-actions a{min-width:0;overflow-wrap:anywhere}
@media(max-width:640px){body>header,main,body>footer{max-width:100%;box-sizing:border-box}main input,main textarea,main select{font-size:16px;max-width:100%}.xs-grid,.items{grid-template-columns:minmax(0,1fr)}.xsus-public-form{padding:1rem}.xsus-public-form input,.xsus-public-form textarea{width:100%;max-width:100%}.xsus-public-form button{min-height:44px;width:100%}body>header nav a{min-height:44px;display:flex;align-items:center}}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{scroll-behavior:auto!important;animation-duration:.01ms!important;transition-duration:.01ms!important}}
`;
export function optimizeWebsiteSeo(files,{name}={}){
 let next={...files};for(const path of Object.keys(files))if(path.endsWith('.html')){const meta=suggestSeo(files[path],{name});if(meta.title&&meta.description)next[path]=writeSeo(files[path],meta)}
 if(typeof next['design.css']==='string'&&!next['design.css'].includes('/* XSUS V3 mobile and performance */'))next['design.css']+=mobileCss;
 return next
}
const route=(path,href)=>{const parts=path.split('/').slice(0,-1);for(const seg of href.split('/')){if(seg==='..'){if(!parts.length)return null;parts.pop()}else if(seg!=='.')parts.push(seg)}return parts.join('/')};
export function auditWebsiteSeo(files){
 const paths=Object.keys(files).filter(p=>p.endsWith('.html')),metadata=paths.map(path=>({path,...readSeo(files[path])}));
 const titles=new Map(),descriptions=new Map();for(const m of metadata){if(m.title)titles.set(m.title.toLocaleLowerCase(),(titles.get(m.title.toLocaleLowerCase())??0)+1);if(m.description)descriptions.set(m.description.toLocaleLowerCase(),(descriptions.get(m.description.toLocaleLowerCase())??0)+1)}
 return metadata.map(m=>{const html=files[m.path],issues=[];
  if(!m.title)issues.push('missing_title');else if(m.title.length>75)issues.push('long_title');else if(titles.get(m.title.toLocaleLowerCase())>1)issues.push('duplicate_title');
  if(!m.description||m.descriptionCount!==1)issues.push('missing_description');else if(m.description.length>170)issues.push('long_description');else if(descriptions.get(m.description.toLocaleLowerCase())>1)issues.push('duplicate_description');
  if(!m.viewport)issues.push('viewport');if(m.h1Count!==1)issues.push('heading');if(!m.language)issues.push('language');
  for(const image of html.matchAll(/<img\b[^<>]*>/gi))if(!attr(image[0],'alt')?.trim()){issues.push('image_alt');break}
  for(const match of html.matchAll(/<a\b[^<>]*>/gi)){
   const href=attr(match[0],'href');if(!href)continue;
   const local=/^((?:\.\.\/)*(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_-]+\.html)?(?:#([a-zA-Z0-9_-]+))?$/.exec(href);
   const target=local?.[1]?route(m.path,local[1]):m.path;
   if(!local||!Object.hasOwn(files,target)||local[2]&&!new RegExp('(?:^|\\s)id="'+local[2]+'"').test(files[target])){issues.push('link');break}
  }
  const bytes=new TextEncoder().encode(html).length;if(bytes>200000)issues.push('large_page');
  return {path:m.path,title:m.title,description:m.description,bytes,issues}
 })
}
