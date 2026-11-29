import {regular,combine,fit,area,transform} from './contours.mjs';
import {geometricHarmony} from './geometric-harmony.mjs';
export function shapeGrammar(seed=0){
 const n=3+seed%4,sides=3+(seed>>>4)%5,r=42+(seed>>>8)%19,orbit=28+(seed>>>12)%22;
 const phase=(seed>>>16)%12*Math.PI/12;
 const primitives=Array.from({length:n},(_,i)=>{const a=phase+i*2*Math.PI/n;return regular(sides,r,orbit*Math.cos(a),orbit*Math.sin(a),a);});
 const base=combine(primitives);
 const mask=[regular(3+(seed>>>20)%4,18+(seed>>>24)%12,0,0,phase)];
 const cut=combine(base,mask,'cut'),share=area(cut)/area(base);
 const result=share>=.65&&share<=.96&&geometricHarmony(cut).acceptable?cut:base;
 return fit(result,218,205);
}
