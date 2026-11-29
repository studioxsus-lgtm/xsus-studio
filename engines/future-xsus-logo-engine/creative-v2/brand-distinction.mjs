import {fit,regular,combine,similarity,transform} from './contours.mjs';
// Internal geometric baselines, not a trademark or external logo database.
const references=[ [regular(4,90)], [regular(6,90)], [regular(32,90)], combine([regular(4,90)],[regular(4,48)],'cut'), combine([regular(6,90)],[regular(6,48)],'cut') ].map(p=>fit(p,180,180));
export function brandDistinction(paths){
 if(!paths.length)return 0;
 const a=fit(paths,180,180);
 let closest=0;
 for(const b of references)for(const angle of [0,Math.PI/8,Math.PI/4,3*Math.PI/8]){
 const c=Math.cos(angle),s=Math.sin(angle);
 closest=Math.max(closest,similarity(a,fit(transform(b,(x,y)=>[x*c-y*s,x*s+y*c]),180,180)));
 }
 return Math.max(0,1-closest);
}
