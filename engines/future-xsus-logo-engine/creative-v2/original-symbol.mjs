import {combine,regular,line,fit,transform} from './contours.mjs';
// Two constructive families: continuous stepped ribbon and offset cellular lattice.
export function originalSymbol(direction,seed){
 const w=24+seed%9,shift=18+seed%15;
 if(direction==='stepped-ribbon'){
 const p=line([[-84,65],[-84,-15],[-shift,-72],[shift,-72],[84,-15],[84,65],[shift,65],[shift,4],[-shift,4],[-shift,65]],w);
 return fit(combine(p),218,205);
 }
 if(direction==='cellular-lattice'){
 const r=48+seed%9;
 const cells=[[-45,-35],[45,-35],[0,43]].map(([x,y])=>regular(6,r,x,y,0));
 const outer=combine(cells);
 const holes=[[-45,-35],[45,-35],[0,43]].map(([x,y])=>regular(6,r-w*.8,x,y,0));
 return fit(combine(outer,combine(holes),'cut'),218,205);
 }
 throw RangeError('unknown_original_symbol');
}
