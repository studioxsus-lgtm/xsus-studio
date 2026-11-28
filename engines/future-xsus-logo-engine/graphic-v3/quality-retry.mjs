import {rankCreative} from './creative-ranking.mjs';
export function qualityRetryRequested(prompt){
 return /avoid generic icons|avoid unnecessary fragments|avoid repetitive symbols|éviter les icônes génériques|shmang ikonat gjenerike/i.test(prompt);
}
export function candidateQuality(v){
 const r=rankCreative([v])[0];
 return {eligible:r.eligible,score:r.score??-1};
}
export async function refineCandidates(variants,regenerate,{budget=3,threshold=70}={}){
 const result=[...variants];let attempts=0,accepted=0;
 const order=rankCreative(variants).reverse();
 for(const r of order){
  if(attempts>=budget)break;
  if(r.eligible&&r.score>=threshold)continue;
  const replacement=await regenerate(r.index,++attempts);
  if(!replacement)continue;
  const a=candidateQuality(result[r.index]),b=candidateQuality(replacement);
  if(b.eligible&&(!a.eligible||b.score>=a.score+3)){result[r.index]=replacement;accepted++;}
 }
 return {variants:result,attempts,accepted};
}
