import {similarity,transform,fit} from './contours.mjs';
export function equivalentSilhouette(a,b,threshold=.985){
 for(const mirror of [1,-1])for(let i=0;i<8;i++){
 const angle=i*Math.PI/4,c=Math.cos(angle),s=Math.sin(angle);
 const rotated=fit(transform(b,(x,y)=>[mirror*x*c-y*s,mirror*x*s+y*c]),180,180);
 if(similarity(a,rotated)>threshold)return true;
 }
 return false;
}
