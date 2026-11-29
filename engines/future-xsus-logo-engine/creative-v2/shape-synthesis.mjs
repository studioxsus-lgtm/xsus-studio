import {combine,fit,area,box,transform,similarity} from './contours.mjs';
import {geometricHarmony} from './geometric-harmony.mjs';
// Bounded constructive synthesis: union, intersection and subtraction of
// aligned parent silhouettes. Preserve substantial contributions from both.
export function synthesizeShapes(a,b,seed=0){
 if(!a.length||!b.length||!area(a)||!area(b))return [];
 const left=fit(a,180,180),right=fit(b,180,180),angle=(seed%5-2)*Math.PI/12;
 const rotated=transform(right,(x,y)=>[x*Math.cos(angle)-y*Math.sin(angle),x*Math.sin(angle)+y*Math.cos(angle)]);
 const out=[];
 for(const operation of ['union','intersect','cut']){
 const raw=combine(left,rotated,operation),ink=area(raw);
 if(!ink||ink<area(left)*.45||ink>area(left)*1.6)continue;
 const p=fit(raw,218,205),q=geometricHarmony(p);
 if(!q.acceptable||q.tiny>0||p.flat().length>240)continue;
 const reference=fit(left,218,205),overlap=similarity(reference,p);
 if(overlap<.35||overlap>.97)continue;
 out.push(p);
 }
 return out;
}
