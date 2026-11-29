import {flatten,area,box} from '../creative-v2/contours.mjs';
const clamp=x=>Math.max(0,Math.min(1,x));
export function artisticCritic(document,quality){
 const result={};
 const drift=quality.artistic?.coverageDrift;
 if(Number.isFinite(drift))result.scaleConsistency=clamp(1-drift/.16);
 const layers=document?.layers?.filter(l=>l.type==='path')??[];
 if(!layers.length||layers.some(l=>l.matrix||l.transform||l.stroke||l.strokeWidth||!l.commands?.every(c=>['M','L','Q','C','Z'].includes(c[0]))))return result;
 const rings=layers.flatMap(l=>flatten(l.commands));
 if(!rings.length)return result;
 const b=box(rings),span=Math.max(b.maxX-b.minX,b.maxY-b.minY);
 if(!Number.isFinite(span)||span<=0)return result;
 const lengths=rings.flatMap(r=>r.map((p,i)=>Math.hypot(p[0]-r[(i+1)%r.length][0],p[1]-r[(i+1)%r.length][1])/span));
 const perimeter=lengths.reduce((a,b)=>a+b,0);
 const ink=layers.reduce((a,l)=>a+area(flatten(l.commands)),0)/(span*span);
 if(perimeter>0&&ink>0)result.contourEconomy=clamp(4*Math.PI*ink/(perimeter*perimeter)*2);
 return result;
}
