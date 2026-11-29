import {sculptedMark} from './sculpted-mark.mjs';
import {sculptedDirections} from './sculpted-direction.mjs';
import {brandDistinction} from './brand-distinction.mjs';
import {synthesizeShapes} from './shape-synthesis.mjs';
import {evolveConcept} from './evolution.mjs';
import {morphCandidates} from './morphogenesis.mjs';
import {finishContours} from './finish-contours.mjs';
import {generativeMark} from './generative-mark.mjs';
import {geometricHarmony} from './geometric-harmony.mjs';
import {area,box} from './contours.mjs';
function evaluate(raw,distinct=false){
 const paths=finishContours(raw);
 if(!paths.length||!area(paths))return null;
 const q=geometricHarmony(paths),b=box(paths);
 const occupancy=area(paths)/Math.max(1,(b.maxX-b.minX)*(b.maxY-b.minY));
 const distinction=distinct?brandDistinction(paths):0;
 const score=q.score+.10*distinction-.25*Math.abs(occupancy-.42)-.0002*paths.flat().length-.12*q.tiny;
 return q.acceptable?{paths,score}:null;
}
export function optimizeConcept(direction,seed,negative=false,identity=null){
 const generate=s=>identity&&sculptedDirections.includes(direction)?sculptedMark(direction,s,negative,identity):generativeMark(direction,s,negative);
 let best=null;
 for(let i=0;i<6;i++){
 const base=generate((seed+i*7919)>>>0);
 const synthesis=!negative&&i<2&&['stepped-ribbon','cellular-lattice'].includes(direction)?synthesizeShapes(base,generativeMark(direction==='stepped-ribbon'?'cellular-lattice':'stepped-ribbon',(seed+i*7919)>>>0),seed+i):[];
 for(const raw of [base,...synthesis,...(direction==='generative-grammar'&&!negative?morphCandidates(base,(seed+i*7919)>>>0):[])]){
 const result=evaluate(raw,!negative&&['stepped-ribbon','cellular-lattice','generative-grammar'].includes(direction));
 if(result&&(!best||result.score>best.score))best={...result,candidate:i};
 }
 }
 if(best&&direction==='generative-grammar'&&!negative)return evolveConcept(best,seed,raw=>evaluate(raw,true));
 return best??{paths:generate(seed),score:null,candidate:0};
}
