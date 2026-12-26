import {galleryScript,galleryViewerCss} from './gallery-runtime.mjs?v=38';
import {validCoverImage} from './embedded-image.mjs?v=11';
import {coverSource,removeCover,hasCover} from './visual-identity.mjs?v=102';
export const MEDIA_MAX_ITEMS=12,MEDIA_MAX_DATA=65000;
const idOk=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(v);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const decode=s=>String(s).replace(/&(?:amp|lt|gt|quot|#39);/g,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[m]));
const localized={en:'Photo gallery',sq:'Galeria e fotove',fr:'Galerie de photos'};
const bad=()=>{throw TypeError('Invalid photo placement')};
export function checkMediaResponse(result,id){
 if(!result||result.projectId!==id||result.publicAccess!==false||!Number.isSafeInteger(result.revision)||result.revision<0||!Array.isArray(result.items)||result.items.length>MEDIA_MAX_ITEMS)throw Error('Invalid media response');
 const ids=new Set();
 const items=result.items.map(item=>{
  if(!item||!idOk(item.id)||ids.has(item.id)||typeof item.alt!=='string'||!item.alt.trim()||item.alt.length>150||/[\u0000-\u001f]/u.test(item.alt)||typeof item.data!=='string'||item.data.length>MEDIA_MAX_DATA||!validCoverImage(item.data)||!Number.isInteger(item.width)||item.width<1||item.width>1280||!Number.isInteger(item.height)||item.height<1||item.height>1280||!Number.isSafeInteger(item.createdAt)||!/^[a-f0-9]{64}$/.test(item.sha256))throw Error('Invalid media response');
  ids.add(item.id);return {id:item.id,alt:item.alt,data:item.data,width:item.width,height:item.height,sha256:item.sha256,createdAt:item.createdAt};
 });
 return {projectId:id,revision:result.revision,items,publicAccess:false};
}
function itemOk(item){if(!item||!idOk(item.id)||typeof item.alt!=='string'||!item.alt.trim()||item.alt.length>150||/[\u0000-\u001f]/u.test(item.alt)||typeof item.data!=='string'||item.data.length>MEDIA_MAX_DATA||!validCoverImage(item.data))bad()}
const galleryPattern=()=>/<section\b[^>]*class="(?:xs-library-gallery|xs-brief-section xs-brief-gallery)(?: xs-ve-[a-z0-9-]+)*"[^>]*>[\s\S]*?<\/section>/gi;
const figurePattern=()=>/<figure class="xs-library-photo(?: xs-ve-[a-z0-9-]+)*" id="xs-media-([a-f0-9-]{36})"><img\b[^<>]*><figcaption>([^<>]*)<\/figcaption><\/figure>/gi;
const logoPattern=()=>/<img class="xs-site-logo(?: xs-ve-[a-z0-9-]+)*"(?=\s|>)[^<>]*>/gi;
const galleryCSS='\n/* XSUS photo library */\n.xs-library-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,14rem),1fr));gap:1rem}.xs-library-photo{margin:0;min-width:0;background:var(--surface);border:1px solid color-mix(in srgb,var(--accent) 25%,var(--surface));border-radius:.7rem;overflow:hidden}.xs-library-photo img{width:100%;height:auto;max-height:420px;object-fit:contain;display:block}.xs-library-photo figcaption{padding:.75rem;overflow-wrap:anywhere;font-size:.95rem}.xs-site-logo{width:3.75rem;height:3.75rem;max-width:100%;object-fit:contain;order:-1;flex:none;border-radius:.35rem}body>header:has(.xs-site-logo){gap:.75rem;justify-content:flex-start}body>header:has(.xs-site-logo) nav,body>header:has(.xs-site-logo) details{margin-inline-start:auto}@media(max-width:640px){.xs-site-logo{width:2.8rem;height:2.8rem}body>header:has(.xs-site-logo) details{margin-inline-start:0}}';
function checked(files,next){
 if(Object.keys(next).every(k=>next[k]===files[k]))throw Error('No changes');
 if(Object.values(next).some(v=>typeof v!=='string'||v.length>250000)||new TextEncoder().encode(JSON.stringify({files:next,expectedRevision:0})).length>1000000)throw Error('Media page size exceeded');
 return next;
}
function withCss(next){if(!Object.hasOwn(next,'design.css'))bad();if(!next['design.css'].includes('/* XSUS photo library */'))next['design.css']+=galleryCSS;return next}
function pageSource(files,path){if(typeof path!=='string'||!path.endsWith('.html')||typeof files[path]!=='string'||!Object.hasOwn(files,path))bad();return files[path]}
function galleryLanguage(html){return /<html\b[^>]*\blang="(en|sq|fr)"/i.exec(html)?.[1]?.toLowerCase()??'en'}
export function placedGalleryPhotos(files,path){
 const html=files?.[path];if(typeof html!=='string')return [];
 const g=[...html.matchAll(galleryPattern())];if(g.length!==1)return [];
 return [...g[0][0].matchAll(figurePattern())].filter(m=>idOk(m[1])).map(m=>({id:m[1],alt:decode(m[2])}));
}
export const hasLogo=files=>typeof files?.['index.html']==='string'&&[...files['index.html'].matchAll(logoPattern())].length===1;
function appendGallery(files,path,item){
 const html=pageSource(files,path),groups=[...html.matchAll(galleryPattern())],imageId='xs-media-'+item.id;
 if(groups.length>1||html.includes('id="'+imageId+'"'))throw Error('Media image already placed');
 if(groups.length===1&&placedGalleryPhotos(files,path).length>=8)throw Error('Media page size exceeded');
 const figure='<figure class="xs-library-photo" id="'+imageId+'"><img src="'+item.data+'" alt="'+esc(item.alt)+'" loading="lazy"><figcaption>'+esc(item.alt)+'</figcaption></figure>';
 let changed;
 if(groups.length===1){
  const g=groups[0][0];if(!/<div class="xs-library-grid">[\s\S]*<\/div><\/section>$/i.test(g))bad();
  changed=html.replace(g,()=>g.replace(/<\/div><\/section>$/i,()=>figure+'</div></section>'));
 }else{
  if(html.includes('id="xs-library-gallery-title"')||[...html.matchAll(/<\/main>/gi)].length!==1)bad();
  const section='<section class="xs-library-gallery" aria-labelledby="xs-library-gallery-title" data-section-kind="features"><h2 id="xs-library-gallery-title">'+localized[galleryLanguage(html)]+'</h2><div class="xs-library-grid">'+figure+'</div></section>';
  changed=html.replace(/<\/main>/i,()=>section+'</main>');
 }
 const next=withCss({...files,[path]:changed});
 // A generic photo gallery also works in the downloaded static website.
 // Structured brief galleries already have their own trusted viewer.
 if(/<section\b[^>]*class="xs-library-gallery(?: |")/.test(changed)){
  const relative='../'.repeat(path.split('/').length-1)+'xs-gallery.js',tag='<script src="'+relative+'" defer></script>';
  if(Object.hasOwn(next,'xs-gallery.js')&&next['xs-gallery.js']!==galleryScript)bad();
  if(!changed.includes(tag)){if([...changed.matchAll(/<\/body>/gi)].length!==1)bad();next[path]=changed.replace(/<\/body>/i,()=>tag+'</body>')}
  next['xs-gallery.js']=galleryScript;if(!next['design.css'].includes('/* XSUS full image viewer */'))next['design.css']+=galleryViewerCss;
 }
 return checked(files,next);
}
function logoSource(files,item){
 const next={...files},img='<img class="xs-site-logo" src="'+item.data+'" alt="'+esc(item.alt)+'" loading="eager">';
 const pages=Object.keys(files).filter(p=>p.endsWith('.html'));if(!pages.length)bad();
 for(const path of pages){
  const html=files[path],matches=[...html.matchAll(logoPattern())];if(matches.length>1)bad();
  if(matches.length===1){next[path]=html.replace(matches[0][0],()=>img);continue}
  const header=/<header\b[^>]*>\s*<strong>[^<>]+<\/strong>/gi;if([...html.matchAll(header)].length!==1)bad();
  next[path]=html.replace(header,m=>m+img);
 }
 return checked(files,withCss(next));
}
export function placeMedia(files,{placement,path,item}){
 itemOk(item);
 if(placement==='cover')return checked(files,coverSource(files,path,item.data,item.alt));
 if(placement==='gallery')return appendGallery(files,path,item);
 if(placement==='logo')return logoSource(files,item);
 bad();
}
export function removeMediaPlacement(files,{placement,path,id}){
 if(placement==='cover'){if(!hasCover(files,path))bad();return checked(files,removeCover(files,path))}
 if(placement==='logo'){
  const next={...files};for(const p of Object.keys(files).filter(p=>p.endsWith('.html'))){const matches=[...files[p].matchAll(logoPattern())];if(matches.length>1)bad();if(matches.length===1)next[p]=files[p].replace(matches[0][0],'')}
  return checked(files,next);
 }
 if(placement==='gallery'&&idOk(id)){
  const html=pageSource(files,path),groups=[...html.matchAll(galleryPattern())];if(groups.length!==1)bad();
  const g=groups[0][0],figures=[...g.matchAll(figurePattern())].filter(m=>m[1]===id);if(figures.length!==1)bad();
  let changed=g.replace(figures[0][0],'');
  // Delete only the now-empty, recognizable library-generated section, never
  // unrelated content or user-added sections.
  if(/^<section class="xs-library-gallery" aria-labelledby="xs-library-gallery-title" data-section-kind="features"><h2 id="xs-library-gallery-title">[^<>]+<\/h2><div class="xs-library-grid"><\/div><\/section>$/.test(changed))changed='';
  const next={...files,[path]:html.replace(g,()=>changed)};
  if(!changed&&next['xs-gallery.js']===galleryScript){
   const relative='../'.repeat(path.split('/').length-1)+'xs-gallery.js';next[path]=next[path].replace('<script src="'+relative+'" defer></script>','');
   if(!Object.entries(next).some(([p,v])=>p.endsWith('.html')&&v.includes('xs-gallery.js"'))){delete next['xs-gallery.js'];next['design.css']=next['design.css'].replace(galleryViewerCss,'')}
  }
  return checked(files,next);
 }
 bad();
}
