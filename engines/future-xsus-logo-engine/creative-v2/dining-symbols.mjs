import {combine,line,regular,transform} from './contours.mjs';
import {oval,petal} from './organic-contours.mjs';
import {random} from './procedural.mjs';

const series=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
const arc=(w,h,y=0)=>series(33,i=>[w*Math.cos(Math.PI*i/32),y+h*Math.sin(Math.PI*i/32)]);
const cut=(a,b)=>combine(a,b,'cut');
const stroke=(x,y,X,Y,w)=>line([[x,y],[X,Y]],w);
const rotate=(paths,a)=>transform(paths,(x,y)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)]);

const motifs={
 bowl({w,h,n}){
  const body=[arc(94,h,6)];
  const steam=series(n,i=>line(series(20,j=>[(i-(n-1)/2)*33+8*Math.sin(j/3),-18-j*(i%2?4:3)]),w*.74));
  return combine([...body,...steam.flat(),...stroke(-32,h+24,32,h+24,12)]);
 },
 cloche({w,h,n,tilt}){
  const dome=[arc(91,-h)];
  const shine=line(series(12,i=>[65*Math.cos(2+i*.075),-(h-19)*Math.sin(2+i*.075)]),10);
  const slit=stroke(-85,-h*.35,85,-h*.35,9);
  const band=cut(dome,[arc(91-w,-h+w)]);
  const mark=n===2?band:n===3?cut(dome,shine):cut(tilt<0?band:dome,slit);
  const grip=tilt>0?oval(w*.86,9,0,-h-14):regular(4,13,0,-h-18);
  const relief=tilt>.23?cut(mark,[oval(w*.8,h*.21,0,-h*.32)]):mark;
  const tray=tilt<-.16?line(arc(98,22,18),13):stroke(-100,19,100,19,13);
  return combine([...relief,grip,...tray]);
 },
 citrus({n,w,tilt}){
  const count=n+3+Math.floor(w-15)%3;
  const slice=series(14,i=>{
   const a=(i/13-.5)*(Math.PI*2/count-.16);
   return [68*Math.cos(a),68*Math.sin(a)];
  });
  const flesh=series(count,i=>rotate([[...slice,[12,0]]],i*2*Math.PI/count+tilt)[0]);
  const fruit=combine(cut([oval(97,97)],[oval(97-w*.8,97-w*.8)]),flesh);
  if(tilt<-.15)return cut(fruit,[[[-115,7],[115,7],[115,110],[-115,110]]]);
  if(tilt>.15)return combine(fruit,transform([petal(68,22,1.05)],(x,y)=>[x,y-100]));
  return fruit;
 },
 harvest({n,w,tilt}){
  const grains=series(n,i=>[-1,1].map(side=>transform([petal(58,w*.93,side*1.03)],(x,y)=>[x+side*3,y+i*36])[0])).flat();
  return rotate(combine([...grains,...stroke(0,-29,0,n*36+4,10),petal(72,w*.85)]),tilt);
 },
 sprout({n,w,h}){
  const leaves=series(n+1,i=>petal(82+i%2*13,Math.min(w,66/n),(i/n-.5)*2.52));
  return combine([...leaves,...line(arc(90,h*.7,6),w)]);
 },
 oven({h,w,n}){
  const arch=(radius,y)=>line([[-radius,y],...arc(radius,-h*radius/80).reverse(),[radius,y]],w*.85);
  return combine([...arch(87,58),...arch(87-w-14,58),...series(n,i=>oval(6,6,(i-(n-1)/2)*17,28))]);
 },
 sunplate({n,w,h,tilt}){
  const rays=series(n*2+3,i=>rotate(stroke(0,-67,0,i%2?-84:-102,w*.63),(i/(2*n+2)-.5)*Math.PI));
  const sun=tilt>0?line(arc(48,-h*.52),13):[arc(55,-h*.6)];
  return combine([...sun,...rays.flat(),...stroke(-84,20,84,20,w*.8),...stroke(-50,48,50,48,w*.65)]);
 },
 baguette({n,w,tilt}){
  const body=line([[0,-65],[0,65]],76+w);
  const cuts=series(n,i=>stroke(-55,-48+i*96/(n-1),12,-72+i*96/(n-1),12));
  return rotate(cut(body,cuts.flat()),.5+tilt*.5);
 },
 cup({w,n,h,tilt}){
  const handle=cut([oval(36,33,66,0)],[oval(19,16,66,0)]);
  const body=[[[-70,-34],[67,-34],...arc(67,h*.8).map(([x,y])=>[x<0?x-3:x,y])]];
  const steam=series(n,i=>stroke(-34+i*23,-56,-21+i*23,-81,11));
  const mug=combine(handle,body);
  const inlay=tilt>0?cut(mug,[oval(26,18,0,0)]):tilt<-.23?cut(mug,stroke(-72,-12,64,-12,11)):mug;
  return combine([...inlay,...steam.flat(),...stroke(-67,h*.8+18,75,h*.8+18,w*.7)]);
 },
 fork({n,w,h,tilt}){
  const tines=series(n+1,i=>stroke((i-n/2)*25,-h,(i-n/2)*25,-4,13));
  return rotate(combine([...tines.flat(),...line(arc(n*12.5,26,-4),13),...stroke(0,20,0,96,w)]),tilt);
 },
 blossom({n,w,tilt}){
  const count=n+2+(w>20?1:0);
  const petals=series(count,i=>petal(96,w*1.55,tilt+i*Math.PI*2/count));
  return tilt>0?cut(petals,[oval(18,18)]):combine(cut(petals,[oval(26,26)]),[regular(24,14)]);
 },
 platter({n,w,h}){
  const plates=series(n,i=>line(arc(98-i*9,h*.35,i*34),w*.8));
  return combine([...plates.flat(),oval(46,12,0,-16)]);
 }
};
export const diningFamilies=Object.keys(motifs).map(key=>'dining-'+key);
export function diningSymbol(direction,seed){
 const rng=random(seed);
 return motifs[direction.slice(7)]({n:2+Math.floor(rng()*3),h:54+38*rng(),w:15+9*rng(),tilt:rng()-.5});
}

const vocabulary={
 bowl:/\b(?:bowl|bol|tas|tasi)\b/,cloche:/\b(?:cloche|serving dome|kapak servirjeje)\b/,
 cup:/\b(?:cup|tasse|filxhan|filxhani)\b/,fork:/\b(?:fork|fourchette|pirun|piruni)\b/,
 harvest:/\b(?:wheat|ble|grure)\b/,baguette:/\b(?:baguette|bread|pain|buke)\b/,
 oven:/\b(?:oven|au four|un four|furre)\b/,citrus:/\b(?:citrus|lemon|citron|limon)\b/,
 platter:/\b(?:plates|assiettes|pjata)\b/
};
export function diningRequest(text){
 const plain=text.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'');
 const key=Object.keys(vocabulary).find(k=>vocabulary[k].test(plain));
 return key?'dining-'+key:null;
}
