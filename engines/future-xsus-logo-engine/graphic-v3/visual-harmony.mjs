import {renderGraphic} from './scene.mjs';
import {pixelQuality} from './pixel-quality.mjs';
import {refineComposition} from './refinement.mjs';

const rows=new Set(['horizontal','modular','hierarchy']);
const stacks=new Set(['vertical','central','emblem','typographic','slogan','radial']);
const role=l=>l.type==='path'?'mark':l.id==='brand-name'?'name':'slogan';
const round=n=>Math.round(n*100)/100;
const clamp=n=>Math.max(0,Math.min(1,n));

// The renderer checks control points. Expand those same bounds for the
// stroke as well, including every glow, facet and extrusion of the mark.
function measure({document,geometry}){
 const parts={};
 for(const [i,l] of document.layers.entries()){
  const b=geometry.bounds[i],r=(l.strokeWidth??0)/2;
  const p=parts[role(l)]??={x:Infinity,y:Infinity,right:-Infinity,bottom:-Infinity};
  p.x=Math.min(p.x,b.xmin-r);p.y=Math.min(p.y,b.ymin-r);
  p.right=Math.max(p.right,b.xmax+r);p.bottom=Math.max(p.bottom,b.ymax+r);
 }
 for(const p of Object.values(parts)){
  p.w=p.right-p.x;p.h=p.bottom-p.y;
  p.cx=p.x+p.w/2;p.cy=p.y+p.h/2;
 }
 return parts;
}
function metrics(view,parts,row){
 const {mark:m,name:n,slogan:s}=parts;
 const {width:w,height:h}=view.document,unit=Math.min(w,h);
 const gap=row?n.x-m.right:n.y-m.bottom;
 const labelGap=s?s.y-n.bottom:0;
 const clearance=Math.min(...Object.values(parts).flatMap(p=>[p.x,p.y,w-p.right,h-p.bottom]));
 const alignment=row?Math.abs(m.cy-(n.y+(s??n).bottom)/2):Math.abs(m.cx-n.cx);
 const target=row ? .45*w : .55*w;
 const separation=clamp(1-Math.abs(gap/unit-.06)*6);
 const hierarchy=s?clamp(1-Math.abs(s.h/n.h-.38)*2)*clamp(n.w/s.w):1;
 const occupied=clamp(view.pixel.coverage/.12);
 const score=100*(.27*clamp(n.w/target)+.21*clamp(1-view.pixel.centerOffset*3)+
  .16*separation+.12*hierarchy+.10*clamp(1-alignment/unit*6)+.14*occupied);
 const safe=gap>=unit*.025&&(!s||labelGap>=unit*.012)&&clearance>=unit*.035&&
  view.pixel.acceptable&&view.pixel.edgeInk===0&&!view.geometry.heuristics.review.includes('overlapping_text_bounds');
 return {score:round(score),safe,gap:round(gap),labelGap:s?round(labelGap):null,margin:round(clearance),nameWidth:round(n.w)};
}
// Measure alpha once per group. Overlapping facets and transparent highlights
// contribute their rendered weight rather than the number of paths.
function opticalScale(document,parts,row){
 const ink=mark=>pixelQuality(renderGraphic({...document,layers:document.layers.filter(l=>(role(l)==='mark')===mark)}),{size:128}).coverage;
 const mark=ink(true),type=ink(false);
 if(!mark||!type)return 1;
 const {mark:m,name:n}=parts;
 const target=row?1.15:1.75;
 // Ink area changes quadratically with uniform scale.
 const ratio=Math.sqrt(target*type/mark);
 const reference=row?Math.min(document.height*.68/m.h,document.width*.28/m.w):document.height*.47/m.h;
 const textFit=Math.min(document.width*(row ? .61:.82)/n.w,document.height*(row ? .29:.15)/n.h,4);
 return Math.max(.58,Math.min(1.12,ratio*textFit/reference));
}
function proposal(document,parts,row,mode){
 const {width:w,height:h}=document,u=Math.min(w,h);
 const adaptive=mode==='optical',compact=mode==='compact';
 const optical=adaptive?opticalScale(document,parts,row):1;
 const {mark:m,name:n,slogan:s}=parts;
 const fit=(p,width,height,limit)=>Math.min(width/p.w,height/p.h,limit);
 const mScale=adaptive?fit(m,row?w*.28*optical:w*.74,row?h*.68*optical:h*.47*optical,1.35):
  fit(m,row?w*(compact ? .28 : .34):w*.74,row?h*.71:h*(compact ? .43 : .52),1.3);
 const mw=m.w*mScale,mh=m.h*mScale;
 const gap=adaptive?Math.max(.04*u,Math.min(.065*u,(row?mw:mh)*.16)):u*(compact ? .05 : .075);
 const room=row?w*.88-gap-mw:w*.82;
 const nScale=adaptive?fit(n,room,row?Math.min(h*.34,mh*.68):h*(n.w<2.6*n.h ? .195 : s ? .16 : .185),4.5):
  fit(n,room,row?Math.min(h*.29,mh*.48):h*(s ? .13 : .16),3.6);
 const nw=n.w*nScale,nh=n.h*nScale;
 const sScale=!s?0:adaptive?fit(s,Math.min(room,Math.max(nw,room*.42)),nh*.38,4):fit(s,Math.min(room,Math.max(nw,room*.60)),nh*.41,3);
 const sw=s?s.w*sScale:0,sh=s?s.h*sScale:0;
 const labelGap=s?Math.max(.024*u,nh*(adaptive ? .24:.29)):0;
 const tw=Math.max(nw,sw),th=nh+labelGap+sh;
 const left=(w-mw-gap-tw)/2,top=(h-mh-gap-th)/2;
 const textY=row?(h-th)/2:top+mh+gap;
 const targets={
  mark:[row?left+mw/2:w/2,row?h/2:top+mh/2,mScale],
  name:[row?left+mw+gap+nw/2:w/2,textY+nh/2,nScale],
  slogan:[row?left+mw+gap+sw/2:w/2,textY+nh+labelGap+sh/2,sScale]
 };
 const layers=document.layers.map(l=>{
  const k=role(l),[x,y,scale]=targets[k],p=parts[k];
  const X=v=>round(x+(v-p.cx)*scale),Y=v=>round(y+(v-p.cy)*scale);
  const key=l.type==='path'?'commands':'outline';
  const next={...l,[key]:l[key].map(([op,...coords])=>[op,...coords.map((v,i)=>i%2?Y(v):X(v))])};
  if(l.strokeWidth)next.strokeWidth=l.strokeWidth*scale;
  if(l.type==='text'){
   next.x=X(l.x);next.y=Y(l.y);next.fontSize=l.fontSize*scale;
   if(Number.isFinite(l.advance))next.advance=l.advance*scale;
  }
  return next;
 });
 return {...document,layers};
}

// Translate the entire lockup together. Never use up the clear space
// reserved for outer strokes in order to chase a perfect centroid.
function center(view){
 const {document:d,pixel:p}=view;
 if(!p.centroid||p.centerOffset<.035)return view;
 const boxes=Object.values(measure(view));
 const margin=.045*Math.min(d.width,d.height);
 const delta=(key,end,size,position)=>{
  const inset=Math.max(margin,.06*size);
  const left=Math.min(...boxes.map(b=>b[key]))-inset;
  const right=size-inset-Math.max(...boxes.map(b=>b[end]));
  return Math.max(-Math.max(0,left),Math.min(Math.max(0,right),(.5-position)*size*.75));
 };
 const dx=delta('x','right',d.width,p.centroid.x),dy=delta('y','bottom',d.height,p.centroid.y);
 if(Math.hypot(dx,dy)<1)return view;
 const layers=d.layers.map(l=>{
  const k=l.type==='text'?'outline':'commands';
  const next={...l,[k]:l[k].map(([op,...args])=>[op,...args.map((v,i)=>round(v+(i%2?dy:dx)))])};
  if(l.type==='text'){next.x+=dx;next.y+=dy}
  return next;
 });
 const moved=refineComposition({...d,layers},{locked:true});
 return moved.pixel.centerOffset<p.centerOffset&&moved.pixel.edgeInk===0?moved:view;
}

export function harmonize(view){
 const d=view.document,layout=d.graphic.layout,row=rows.has(layout);
 if((!row&&!stacks.has(layout))||d.layers.some(l=>l.matrix||l.transform||l.along||l.curve||
    !(l.commands??l.outline)?.every(c=>['M','L','Q','C','Z'].includes(c[0]))))return view;
 const parts=measure(view);
 if(!parts.mark||!parts.name||Object.values(parts).some(p=>!(p.w>0&&p.h>0)))return view;
 const initial=metrics(view,parts,row);
 let best=view,result=initial;
 for(const mode of ['standard','compact','optical']){
  const candidate=proposal(d,parts,row,mode);
  let trial;
  try{trial=center(refineComposition(candidate,{locked:true}))}
  catch(e){
   if(['graphic_outside_artboard','quality_budget'].includes(e.message))continue;
   throw e;
  }
  const measured=measure(trial),m=metrics(trial,measured,row);
  if(!m.safe||trial.pixel.centerOffset>view.pixel.centerOffset+.01)continue;
  if(initial.safe&&m.nameWidth<initial.nameWidth*.9)continue;
  if(mode==='optical'&&result.safe){
   const current=measure(best);
   if(m.nameWidth<result.nameWidth*.95||trial.pixel.centerOffset>best.pixel.centerOffset+.015||
      (parts.slogan&&measured.slogan.h<current.slogan.h*.88))continue;
  }
  if(!result.safe||m.score>result.score+(mode==='optical' ? .35:1)){best=trial;result=m}
 }
 const colors=best.geometry.contrast.filter(c=>['brand-name','brand-slogan','creative-mark','creative-accent'].includes(c.id));
 const light=Math.min(...colors.map(c=>c.onWhite)),dark=Math.min(...colors.map(c=>c.onBlack));
 const surface=colors.length?(dark>light?'black':'white'):null;
 return {...best,refinement:{...view.refinement,after:best.pixel.centerOffset,edgeAfter:best.pixel.edgeInk,accepted:best!==view||view.refinement.accepted},composition:{...result,changed:best!==view,before:initial,preferredSurface:surface}};
}
