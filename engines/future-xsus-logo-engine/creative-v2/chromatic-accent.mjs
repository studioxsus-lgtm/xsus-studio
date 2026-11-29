import {contrast} from '../design.mjs';
export function chromaticAccent(primary,secondary,{explicit=false,banned=new Set()}={}){
 if(explicit||primary===secondary||contrast(primary,secondary)>=1.4)return secondary;
 const rgb=secondary.slice(1).match(/../g).map(x=>parseInt(x,16));
 const candidates=[];
 for(const target of [0,255])for(const amount of [.15,.3,.45,.6,.75,1]){
 const color='#'+rgb.map(v=>Math.round(v+(target-v)*amount).toString(16).padStart(2,'0')).join('');
 if(!banned.has(color)&&contrast(primary,color)>=1.4)candidates.push({color,amount});
 }
 candidates.sort((a,b)=>a.amount-b.amount);
 return candidates[0]?.color??primary;
}
