import {refineComposition} from './refinement.mjs';

// Fit all text and material layers together, preserving their common baseline
// relationships and the original artboard. Re-measure instead of assuming success.
export function repairWordmark(view){
 const {document:d,geometry:g,pixel:p}=view;
 if(d.graphic.layout!=='text'||p.coverage>=.025||!g.bounds.length||
    d.layers.some(l=>l.matrix||l.transform||l.along||!(l.commands??l.outline)?.length))return view;
 const pad=Math.max(...d.layers.map(l=>(l.strokeWidth??0)/2));
 const left=Math.min(...g.bounds.map(b=>b.xmin))-pad,right=Math.max(...g.bounds.map(b=>b.xmax))+pad;
 const top=Math.min(...g.bounds.map(b=>b.ymin))-pad,bottom=Math.max(...g.bounds.map(b=>b.ymax))+pad;
 const scale=Math.min(d.width*.88/(right-left),d.height*.76/(bottom-top),4);
 if(!Number.isFinite(scale)||scale<1.04)return view;
 const x=v=>Math.round((d.width/2+(v-(left+right)/2)*scale)*100)/100;
 const y=v=>Math.round((d.height/2+(v-(top+bottom)/2)*scale)*100)/100;
 const layers=d.layers.map(l=>{
  const key=l.commands?'commands':'outline';
  const next={...l,[key]:l[key].map(([op,...coords])=>[op,...coords.map((v,i)=>i%2?y(v):x(v))])};
  if(l.strokeWidth)next.strokeWidth=l.strokeWidth*scale;
  if(l.type==='text'){
   next.x=x(l.x);next.y=y(l.y);next.fontSize=l.fontSize*scale;
   if(Number.isFinite(l.advance))next.advance=l.advance*scale;
  }
  return next;
 });
 const trial=refineComposition({...d,layers},{locked:true});
 if(trial.pixel.edgeInk||trial.pixel.coverage<=p.coverage||trial.pixel.coverage>.85||
    trial.pixel.centerOffset>.22||trial.geometry.heuristics.review.includes('overlapping_text_bounds'))return view;
 return {...trial,refinement:{...view.refinement,accepted:true,after:trial.pixel.centerOffset,
  edgeAfter:trial.pixel.edgeInk,wordmarkScale:scale,coverageBefore:p.coverage}};
}
