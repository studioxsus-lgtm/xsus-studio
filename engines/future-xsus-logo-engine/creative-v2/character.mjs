import {combine,flatten,regular,transform,line} from './contours.mjs';

export const expressive=['lion','wolf','fox','tiger','panther','bear'];
export const runners=[...expressive,'horse','deer'];
export function characterIntent(id,text){
 if(runners.includes(id)){
  if(/\b(running|sprinting|galloping|gallop|vrap|vrapon|vrapuar|galop|courant|en pleine course)\b/.test(text))return 'run';
  if(/\b(leaping|jumping|pouncing|jump|hop|kercen|kercim|kercyer|bondissant[es]*|sautant|saute|saut)\b/.test(text))return 'leap';
  if(/\b(standing|still pose|ne kembe|debout|immobile)\b/.test(text))return 'stand';
 }
 if(expressive.includes(id)){
  if(/\b(fierce|angry|aggressive|snarling|eger|agresiv[e]?|zemeruar|feroce|furieux|furieuse|agressi[fv]e?)\b/.test(text))return 'fierce';
  if(/\b(happy|smiling|friendly|buzeqeshur|miqesor[e]?|gezuar|souriant[e]?|amical[e]?|joyeu[xs]e?)\b/.test(text))return 'happy';
  if(/\b(calm|serene|peaceful|qete|calme|serein[e]?)\b/.test(text))return 'calm';
 }
}
const mirror=p=>[p,p.map(([x,y])=>[-x,y]).reverse()];
export function gaze(mood,variant){
 const x=29+variant*3;
 if(mood==='happy')return mirror([[x-12,-4],[x-8,-17],[x,-21],[x+9,-17],[x+13,-4],[x,-11]]);
 if(mood==='calm')return mirror([[x-14,-14],[x,-9],[x+14,-14],[x+7,-3],[x-6,-3]]);
 return mirror([[10,-6],[46,-28-variant*3],[36,-7],[19,0]]);
}
export function mouth(mood,y){
 const p=mood==='happy'?[[0,6],[24,-3],[16,10],[0,16]]:
  mood==='calm'?[[0,2],[16,4],[12,10],[0,9]]:
  [[0,0],[21,4],[19,18],[12,10],[0,12]];
 return [p.concat(p.slice(1,-1).reverse().map(([x,y])=>[-x,y])).map(([x,h])=>[x,y+h])];
}

const add=(...shapes)=>shapes.reduce((a,b)=>combine(a,b));
const cut=(a,b)=>combine(a,b,'cut');
const curve=(...cmd)=>flatten([...cmd,['Z']]);
// Hip and shoulder are fixed to the spine. Each pair of points gives the
// knee or hock and foot, ordered near hind, far hind, near fore, far fore.
const gait={
 stand:[[-55,35,-58,78],[-28,36,-21,74],[36,37,34,79],[52,32,63,73]],
 run:[[-79,24,-110,35],[-29,37,-12,56],[66,21,106,25],[32,39,13,51]],
 leap:[[-70,34,-93,64],[-40,38,-62,68],[74,-4,115,-18],[61,12,100,6]]
};
function limb(x,k,h,f,y,w){
 const d=Math.hypot(f-k,y-h),a=-(y-h)/d,b=(f-k)/d;
 return add([[[x-w,0],[x+w,0],[k+7,h+3],[k-7,h+3]]],
  [[[k+a*7,h+b*7],[k-a*7,h-b*7],[f-a*4,y-b*4],[f+a*4,y+b*4]]],
  [regular(12,7,k,h)],[[[f-5,y-4],[f+5,y-4],[f+11,y+4],[f-5,y+4]]]);
}
export function motion(id,pose,v,t){
 const horse=id==='horse',deer=id==='deer',hoof=horse||deer,bear=id==='bear';
 const cat=['lion','tiger','panther'].includes(id);
 const torso=curve(['M',-67,5],['C',-65,-36,-28,-23,-10,-21],['Q',14,-18,39,-29],
  ['Q',68,-25,54,10],['Q',40,32,6,16],['Q',-23,5,-45,24],['Q',-63,27,-67,5]);
 const legs=gait[pose].map(([k,h,f,y],i)=>{
  const s=i%2?-1:1,delta=(v-1)*s;
  return limb([-50,-39,36,45][i],k+delta*6,h,f+delta*(pose==='stand'?9:5),y+delta*(pose==='stand'?0:10),i<2?16:12);
 });
 const lift=(hoof?26:0)+(pose==='stand'?18:0)+v*5;
 const neck=[[[16,-19],[56,-41-lift],[74,-21-lift],[54,8],[33,12]]];
 const ears=cat||bear?[regular(14,9,58,-42)]:[[[52,-33],[46,-60],[68,-41]]];
 const head=add(ears,[[[47,-17],[54,-42],[78,-43],[86,-32],[hoof?100:96,hoof?-13:-27],[hoof?90:92,hoof?-5:-16],[71,-16],[64,-10]]]);
 const antler=[[[66,-38],[35,-54],[24,-78],[40,-61],[42,-86],[50,-56],[60,-51],[58,-74],[72,-42]]];
 const mane=horse||id==='lion'||id==='wolf'?[[[65,-43],[30,-34],[8,-13],[28,-17],[16,1],[44,-6],[64,-19]]]:[];
 const skull=transform(cut(add(head,mane,deer?antler:[]),[[[69,-36],[81,-35],[73,-29]]]),(x,y)=>[x,y-lift]);
 const tail=bear||deer?[regular(12,8,-64,-11)]:cat?
  line([[-56,-12],[-80,-25-v*6],[-95,-23-v*7],[-102,-34-v*7],[-97,-45-v*7]],7):
  curve(['M',-50,-17],['C',-82,-38,-87,1,-120,-4-v*9],['Q',-102,15,-75,-2],['L',-86,9],['L',-53,-4]);
 let body=add(bear?transform(torso,(x,y)=>[x,y*1.52]):torso,tail,...legs,neck,skull);
 if(id==='tiger')for(const x of [-43,-24,-5])body=cut(body,[[[x,-30],[x+13,-30],[x+8,2]]]);
 const blaze=curve(['M',-67,-18],['Q',-12,7,48,-29],['Q',8,14,-38,0],['L',-53,21]);
 const paint=add(blaze,legs[1],legs[3],id==='fox'?[[[-130,-45],[-94,-35],[-88,10],[-130,15]]]:[]);
 const stylize=(x,y)=>[x*(.96+.08*t),y*(bear?.8:1)+(v-1)*.07*x];
 return [cut(body,paint),combine(body,paint,'intersect')].map(p=>transform(p,stylize));
}
