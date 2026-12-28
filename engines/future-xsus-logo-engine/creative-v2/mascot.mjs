import {motion,gaze,mouth} from './character.mjs';
import {wildlife,wildlifeNames} from './wildlife.mjs';
import {combine,flatten,regular,transform,fit} from './contours.mjs';
import {random} from './procedural.mjs';

export const animals=['lion','wolf','fox','eagle',...Object.keys(wildlifeNames)];
const reflect=r=>r.map(([x,y])=>[-x,y]).reverse();
const pair=r=>[r,reflect(r)];
const face=r=>[r.concat(reflect(r.slice(1,-1)))];
const cut=(a,b)=>combine(a,b,'cut');
const union=(a,b)=>combine(a,b);
const curve=(...cmd)=>flatten([...cmd,['Z']]);

// The centerline runs from forehead to chin. Eye and cheek openings
// remain transparent when the two inks are printed in one color.
function portrait(animal,t,lean,mood,v){
 const lion=animal==='lion',fox=animal==='fox';
 const ear=fox?104+t*14:94+t*10;
 const skull=lion?
  [[0,-108],[35,-86],[74,-84],[72,-60],[99,-32],[84,-25],[106,19],[82,12],[84,60],[64,48],[47,89],[31,76],[0,113]]:
  fox?[[0,-54],[32,-51],[91,-ear],[82,-31],[100,8],[66,22],[22,76],[0,85]]:
  [[0,-69],[28,-60],[72,-ear],[76,-36],[98,-1],[78,-8],[96,39],[62,29],[46,68],[34,58],[17,90],[0,96]];
 let main=face(skull);
 const ears=lion?pair([[46,-71],[62,-72],[58,-52]]):
  pair([[43,-45],[fox?78:62,-ear+28],[fox?70:61,-22]]);
 const eyes=mood?gaze(mood,v):pair([[12,-9],[45,-21-lean],[33,-4],[20,-2]]);
 const cheeks=lion?pair([[56,-28],[68,6],[43,55],[47,24],[30,15],[54,4]]):
  pair([[15,40],[28,9],[64,-14],[50,10],[fox?81:69,0],[39,27],[20,59]]);
 const muzzle=face([[0,15],[19,19],[8,32],[0,34]]);
 const jaw=lion?face([[0,39],[20,33],[34,39],[19,52],[0,47]]):face([[0,58],[18,56],[8,68],[0,71]]);
 const nose=mood?face([[0,15],[14,18],[7,27],[0,29]]):fox?face([[0,62],[14,60],[9,72],[0,76]]):lion?muzzle:jaw;
 main=cut(cut(cut(main,ears),eyes),cheeks);
 main=cut(main,nose);
 if(mood)main=cut(main,mouth(mood,34).map(r=>r.map(([x,y])=>[x*(lion?1:.6),y])));
 else if(lion)main=cut(main,jaw);
 const mask=lion?face([[0,-73],[23,-65],[48,-37],[13,-22],[0,3]]):
  face([[0,-44],[23,-38],[44,-27],[14,-14],[0,fox?42:36]]);
 const trim=lion?pair([[77,-41],[78,-13],[92,7],[72,-1],[57,46],[60,14],[69,-11]]):
  pair([[28,-53],[fox?91:72,-ear],[84,-17],[52,-28]]);
 return split(main,mood&&v===1?trim:mood&&v===2?face([[0,-88],[56,-42],[46,12],[0,65]]):union(mask,trim));
}
function split(main,paint){
 const accent=combine(main,paint,'intersect');
 return [cut(main,paint),accent];
}

function profile(animal,t){
 const lion=animal==='lion',fox=animal==='fox';
 const ear=90+t*15;
 const back=lion?[[49,-53],[30,-81],[-12,-102],[-4,-86],[-68,-69],[-49,-62],[-107,-16],[-78,-22],[-111,35],[-80,20],[-85,81],[-47,49],[-35,100],[3,80],[28,49]]:
  fox?[[42,-39],[18,-57],[-2,-ear],[-19,-57],[-81,-ear],[-60,-24],[-100,28],[-74,23],[-68,75],[-13,39],[29,34]]:
  [[44,-44],[15,-61],[-21,-ear],[-25,-69],[-66,-ear+6],[-60,-42],[-92,-12],[-70,-15],[-109,37],[-79,24],[-90,91],[-35,52],[-31,78],[22,46]];
 const snout=lion?[[58,44],[77,27],[72,15],[91,10],[100,-13],[58,-29]]:
  [[67,31],[100,11],[110,-6],[53,-20]];
 let main=[[...back,...snout]];
 const earHole=lion?[[[-14,-51],[13,-51],[0,-30]]]:[[[-62,-ear+25],[-20,-51],[-44,-24]]];
 const eye=[[[11,-33],[44,-29],[30,-16]]];
 const mouth=lion?[[[85,17],[36,9],[62,25]]]:[[[104,8],[23,7],[60,21]]];
 const fur=lion?[[[-63,-24],[-22,-44],[-45,-2],[-26,-9],[-57,44],[-53,9],[-77,20]]]:
  [[[-66,29],[-23,-11],[13,1],[-28,8],[-17,20],[-54,51]]];
 main=cut(cut(cut(cut(main,earHole),eye),mouth),fur);
 const plane=lion?[[[0,-80],[66,-54],[75,-20],[43,-32],[16,-6],[35,14],[28,42],[-15,72],[4,24],[-21,7],[-7,-16]]]:
  [[[-6,-79],[68,-48],[55,-19],[89,-12],[80,11],[14,10],[1,-10],[-34,-19]]];
 return split(main,plane);
}

function eagle(mode,t){
 if(mode===0){
  const head=curve(['M',-110,49],['Q',-75,-90,26,-76],['L',57,-55],['L',45,-50],
   ['Q',117,-44,100,21],['Q',83,-4,52,5],['L',23,20],['L',55,23],['L',-31,92],['L',-22,60],['L',-80,80],['L',-47,32]);
  const eye=[[[-34,-47],[39,-34],[12,-12],[-6,-15]]];
  const feathers=[[[-91,45],[-48,-17],[-14,-6],[-50,0]]];
  const beak=[[[46,-57],[120,-48],[120,29],[33,11],[1,17],[36,-9]]];
  return split(cut(cut(head,eye),feathers),beak);
 }
 if(mode===1){
  const wing=face([[0,-4],[38,-42],[119,-80],[95,-39],[56,-21],[99,-30],[69,3],[37,10],[76,12],[43,38],[23,33],[38,83],[0,62]]);
  const body=[[[0,-37],[29,-36],[42,-23],[20,-23],[16,8],[0,50],[-20,4],[-14,-23]]];
  return split(union(wing,body),body);
 }
 const head=face([[0,-98],[47,-76],[81,-30],[62,-36],[93,24],[67,13],[73,62],[38,46],[42,91],[0,64]]);
 const eyes=pair([[9,-17],[66,-45],[35,-6],[20,-7]]);
 const cheek=pair([[32,1],[50,-11],[58,26],[41,14],[31,51]]);
 const beak=face([[0,-16],[19,6],[13,36],[0,56+t*9]]);
 return split(cut(cut(head,eyes),cheek),beak);
}
// A curled tail frames the face, leaving a crescent of clear space.
function curledFox(){
 const tail=curve(['M',-87,-45],['C',-145,41,-14,148,74,67],
  ['C',118,25,109,-50,60,-81],['Q',92,-23,54,10],
  ['C',20,42,-45,15,-42,70],['Q',-101,34,-87,-45]);
 const head=face([[0,-64],[22,-59],[60,-99],[51,-34],[67,-9],[38,-4],[0,30]]);
 const eyes=pair([[9,-17],[34,-31],[25,-15],[17,-12]]);
 const ears=pair([[32,-52],[52,-81],[44,-39]]);
 const muzzle=face([[0,11],[10,12],[0,21]]);
 const fox=transform(cut(cut(cut(head,eyes),ears),muzzle),(x,y)=>[x*.91-15,y]);
 const tip=curve(['M',-48,78],['Q',-52,16,24,16],['L',-1,39],['L',20,43],['Q',-22,53,-48,78]);
 return split(union(fox,tail),union(tip,[[[-45,-64],[14,-64],[7,-36],[-15,6],[-37,-36]]]));
}
function howlingWolf(){
 const head=curve(['M',-87,95],['Q',-41,56,-48,7],['L',-73,-2],['L',-61,-7],
  ['L',-102,-85],['L',-85,-103],['L',-30,-61],['L',-4,-59],['L',53,-91],
  ['L',49,-51],['L',85,-74],['L',71,-19],['L',101,23],['L',76,13],
  ['L',97,75],['L',62,53],['L',65,97],['L',24,72],['L',-21,104],['L',-8,68]);
 const mouth=[[[-93,-49],[-25,-10],[-82,-31]]];
 const ear=[[[42,-60],[68,-55],[57,-31]]];
 const eye=[[[-27,-48],[7,-35],[-13,-31]]];
 const ruff=[[[-33,61],[1,15],[-11,50],[29,14],[19,41]]];
 const stripe=[[[10,-74],[44,-63],[28,-19],[56,27],[21,4],[-6,34],[4,-7],[-31,-8],[-1,-23]]];
 return split(cut(cut(cut(cut(head,mouth),ear),eye),ruff),stripe);
}
function mask(animal){
 if(animal==='fox')return curledFox();
 if(animal==='wolf')return howlingWolf();
 const top=[[0,-98],[46,-82],[78,-48],[95,-5],[80,48],[44,87],[0,109]];
 const brow=face([[0,-37],[46,-55],[59,-25],[23,-4],[0,44]]);
 const eye=pair([[13,-11],[45,-28],[33,-7],[21,0]]);
 const gaps=pair([[67,-20],[70,2],[31,33],[52,27],[10,79],[21,27]]);
 let main=cut(cut(face(top),gaps),eye);
 main=cut(main,pair([[12,-79],[57,-53],[64,-4],[43,-41]]));

 main=cut(main,face([[0,48],[13,48],[7,58],[0,61]]));
 return split(main,brow);
}
export function mascot(animal,index,seed,view,character){
 const preferred=animal==='eagle'?{profile:0,wings:1,front:2}:{front:0,profile:1};
 if(animal==="phoenix")preferred.wings=0;
 if(animal==="owl"||animal==="dragon")preferred.wings=2;
 if(animal==="shark")preferred.front=2;
 const offset=preferred[view]??0;
 const rng=random(seed),t=rng(),mode=(index+offset)%3,edition=Math.floor(index/3)%4;
 const action=['stand','run','leap'].includes(character);
 const [main,accent]=action?motion(animal,character,mode,t):character?
  Object.hasOwn(wildlifeNames,animal)?wildlife(animal,mode,t,character):portrait(animal,t,7*rng(),character,mode):
  Object.hasOwn(wildlifeNames,animal)?wildlife(animal,mode,t):animal==='eagle'?eagle(mode,t):mode===0?portrait(animal,t,7*rng()):mode===1?profile(animal,t):mask(animal);
 let paths=transform([...main,...accent],(x,y)=>[x*(.93+.14*t),y]);
 if(character){
  // Head tilt or stride angle changes the silhouette while preserving expression.
  const angle=[0,-.24,.24][mode],stretch=action?1:[1,1.21,.78][mode],c=Math.cos(angle),s=Math.sin(angle);
  paths=transform(paths,(x,y)=>[stretch*x*c-y*s,stretch*x*s+y*c]);
 }
 if(edition){
  const frame=character&&mode===1?(edition===1?regular(4,133):edition===2?regular(8,124):regular(5,130,0,0,Math.PI/2)):edition===1?regular(6,123):edition===2?regular(48,120):[[0,-113],[106,-81],[94,43],[0,129],[-94,43],[-106,-81]];
  let ring=cut([frame],transform([frame],(x,y)=>[x*.9,y*.9]));
  if((character||Object.hasOwn(wildlifeNames,animal))&&mode){
   // Interrupt the frame along the pose axis without clipping facial details.
   const band=character&&mode===2?[[0,-165],[165,0],[165,65],[-65,-165]]:mode===1?[[-155,-26],[155,-26],[155,26],[-155,26]]:[[-27,-155],[27,-155],[27,155],[-27,155]];
   ring=cut(ring,[band]);
  }
  const span=character?[0,125,155,130][edition]:Object.hasOwn(wildlifeNames,animal)?(edition===2?146:125):(edition===2?151:137);
  paths=[...fit(paths,span,span),...ring];
 }
 return {paths,boundary:main.length,direction:'mascot-'+animal+'-'+(character?character+'-':'')+mode+'-'+edition};
}
