import {inkModes,labelContrast,prepareInks} from './brand-inks.mjs';
import {Resvg} from '@resvg/resvg-js';
import {renderGraphic} from './scene.mjs';
import {pixelQuality} from './pixel-quality.mjs';
import {contrast} from '../design.mjs';

// Measure the visible artwork, including outlines, transforms and metallic gradients.
function measure(svg,d,fixed){
 const image=new Resvg(svg,{fitTo:{mode:'width',value:Math.max(1,Math.round(256*d.width/Math.max(d.width,d.height)))}}).render();
 const {pixels,width:w,height:h}=image;
 const backgrounds=fixed?[fixed]:['#ffffff','#101522','#787878'];
 const visible=backgrounds.map(()=>0);
 let left=w,right=0,top=h,bottom=0,mass=0;
 const cache=new Map();
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const i=4*(y*w+x),a=pixels[i+3]/255;
  if(!a)continue;
  left=Math.min(left,x);right=Math.max(right,x+1);
  top=Math.min(top,y);bottom=Math.max(bottom,y+1);
  // resvg exposes premultiplied RGBA. Count opaque interiors for contrast.
  if(a<.9)continue;
  const color='#'+[0,1,2].map(j=>Math.min(255,Math.round(pixels[i+j]/a)).toString(16).padStart(2,'0')).join('');
  if(!cache.has(color))cache.set(color,backgrounds.map(bg=>contrast(color,bg)>=3));
  cache.get(color).forEach((ok,j)=>{if(ok)visible[j]++});
  mass++;
 }
 if(right<=left||bottom<=top)throw RangeError('empty_artwork');
 const best=visible.indexOf(Math.max(...visible));
 const fraction=mass?visible[best]/mass:0;
 return {background:backgrounds[best],contrastCoverage:fraction,reviewContrast:fraction<.95,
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
function compactArtwork(d,surface){
 if(d.graphic.layout==='text'||d.layers.some(l=>l.group==='material-wordmark'))return null;
 const split=d.layers.findIndex(l=>l.type==='text');
 const mark=split<0?d.layers:d.layers.slice(0,split);
 const labels=d.layers.slice(mark.length);
 const name=labels.find(l=>l.id==='brand-name');
 if(!mark.length||!mark.every(l=>l.type==='path')||
    labels.some(l=>l.type!=='text'||!['brand-name','brand-slogan'].includes(l.id))||
    (labels.length&&(!name?.outline||name.curve||name.along)))return null;
 const symbol=renderGraphic({...d,layers:mark},'symbol');
 const evidence=measure(symbol,d);
 const iconTransform=fit(evidence.bounds,256,256,400,400);
 const icon=`<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512"><g transform="${iconTransform}">${inner(symbol)}</g></svg>`;
 const checks=[32,64,128].map(size=>{
  const {coverage,edgeInk,acceptable}=pixelQuality(icon,{size});
  return {size,coverage,edgeInk,pass:acceptable&&coverage>=.025&&edgeInk===0};
 });
 if(!checks.every(c=>c.pass))return null;
 if(surface==='icon')return {icon,checks};
 const title=name?renderGraphic({...d,layers:[name]},'title'):null;
 const titleBounds=title?measure(title,d).bounds:null;
 // Do not substitute tiny lettering for the original composition.
 if(titleBounds&&titleBounds[3]*164/titleBounds[2]<9)return null;
 const text=title?`<g transform="${fit(titleBounds,360,315,164,34)}">${inner(title)}</g>`:'';
 const mobile=`<use xlink:href="#symbol" transform="${fit(evidence.bounds,360,title?212:238,136,136)}"/>`+text;
 const full=`<g id="symbol">${inner(symbol)}</g>`+(surface==='board'&&labels.length?inner(renderGraphic({...d,layers:labels},'labels')):'');
 return {full,mobile,checks,mode:title?'symbol-name':'symbol'};
}

export function brandPresentation(kit,index=kit.creativeRanking?.recommendedIndex,surface='board'){
 if(!Number.isInteger(index)||index<0||!kit.variants?.[index]||
    !kit.automaticQuality?.acceptable||!kit.creativeRanking.ranking.some(r=>r.index===index&&r.eligible))
  throw RangeError('unapproved_variant');
 if(!inkModes.includes(surface)&&surface!=='icon'&&surface!=='board'&&!surfaces.includes(surface))throw TypeError('unsupported_surface');
 const d=kit.variants[index].document;
 // Never interpolate supplied SVG or prompt text into the presentation.
 const svg=renderGraphic(d,'identity');
 if(Buffer.byteLength(svg)>260000)throw RangeError('graphic_budget');
 if(inkModes.includes(surface)){
  const {document,background,changed}=prepareInks(d,surface);
  const output=renderGraphic(document,'identity');
  if(Buffer.byteLength(output)>260000)throw RangeError('graphic_budget');
  const evidence=measure(output,document,background);
  const labels=labelContrast(document,background);
  return {version:'11.9.0',variantIndex:index,slot:d.creative?.slot,name:kit.name,surface,
   width:d.width,height:d.height,...evidence,labels,changed,
   reviewContrast:evidence.reviewContrast||labels.some(l=>!l.pass),svg:output};
 }
 const evidence=measure(svg,d),bg=evidence.background;
 const labels=labelContrast(d,bg);
 const palette=[...new Set(d.layers.flatMap(l=>[
  ...(l.hollow?[]:l.gradient?l.gradient.stops.map(s=>s.color):[l.fill]),...(l.stroke?[l.stroke]:[])
 ]))];
 const typography=d.layers.filter(l=>l.type==='text').map(l=>({role:l.id,font:l.fontId??l.fontFamily??null,outlined:!!l.outline,fill:l.fill}));
 const ink=palette[0]??'#222222',accent=palette.at(-1)??ink;
 const logo=(cx,cy,width,height)=>`<use xlink:href="#logo" transform="${fit(evidence.bounds,cx,cy,width,height)}"/>`;
 let compact=null;
 if(['board','mobile','icon'].includes(surface)){
  try{compact=compactArtwork(d,surface)}
  catch(e){if(e.message!=='empty_artwork')throw e}
 }
 if(surface==='icon'){
  if(!compact)throw RangeError('independent_symbol_unavailable');
  return {version:'11.9.0',variantIndex:index,slot:d.creative?.slot,name:kit.name,surface,width:512,height:512,
   ...measure(compact.icon,{width:512,height:512}),mode:'symbol',checks:compact.checks,svg:compact.icon};
 }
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
 const board=surface==='board',width=board?1452:720,height=board?1012:500;
 const body=board?rect(0,0,width,height,'#fafafa')+surfaces.map((s,i)=>
  `<g clip-path="url(#frame)" transform="translate(${i%2*732} ${Math.floor(i/2)*512})">${scenes[s]}</g>`).join(''):scenes[surface];
 return {version:'11.9.0',variantIndex:index,slot:d.creative?.slot,name:kit.name,palette,typography,
  ...evidence,labels,inkModes,reviewContrast:evidence.reviewContrast||labels.some(l=>!l.pass),surface,surfaces,width,height,mode:compact?.mode??'full',checks:compact?.checks??[],
  svg:`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><defs>${defs}</defs>${body}</svg>`};
}
