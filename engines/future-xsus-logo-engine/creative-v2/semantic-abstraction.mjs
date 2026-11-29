import {combine,regular,line,fit,area} from './contours.mjs';
import {geometricHarmony} from './geometric-harmony.mjs';
const themes=[
 ['innovation',/(?:\binnovation\b|\binovacion\w*)/iu],
 ['trust',/(?:\btrust\b|\bconfiance\b|\bbesim\w*)/iu],
 ['energy',/(?:\benergy\b|énergie|\benergji\w*)/iu],
 ['freedom',/(?:\bfreedom\b|liberté|\bliri\w*)/iu],
 ['intelligence',/(?:\bintelligence\b|\binteligjenc[ëa])/iu]
];
export function abstractionTheme(prompt){
 const positive=prompt.split(/\b(?:avoid|without|exclude|éviter|sans|shmang|pa)\s+/iu)[0];
 return themes.find(([,p])=>p.test(positive))?.[0]??null;
}
export function abstractMark(theme,seed=0){
 const n=3+seed%3,w=20+seed%9,phase=(seed%13)*.04;
 let p;
 switch(theme){
 case 'innovation':p=combine(Array.from({length:n},(_,i)=>regular(4,38+i*5,(i-(n-1)/2)*30,(i-(n-1)/2)*-24,phase)));break;
 case 'trust':p=combine([regular(6,94,0,0,phase)],[regular(6,58,0,0,phase)],'cut');break;
 case 'energy':p=combine(Array.from({length:n},(_,i)=>{const a=i*2*Math.PI/n+phase;return line([[0,0],[65*Math.cos(a),65*Math.sin(a)],[95*Math.cos(a+.35),95*Math.sin(a+.35)]],w);}).flat());break;
 case 'freedom':p=combine([...line([[-90,15],[-40,-35],[0,10]],w),...line([[0,10],[40,-35],[90,15]],w)]);break;
 case 'intelligence':p=combine(Array.from({length:n},(_,i)=>{const a=i*2*Math.PI/n+phase;return line([[0,0],[78*Math.cos(a),78*Math.sin(a)]],w);}).flat());break;
 default:return null;
 }
 if(!p.length||!area(p))return null;
 p=fit(p,218,205);
 return geometricHarmony(p).acceptable?p:null;
}
