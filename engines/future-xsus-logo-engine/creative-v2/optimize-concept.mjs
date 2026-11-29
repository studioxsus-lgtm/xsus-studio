import {evolveConcept} from './evolution.mjs';
import {morphCandidates} from './morphogenesis.mjs';
import {finishContours} from './finish-contours.mjs';
import {generativeMark} from './generative-mark.mjs';
import {geometricHarmony} from './geometric-harmony.mjs';
import {area,box} from './contours.mjs';
function evaluate(raw){
 const paths=finishContours(raw);
 if(!paths.length||!area(paths))return null;
 const q=geometricHarmony(paths),b=box(paths);
 const occupancy=area(paths)/Math.max(1,(b.maxX-b.minX)*(b.maxY-b.minY));
 const score=q.score-.25*Math.abs(occupancy-.42)-.0002*paths.flat().length-.12*q.tiny;
 return q.acceptable?{paths,score}:null;
}
export function optimizeConcept(direction,seed,negative=false){
 let best=null;
 for(let i=0;i<6;i++){
 const base=generativeMark(direction,(seed+i*7919)>>>0,negative);
 for(const raw of [base,...(direction==='generative-grammar'&&!negative?morphCandidates(base,(seed+i*7919)>>>0):[])]){
 const result=evaluate(raw);
 if(result&&(!best||result.score>best.score))best={...result,candidate:i};
 }
 }
 if(best&&direction==='generative-grammar'&&!negative)return evolveConcept(best,seed,evaluate);
 return best??{paths:generativeMark(direction,seed,negative),score:null,candidate:0};
}
