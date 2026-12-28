import {instructions,clauses} from '../creative-v2/brief-language.mjs';

// Angles describe incoming rays in SVG coordinates, not camera movement.
export function studioLight(prompt,name,angle){
 const {wanted}=clauses(name?instructions(prompt,name):prompt);
 const text=wanted.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[-–]/g,' ')
  .replace(/\b(haut|bas) a (gauche|droite)\b/g,'$1 $2')
  .replace(/\b(upper|lower|top|bottom) (?:on the |at the )?(left|right)\b/g,'$1 $2');
 const cue=text.match(/\b(?:light(?:ing)?|drit[ae]|ndricim(?:i)?|lumiere|eclairage)\s+(?:(?:from|the|nga|e|i|a|la|le|du|de|en|sur|cote|venant|soft|hard|forte|douce|bute|ane|ana|on)\s+)*((?:(?:upper|lower|top|bottom|left|right|lart|siper|poshte|majt(?:as|e|a)|djatht(?:as|e|a)|haut|bas|gauche|droite)\b\s*){1,2})/);
 const where=cue?.[1]??'';
 const x=/left|majt|gauche/.test(where)?1:/right|djatht|droite/.test(where)?-1:0;
 const y=/upper|top|lart|siper|haut/.test(where)?1:/lower|bottom|poshte|bas/.test(where)?-1:0;
 const soft=/\b(?:soft light(?:ing)?|subtle reflections?|drite e bute|ndricim i bute|reflektime te lehta|lumiere douce|reflets discrets)\b/.test(text);
 const bright=/\b(?:strong reflections?|hard light|reflektime te forta|drite e forte|reflets intenses|lumiere forte)\b/.test(text);
 const deep=/\b(?:deep (?:extrusion|3d)|thellesi (?:e |te )?madhe|forte profondeur|extrusion profonde)\b/.test(text);
 const low=/\b(?:shallow (?:extrusion|3d)|thellesi (?:e |te )?vogel|faible profondeur)\b/.test(text);
 return {ray:x||y?Math.atan2(y,x)*180/Math.PI:angle??52,power:soft ? .48 : bright ? 1 : .76,depth:low ? .55 : deep ? 1.55 : 1};
}
const clamp=v=>Math.min(1,Math.max(0,v));
const round=v=>Math.round(v*10000)/10000;
const stops=values=>values.map(([at,color,opacity])=>({at,color,opacity:round(clamp(opacity))}));

// Find a highlight on the actual silhouette. A radial highlight at the middle
// of a ring or in the gap between letters can disappear entirely.
export function surfaceLight(source,b,layer,index,kind,light){
 const w=b.maxX-b.minX,h=b.maxY-b.minY;
 const commands=layer.commands??layer.outline;
 if(w<2||h<2||commands.length>1800)return [];
 const theta=light.ray*Math.PI/180,u=Math.cos(theta),v=Math.sin(theta);
 const target=[.5-.36*u,.5-.36*v];
 let best=Infinity,anchor=target;
 for(const ring of source)for(let i=0;i<ring.length;i++){
  const p=ring[i],q=ring[(i+1)%ring.length];
  const x=(p[0]-b.minX)/w,y=(p[1]-b.minY)/h;
  const dx=(q[0]-p[0])/w,dy=(q[1]-p[1])/h;
  const t=clamp(((target[0]-x)*dx+(target[1]-y)*dy)/(dx*dx+dy*dy||1));
  const a=x+t*dx,c=y+t*dy,d=(a-target[0])**2+(c-target[1])**2;
  if(d<best){best=d;anchor=[a,c]}
 }
 const overlay=(n,gradient)=>({id:'fx-'+index+'-'+n,type:'path',commands,fill:layer.fill,gradient,
  ...(layer.fillRule?{fillRule:layer.fillRule}:{})});
 const white='#ffffff',shade='#060d26',k=light.power;
 const focus=kind==='crystal' ? .14 : kind==='metallic' ? .23 : .39;
 const key=overlay(30,{kind:'radial',cx:round(clamp(anchor[0])),cy:round(clamp(anchor[1])),
  stops:stops([[0,white,k],[focus*.28,white,k*.72],[focus,white,k*.22],[focus*2,white,0],[1,white,0]])});
 // Correct for objectBoundingBox scaling, so long lettering and narrow
 // monograms respond to the same physical direction in the drawing plane.
 const gradientAngle=Math.atan2(v*h,u*w)*180/Math.PI;
 const line=kind==='metallic' ? .33 : kind==='crystal' ? .46 : .28;
 const spread=kind==='metallic' ? .034 : kind==='crystal' ? .06 : .18;
 const glint=kind==='metallic' ? .76 : kind==='crystal' ? .54 : .38;
 const fill=overlay(31,{kind:'linear',angle:gradientAngle,stops:stops([
  [0,white,k*.22],[line-spread,white,0],[line,white,k*glint],[line+spread*.4,white,k*glint*.65],
  [line+spread,white,0],[.65,shade,k*.13],[.88,shade,k*.35],[.93,shade,0],[1,white,k*.32]
 ])});
 return [fill,key];
}
