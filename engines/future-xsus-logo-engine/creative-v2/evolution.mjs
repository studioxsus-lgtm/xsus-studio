import {morphCandidates} from './morphogenesis.mjs';
import {similarity} from './contours.mjs';
export function evolveConcept(initial,seed,evaluate){
 let best=initial,evaluated=0,generations=0;
 for(let round=0;round<2;round++){
  const parent=best;generations++;
  for(const paths of morphCandidates(parent.paths,(seed+round*104729)>>>0)){
   evaluated++;
   if(similarity(initial.paths,paths)<.75)continue;
   const candidate=evaluate(paths);
   if(candidate&&candidate.score>best.score+.0001)best={...candidate,candidate:initial.candidate};
  }
  if(best===parent)break;
 }
 return {...best,evolution:{evaluated,generations,improved:best.score>initial.score}};
}
