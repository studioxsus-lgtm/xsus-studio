import {structurallyRepeated} from './structural-diversity.mjs';
import {equivalentSilhouette} from './silhouette-equivalence.mjs';
import {similarity,transform,fit} from './contours.mjs';
export function diversityCheck(signature,previous,{architecture=null,attempt=0}={}){
 const same=architecture!==null&&previous.some(p=>p.architecture===architecture);
 if(same&&attempt<5&&new Set(previous.map(p=>p.architecture)).size<8)return false;
 const limit=architecture&&attempt<7?.86:.94;
 for(const p of previous){
 if(similarity(signature,p.signature)>limit)return false;
 if(architecture&&attempt<5&&structurallyRepeated(signature,p.signature))return false;
 if(architecture&&equivalentSilhouette(signature,p.signature))return false;
 if(architecture&&attempt<7&&similarity(signature,transform(p.signature,(x,y)=>[-x,y]))>.90)return false;
 if(architecture&&attempt<5){
 for(const angle of [Math.PI/2,Math.PI,3*Math.PI/2]){
 const rotated=fit(transform(p.signature,(x,y)=>[x*Math.cos(angle)-y*Math.sin(angle),x*Math.sin(angle)+y*Math.cos(angle)]),180,180);
 if(similarity(signature,rotated)>.96)return false;
 }
 }
 }
 return true;
}
