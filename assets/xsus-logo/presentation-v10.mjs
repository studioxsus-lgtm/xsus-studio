import {renderGraphic} from './graphic-v3/scene.mjs';

// Rebuild from the current validated editor document, including edits and restored projects.
// Keep the four surface layouts aligned with graphic-v3/brand-presentation in the engine.
import {inkModes,labelContrast,prepareInks,contrast} from './brand-inks-v11.mjs';
async function measure(svg,d,dom,fixed,size=256){
 const w=Math.max(1,Math.round(size*d.width/Math.max(d.width,d.height)));
 const h=Math.max(1,Math.round(size*d.height/Math.max(d.width,d.height)));
 const canvas=dom.createElement('canvas'),image=dom.createElement('img');
 canvas.width=w;canvas.height=h;
 image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
 await image.decode();
 const ctx=canvas.getContext('2d');
 ctx.drawImage(image,0,0,w,h);
 const pixels=ctx.getImageData(0,0,w,h).data;
 const backgrounds=fixed?[fixed]:['#ffffff','#101522','#787878'];
 const visible=backgrounds.map(()=>0);
 let left=w,right=0,top=h,bottom=0,mass=0,inkArea=0,edge=false;
 const cache=new Map();
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=4*(y*w+x),a=pixels[i+3]/255;
  if(!a)continue;
  inkArea+=a;
  if(!x||!y||x===w-1||y===h-1)edge=true;
  left=Math.min(left,x);right=Math.max(right,x+1);
  top=Math.min(top,y);bottom=Math.max(bottom,y+1);
  // Count opaque interiors for contrast.
  if(a<.9)continue;
  const color='#'+[0,1,2].map(j=>Math.min(255,Math.round(pixels[i+j])).toString(16).padStart(2,'0')).join('');
  if(!cache.has(color))cache.set(color,backgrounds.map(bg=>contrast(color,bg)>=3));
  cache.get(color).forEach((ok,j)=>{if(ok)visible[j]++});
  mass++;
 }
 if(right<=left||bottom<=top)throw RangeError('empty_artwork');
 const best=visible.indexOf(Math.max(...visible));
 const fraction=mass?visible[best]/mass:0;
 return {edge,coverage:inkArea/(w*h),background:backgrounds[best],contrastCoverage:fraction,reviewContrast:fraction<.95,
  bounds:[left*d.width/w,top*d.height/h,(right-left)*d.width/w,(bottom-top)*d.height/h]};
}

const rect=(x,y,w,h,fill,r=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const gradient=(id,a,b)=>`<linearGradient id="${id}" x2="1" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
export const surfaces=Object.freeze(['card','bag','sign','mobile']);

const inner=svg=>svg.replace(/^<svg[^>]*>/,'').replace(/<\/svg>$/,'');
function fit([x,y,w,h],cx,cy,width,height){
 const scale=Math.min(width/w,height/h);
 return `translate(${cx} ${cy}) scale(${scale}) translate(${-x-w/2} ${-y-h/2})`;
}

// Only separate a contiguous symbol followed by ordinary outlined labels.
// A material wordmark may consist entirely of paths and has no independent icon.
async function compactArtwork(d,dom){
 if(d.graphic.layout==='text'||d.layers.some(l=>l.group==='material-wordmark'))return null;
 const split=d.layers.findIndex(l=>l.type==='text');
 const mark=split<0?d.layers:d.layers.slice(0,split);
 const labels=d.layers.slice(mark.length);
 const name=labels.find(l=>l.id==='brand-name');
 if(!mark.length||!mark.every(l=>l.type==='path')||
    labels.some(l=>l.type!=='text'||!['brand-name','brand-slogan'].includes(l.id))||
    (labels.length&&(!name?.outline||name.curve||name.along)))return null;
 const symbol=renderGraphic({...d,layers:mark},'symbol');
 const evidence=await measure(symbol,d,dom);
 const iconTransform=fit(evidence.bounds,256,256,400,400);
 const icon=`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><g transform="${iconTransform}">${inner(symbol)}</g></svg>`;
 for(const size of [32,64,128]){
  const check=await measure(icon,{width:512,height:512},dom,undefined,size);
  if(check.edge||check.coverage<.025)return null;
 }
 const title=name?renderGraphic({...d,layers:[name]},'title'):null;
 const titleBounds=title?(await measure(title,d,dom)).bounds:null;
 // Do not substitute tiny lettering for the original composition.
 if(titleBounds&&titleBounds[3]*164/titleBounds[2]<9)return {icon,evidence};
 const text=title?`<g transform="${fit(titleBounds,360,315,164,34)}">${inner(title)}</g>`:'';
 const mobile=`<use xlink:href="#symbol" transform="${fit(evidence.bounds,360,title?212:238,136,136)}"/>`+text;
 const full=`<g id="symbol">${inner(symbol)}</g>`+(labels.length?inner(renderGraphic({...d,layers:labels},'labels')):'');
 return {icon,evidence,full,mobile,mode:title?'symbol-name':'symbol'};
}

export async function preparePresentation(d,dom){
 const svg=renderGraphic(d,'identity');
 const evidence=await measure(svg,d,dom),bg=evidence.background;
 let compact;
 try{compact=await compactArtwork(d,dom)}catch{compact=null}
 if(labelContrast(d,bg).some(l=>!l.pass))evidence.reviewContrast=true;
 const palette=[...new Set(d.layers.flatMap(l=>[
  ...(l.hollow?[]:l.gradient?l.gradient.stops.map(s=>s.color):[l.fill]),...(l.stroke?[l.stroke]:[])
 ]))];
 const typography=d.layers.filter(l=>l.type==='text').map(l=>({role:l.id,font:l.fontId??l.fontFamily??null,outlined:!!l.outline,fill:l.fill}));
 const ink=palette[0]??'#222222',accent=palette.at(-1)??ink;
 const [x,y,w,h]=evidence.bounds;
 const logo=(cx,cy,width,height)=>{
  const scale=Math.min(width/w,height/h);
  return `<use xlink:href="#logo" transform="translate(${cx} ${cy}) scale(${scale}) translate(${-x-w/2} ${-y-h/2})"/>`;
 };
 const defs='<clipPath id="frame"><rect width="720" height="500"/></clipPath>'+gradient('paper','#edeae4','#b9b3a9')+gradient('stone','#cbc7c0','#f4f2ee')+
  gradient('dusk','#424855','#141922')+gradient('brand',ink,accent)+
  '<g id="logo">'+(compact?.full??inner(svg))+'</g>';
 const shadow=(x,y,w,h,r)=>[18,12,6].map(n=>`<g opacity=".09">${rect(x-n/2,y+n/2,w+n,h+n,'#090d18',r+n/2)}</g>`).join('');
 const scenes={
  card:rect(0,0,720,500,'url(#paper)')+
   '<g transform="rotate(12 340 226)">'+shadow(92,88,398,226,5)+rect(92,88,398,226,'url(#brand)',5)+
   '<circle cx="158" cy="155" r="31" fill="none" stroke="#fff" stroke-width="2" opacity=".65"/></g>'+
   '<g transform="rotate(-10 384 280)">'+shadow(184,158,410,238,5)+rect(184,163,410,238,'#96938e',5)+rect(184,158,410,238,bg,5)+logo(389,277,302,159)+'</g>',
  bag:rect(0,0,720,500,'url(#stone)')+rect(0,400,720,100,'#c7c3bc')+
   '<path d="M183 446L281 483H673L507 446Z" fill="#141820" opacity=".16"/>'+
   '<path d="M183 159L238 131H537L480 159Z" fill="#696968"/><path d="M480 159L537 131V419L480 446Z" fill="url(#brand)"/>'+
   rect(183,159,297,287,bg)+logo(331,310,230,158)+
   '<path d="M262 181V120C262 20 401 20 401 120V181" stroke="#343333" fill="none" stroke-linecap="round" stroke-width="10"/>',
  sign:rect(0,0,720,500,'url(#dusk)')+
   [62,190,318,446].map(i=>rect(0,i,720,3,'#151921')).join('')+
   shadow(81,88,558,324,9)+rect(81,96,558,324,'#11141c',9)+rect(81,88,558,324,bg,9)+logo(360,250,416,224)+
   [102,618].flatMap(a=>[109,391].map(b=>`<circle cx="${a}" cy="${b}" r="5" fill="#a2a3a6"/>`)).join(''),
  mobile:rect(0,0,720,500,'url(#brand)')+
   '<circle cx="115" cy="455" r="264" opacity=".12" fill="#fff"/><circle cx="652" cy="0" r="212" opacity=".12" fill="#fff"/>'+
   shadow(245,25,230,450,38)+rect(245,25,230,450,'#090b0f',38)+rect(253,33,214,434,bg,32)+
   rect(321,44,78,18,'#060608',9)+(compact?.mobile??logo(360,238,166,185))+rect(311,448,98,4,ink,2)
 };
 const render=surface=>{
 if(surface==='icon'&&compact)return {...compact.evidence,svg:compact.icon,palette,typography:[],surface,width:512,height:512};
 if(inkModes.includes(surface)){
  const {document,background}=prepareInks(d,surface);
  const output=renderGraphic(document,'identity');
  return {svg:output,surface,width:d.width,height:d.height,background,typography,
   palette:[...new Set(document.layers.flatMap(l=>l.gradient?l.gradient.stops.map(s=>s.color):[l.fill]))],
   reviewContrast:labelContrast(document,background).some(l=>!l.pass)};
 }
 if(surface!=='board'&&!surfaces.includes(surface))throw TypeError('unsupported_surface');
 const board=surface==='board',width=board?1452:720,height=board?1012:500;
 const body=board?rect(0,0,width,height,'#fafafa')+surfaces.map((s,i)=>
  `<g clip-path="url(#frame)" transform="translate(${i%2*732} ${Math.floor(i/2)*512})">${scenes[s]}</g>`).join(''):scenes[surface];
 return {palette,typography,
  ...evidence,surface,surfaces,width,height,
  svg:`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs>${defs}</defs>${body}</svg>`};
};
 render.hasIcon=!!compact;
 return render;
}
const extras={
 en:['App icon','Light background','Dark background','Black ink','White ink'],
 fr:['Icône','Fond clair','Fond sombre','Noir','Blanc'],
 sq:['Ikonë','Sfond i çelët','Sfond i errët','E zezë','E bardhë']
};
const labels={
 en:['Brand presentation','Overview','Business card','Bag','Sign','Phone','Download SVG','Check contrast before printing.','Preview unavailable'],
 fr:['Présentation de marque','Ensemble','Carte de visite','Sac','Enseigne','Téléphone','Télécharger le SVG','Vérifiez le contraste avant impression.','Aperçu indisponible'],
 sq:['Prezantimi i markës','Të gjitha','Kartëvizitë','Çantë','Tabelë','Telefon','Shkarko SVG','Kontrollo kontrastin para printimit.','Pamja nuk është e disponueshme']
};
export function mountPresentation(anchor){
 const dom=anchor.ownerDocument,make=tag=>dom.createElement(tag);
 const box=make('details'),title=make('summary'),pick=make('select'),img=make('img'),info=make('p'),save=make('button');
 box.id='logo-presentation';box.hidden=true;
 box.style.cssText='min-width:0;margin:12px 0';
 title.style.cssText='cursor:pointer;font-weight:600;padding:10px 0';
 img.style.cssText='width:100%;height:auto;border-radius:10px;margin-top:10px';
 info.style.cssText='overflow-wrap:anywhere;font-size:13px';
 save.type='button';
 for(const key of ['board',...surfaces,'icon',...inkModes]){
  const option=make('option');option.value=key;pick.append(option);
 }
 box.append(title,pick,img,info,save);anchor.after(box);
 let key,revision=0,prepare,source,words,busy;
 let selection=0;
 async function show(){
  if(!prepare)return;
  const ticket=++selection;
  const icon=pick.options[5];
  icon.hidden=icon.disabled=!prepare.hasIcon;
  if(icon.disabled&&pick.value==='icon')pick.value='board';
  source=null;save.disabled=true;img.hidden=true;
  try{
  const result=prepare(pick.value);
  if(inkModes.includes(pick.value)){
   const check=await measure(result.svg,result,dom,result.background);
   if(ticket!==selection)return;
   result.reviewContrast||=check.reviewContrast;
  }
  img.style.backgroundColor=result.background;
  source=result.svg;
  img.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(source);
  img.alt=words[0]+' · '+pick.selectedOptions[0].textContent;
  img.hidden=false;save.disabled=busy;
  info.textContent=[...result.palette.slice(0,8),...new Set(result.typography.map(t=>t.font).filter(Boolean)),result.reviewContrast?words[7]:''].filter(Boolean).join(' · ');
  }catch{if(ticket===selection){source=null;save.disabled=true;img.hidden=true;info.textContent=words[8]}}
 }
 pick.onchange=show;
 save.onclick=()=>{
  if(!source||busy)return;
  const link=make('a');
  link.href=URL.createObjectURL(new Blob([source],{type:'image/svg+xml'}));
  link.download='XSUS-Logo-'+pick.value+'.svg';link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),30000);
 };
 let current;
 async function refresh(){
  if(!box.open||box.hidden||!current)return;
  const id=++revision;
  try{
   const next=await preparePresentation(current,dom);
   if(id!==revision)return;
   prepare=next;show();
  }catch{if(id===revision)info.textContent=words[8]}
 }
 box.ontoggle=()=>{if(!prepare)refresh()};
 return (doc,lang,locked)=>{
  words=labels[lang]??labels.en;busy=locked;
  title.textContent=words[0];save.textContent=words[6];
  pick.setAttribute('aria-label',words[0]);
  Array.from(pick.options).forEach((o,i)=>o.textContent=i<5?words[i+1]:(extras[lang]??extras.en)[i-5]);
  current=doc?.graphic&&doc.layers.length?doc:null;
  box.hidden=!current;
  const signature=JSON.stringify(current);
  if(signature===key){save.disabled=busy||!source;if(prepare)show();return}
  key=signature;revision++;selection++;prepare=null;source=null;
  save.disabled=true;img.hidden=true;img.removeAttribute('src');info.textContent='';
  refresh();
 };
}
