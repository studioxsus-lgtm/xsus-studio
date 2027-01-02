import {validCoverImage} from './embedded-image.mjs?v=11';
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const decode=s=>s.replace(/&(?:amp|lt|gt|quot|#39);/g,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&#39;':"'"}[m]));
const pagePaths=files=>Object.keys(files).filter(p=>p.endsWith('.html'));
const brandPattern=/<header\b[^>]*>\s*<strong>([^<>]+)<\/strong>/i;
function safeBrand(s){if(typeof s!=='string'||!s.trim()||s.trim().length>80||/[<>\u0000-\u001f]/u.test(s))throw TypeError('Invalid website name');return s.trim()}
export function publicBrand(files){const m=brandPattern.exec(files?.['index.html']??'');return m?decode(m[1]):''}
export function renamePublicBrand(files,value){
 const name=escape(safeBrand(value)),old=brandPattern.exec(files['index.html']??'')?.[1];
 if(!old)throw TypeError('Unsupported website header');
 const next={...files};
 for(const path of pagePaths(files)){
  const current=brandPattern.exec(files[path]);if(current?.[1]!==old)throw TypeError('Inconsistent website name');
  next[path]=files[path].replace(brandPattern,m=>m.replace('<strong>'+old+'</strong>',()=>'<strong>'+name+'</strong>'));
  const footer=/<footer\b[^>]*>\s*<p>([^<>]+)<\/p>\s*<\/footer>/i;
  next[path]=next[path].replace(footer,(m,v)=>v===old?m.replace('<p>'+old+'</p>',()=>'<p>'+name+'</p>'):m);
  next[path]=next[path].replace(/<title>([^<>]+)<\/title>/i,(m,text)=>text===old?'<title>'+name+'</title>':text.endsWith(' | '+old)?'<title>'+text.slice(0,-old.length)+name+'</title>':m);
 }return next
}
const coverRe=/<figure class="xs-owner-cover(?: xs-ve-[a-z0-9-]+)*"><img\b[^<>]*>(?:<figcaption>[^<>]*<\/figcaption>)?<\/figure>|<figure class="xs-owner-cover xs-ai-stock(?: xs-ve-[a-z0-9-]+)*"><img\b[^<>]*><figcaption>[^<>]*<\/figcaption><\/figure>/g;
export function coverSource(files,path,value,alt){
 if(!Object.hasOwn(files,path)||!path.endsWith('.html'))throw TypeError('Invalid photo page');
 if(typeof alt!=='string'||!alt.trim()||alt.trim().length>150||/[\u0000-\u001f]/u.test(alt)||!validCoverImage(value))throw TypeError('Invalid cover photo');
 const graphic=/^(?:Original graphic illustration · not a business photograph|Ilustrim grafik origjinal · jo fotografi e biznesit|Illustration graphique originale · pas une photo de l’établissement)$/.test(alt.trim());
 const caption=graphic?'<figcaption>'+escape(alt.trim())+'</figcaption>':'';
 const previous=files[path].match(coverRe);
 if(previous?.length===1){const next=files[path].replace(coverRe,m=>(m.includes(' xs-ai-stock')?m.replace(' xs-ai-stock','').replace(/\s+(?:width|height|fetchpriority|decoding)="[^"]*"/g,''):m).replace(/<figcaption>[^<>]*<\/figcaption>/,'').replace(/\bsrc="[^"]+"/,()=>'src="'+value+'"').replace(/\balt="[^"]*"/,()=>'alt="'+escape(alt.trim())+'"').replace('</figure>',caption+'</figure>'));if(next.length>250000)throw TypeError('Page is too large');return {...files,[path]:next}}
 const source=files[path].replace(coverRe,'');
 const photo='<figure class="xs-owner-cover"><img src="'+value+'" alt="'+escape(alt.trim())+'" loading="lazy">'+caption+'</figure>';
 const art=/<div class="(?:xs-hero-art xs-art-[a-z]+|xs-brief-art)" aria-hidden="true"><span><\/span><span><\/span><span><\/span><\/div>/;
 // Keep the decorative graphic separate from meaningful photo alt text. The figure
 // replaces only the known art region and restores it on removal.
 let changed=source.replace(art,m=>m.replace(' aria-hidden="true"','').replace('</div>',photo+'</div>'));
 if(changed===source){
  const existing=/<div class="(?:xs-hero-art xs-art-[a-z]+|xs-brief-art)"><span><\/span><span><\/span><span><\/span><\/div>/;
  changed=source.replace(existing,m=>m.replace('</div>',photo+'</div>'));
 }
 if(changed===source){if(!/<\/h1>/i.test(source))throw TypeError('Unsupported photo placement');changed=source.replace(/<\/h1>/i,'</h1>'+photo)}
 if(changed.length>250000)throw TypeError('Page is too large');
 // Existing projects generated before V3 also receive bounded local image styling.
 const next={...files,[path]:changed};const cssKey=Object.keys(files).find(p=>p==='design.css');
 if(!cssKey)throw TypeError('Unsupported website stylesheet');
 if(!next[cssKey].includes('.xs-owner-cover img'))next[cssKey]+='\n.xs-owner-cover{margin:1rem 0;max-width:100%;overflow:hidden;border-radius:.9rem}.xs-owner-cover img{display:block;width:100%;height:auto;max-height:520px;object-fit:cover}';
 return next
}
export function removeCover(files,path){
 if(!Object.hasOwn(files,path)||!path.endsWith('.html'))throw TypeError('Invalid photo page');
 const source=files[path].replace(coverRe,'').replace(/<div class="(xs-hero-art xs-art-[a-z]+|xs-brief-art)"><span><\/span><span><\/span><span><\/span><\/div>/g,'<div class="$1" aria-hidden="true"><span></span><span></span><span></span></div>');
 return {...files,[path]:source}
}
export const hasCover=(files,path)=>typeof files?.[path]==='string'&&/<figure class="xs-owner-cover(?:[ "])/.test(files[path]);
export async function encodeCover(file,document,{maxData=175000}={}){
 if(!Number.isInteger(maxData)||maxData<1000||maxData>175000)throw TypeError('Invalid image limit');
 if(!file||!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size<1||file.size>15000000)throw TypeError('Choose a JPG, PNG or WebP under 15 MB');
 const win=document.defaultView;
 let bitmap;
 try{
  if(typeof win.createImageBitmap==='function')bitmap=await win.createImageBitmap(file);
  else{const url=win.URL.createObjectURL(file);try{const image=new win.Image();image.src=url;await image.decode();bitmap=image}finally{win.URL.revokeObjectURL(url)}}
  const w=bitmap.width,h=bitmap.height;if(!w||!h||w*h>40000000)throw TypeError('Image too large');
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('Image processing unavailable');
  for(const size of (maxData<175000?[1280,1024,800,640,480,320]:[1280,1024,800,640])){
   const factor=Math.min(1,size/Math.max(w,h));canvas.width=Math.max(1,Math.round(w*factor));canvas.height=Math.max(1,Math.round(h*factor));ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
   for(const quality of [.84,.72,.6,.48]){const data=canvas.toDataURL('image/jpeg',quality);if(data.length<=maxData&&validCoverImage(data))return data}
  }throw TypeError('Image cannot be compressed safely')
 }finally{bitmap?.close?.()}
}
