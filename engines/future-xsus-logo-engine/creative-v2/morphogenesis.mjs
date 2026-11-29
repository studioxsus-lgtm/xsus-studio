import {area,box,fit,transform,combine,similarity} from './contours.mjs';
import {geometricHarmony} from './geometric-harmony.mjs';
export function morphCandidates(base,seed=0){
 if(!base.length||!area(base))return [];
 const b=box(base),cx=(b.minX+b.maxX)/2,cy=(b.minY+b.maxY)/2,r=Math.max(b.maxX-b.minX,b.maxY-b.minY)/2;
 const original=fit(base,218,205),q=geometricHarmony(original),out=[];
 for(const amplitude of [.06,.12,.18]){
 const phase=(seed%17)*Math.PI/17;
 const paths=fit(combine(transform(base,(x,y)=>{const u=(x-cx)/r,v=(y-cy)/r,k=1+amplitude*Math.cos(4*Math.atan2(v,u)+phase);return [cx+(x-cx)*k,cy+(y-cy)*k];})),218,205);
 const share=area(paths)/area(original),h=geometricHarmony(paths);
 if(paths.length===original.length&&share>=.75&&share<=1.25&&h.acceptable&&h.tiny<=q.tiny&&similarity(original,paths)>=.75)out.push(paths);
 }
 return out;
}
