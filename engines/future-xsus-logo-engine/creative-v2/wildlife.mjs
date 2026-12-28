import {gaze,mouth} from './character.mjs';
import {combine,flatten,regular,transform} from './contours.mjs';

export const wildlifeNames={
 tiger:['tiger','tigress','tigre','tigër','tigri','tigrin','tigrit'],
 panther:['panther','panthère','panterë','pantera','panterën','panterës'],
 horse:['horse','stallion','cheval','étalon','kalë','kali','kalin','kalit'],
 bear:['bear','ours','ariu','ariun','ariut'],
 deer:['deer','stag','cerf','dre','dreri','drerin','drerit'],
 owl:['owl','hibou','chouette','buf','bufi','bufin','bufit'],
 snake:['snake','cobra','serpent','gjarpër','gjarpri','gjarprin','gjarprit','kobër','kobra'],
 shark:['shark','requin','peshkaqen','peshkaqeni','peshkaqenin','peshkaqenit'],
 phoenix:['phoenix','phénix','feniks','feniksi','feniksin','feniksit'],
 dragon:['dragon','dragua','dragoi','dragoin','dragoit']
};
const reflect=r=>r.map(([x,y])=>[-x,y]).reverse();
const pair=r=>[r,reflect(r)];
const face=r=>[r.concat(reflect(r.slice(1,-1)))];
const disk=(x,y,r)=>[regular(32,r,x,y)];
const oval=(x,y,w,h)=>transform(disk(0,0,1),(a,b)=>[x+w*a,y+h*b]);
const cut=(a,b)=>combine(a,b,'cut');
const add=(...parts)=>parts.reduce((a,b)=>combine(a,b));
const curve=(...cmd)=>flatten([...cmd,['Z']]);
const split=(body,ink)=>[cut(body,ink),combine(body,ink,'intersect')];
const eyes=pair([[12,-7],[48,-23],[32,-2],[18,1]]);
const nose=face([[0,25],[18,25],[8,37],[0,39]]);

function feline(mode,t,tiger,mood){
 if(mode===1&&!mood){
  const skull=[[[-99,66],[-71,0],[-81,-61],[-40,-47],[-12,-83],[2,-57],[47,-45],[60,-18],[100,6],[91,32],[56,38],[77,51],[51,70],[11,48],[-35,86],[-18,48]]];
  const eye=[[[16,-25],[50,-22],[34,-10]]];
  const stripes=pair([[8,-68],[19,-63],[18,-36]]);
  const fur=tiger?add(stripes,[[[-91,-18],[-18,0],[-83,4]],[[-95,20],[-23,20],[-99,48]]]):
   [[[-86,66],[-41,10],[4,3],[-37,29]]];
  const head=cut(cut(cut(skull,eye),fur),[[[-67,-46],[-40,-36],[-54,-17]]]);
  return split(head,[[[8,14],[58,-13],[76,-8],[74,8],[110,15],[87,74],[53,63]]]);
 }
 const ears=tiger?add(...[-1,1].map(s=>disk(s*62,-57,29))):pair([[24,-53],[85,-83],[74,-14]]);
 const shape=mode===0?face([[0,-76],[47,-62],[80,-36],[92,20],[54,55],[26,77],[0,83]]):
  face([[0,-64],[63,-48],[105,-9],[75,-4],[91,24],[41,37],[27,67],[0,78]]);
 let head=add(shape,ears);
 const cheek=pair([[16,15],[59,3],[39,24],[21,27]]);
 head=cut(cut(cut(head,mood?gaze(mood,mode):eyes),nose),cheek);
 head=cut(head,pair([[47,-57],[72,-67],[65,-41]]));
 if(tiger){
  head=cut(head,face([[0,-87],[11,-81],[0,-26]]));
  for(const stripe of [[[18,-82],[41,-71],[17,-27]],[[118,-24],[118,2],[50,-4]],[[100,7],[95,28],[49,31]]])head=cut(head,pair(stripe));
 }else head=cut(head,pair([[15,-59],[61,-33],[33,-39],[6,-19]]));
 if(mood)head=cut(head,mouth(mood,43));
 else if(mode===2)head=cut(head,face([[0,49],[20,42],[8,62],[0,65]]));
 const ink=mood&&mode===1?pair([[10,-45],[80,-75],[64,17],[36,30]]):mode===0?face([[0,-16],[14,14],[52,37],[23,68],[0,73]]):
  face([[0,-80],[60,-56],[71,-26],[32,-38],[0,7]]);
 return split(head,ink);
}
function bear(mode,t,mood){
 if(mode===1&&!mood){
  const head=add(oval(-16,0,78,79),disk(-54,-61,24),[[[18,-54],[54,-33],[66,-10],[108,2],[99,36],[40,48],[18,58]]]);
  return split(cut(cut(head,disk(39,-16,8)),disk(-54,-64,12)),oval(87,25,48,35));
 }
 const ears=add(...[-1,1].map(s=>disk(s*65,-55,28+5*t)));
 const shape=mode===0?oval(0,5,85,85):face([[0,-72],[58,-48],[98,22],[73,19],[91,58],[53,57],[0,103]]);
 let head=add(ears,shape);
 for(const s of [-1,1]){
  head=cut(head,disk(s*67,-59,13));
  if(!mode&&!mood)head=cut(head,disk(s*34,-9,8));
 }
 if(mood)head=cut(head,gaze(mood,mode));
 else if(mode)head=cut(head,eyes);
 head=cut(head,face([[0,12],[21,16],[12,31],[0,35]]));
 head=cut(head,mood?mouth(mood,40):face([[0,39],[25,44],[14,53],[0,49]]));
 return split(head,mood&&mode===1?face([[0,-62],[56,-44],[0,68]]):oval(0,35,43,38));
}
function horse(mode,t){
 if(!mode){
  const head=face([[0,-64],[24,-59],[48,-102],[53,-56],[40,-33],[48,-4],[27,42],[30,78],[15,95],[0,98]]);
  const mane=pair([[36,-47],[80,-12],[65,-12],[98,50],[55,21],[70,72],[34,23]]);
  return split(cut(cut(add(head,mane),eyes),pair([[8,70],[19,60],[20,76]])),add(mane,face([[0,-72],[13,-51],[0,33]])));
 }
 if(mode===2){
  const racing=[[[-108,38],[-57,-10],[-102,-4],[-28,-47],[-72,-53],[21,-68],[20,-94],[43,-69],[80,-85],[63,-48],[108,27],[84,36],[40,4],[12,7],[-59,78],[-43,34]]];
  const mane=[[[-126,57],[-125,-73],[18,-73],[-23,-24],[9,-27],[-50,18]]];
  return split(cut(cut(racing,[[[28,-37],[63,-29],[41,-20]]]),[[[-60,63],[10,-5],[-19,32]]]),mane);
 }
 const neck=curve(['M',-91,87],['Q',-53,60,-39,-17],['L',-69,-6],['Q',-39,-67,7,-65],
  ['L',0,-100],['L',28,-70],['L',49,-93],['L',45,-50],['L',101,23],['L',88,45],
  ['L',69,43],['L',30,10],['L',4,7],['Q',-8,43,41,89]);
 const mane=curve(['M',-107,58],['Q',-85,-83,9,-63],['Q',-29,-43,-48,21],['L',-75,44],['L',-62,13]);
 let body=cut(add(mane,neck),[[[17,-39],[47,-32],[34,-23]]]);
 body=cut(body,[[[-56,83],[-12,-27],[-25,32]]]);
 return split(body,mane);
}
function deer(mode,t){
 const horn=[[16,-7],[47,-36],[35,-90],[54,-53],[69,-68],[66,-112],[80,-76],[105,-107],[89,-60],[64,-33],[86,-35],[50,-20],[24,4]];
 const rack=mode===2?pair([[10,-6],[60,-39],[47,-78],[66,-52],[88,-102],[84,-48],[108,-68],[89,-31],[43,-17],[20,9]]):pair(horn);
 const head=mode===1?[[[-32,-11],[13,-18],[45,3],[84,29],[73,50],[24,38],[1,89],[-58,97],[-31,31],[-76,-8],[-27,3]]]:
 face([[0,-18],[29,-6],[80,-13],[63,10],[36,19],[15,77],[0,87]]);
 const open=mode===1?[[[11,7],[32,9],[18,17]]]:pair([[9,25],[28,14],[17,32]]);
 return split(cut(add(head,rack),open),rack);
}
function owl(mode,t){
 const head=mode===1?oval(0,0,95,88):face([[0,-58],[45,-53],[98,-87],[85,-17],[88,28],[53,69],[0,99]]);
 const r=mode===2?25:32;
 let body=head;
 for(const s of [-1,1]){
  const x=s*40;
  body=cut(body,disk(x,-6,r));
  body=add(body,disk(x,-6,r*.47));
 }
 if(mode===2)body=cut(body,pair([[2,-13],[91,-60],[76,-23],[29,-9]]));
 body=cut(body,face([[0,8],[11,20],[0,42]]));
 body=cut(body,face([[0,57],[34,41],[0,70]]));
 if(mode===2){
  const wings=pair([[39,-31],[121,-67],[106,-25],[80,-14],[102,-10],[78,19],[54,25],[78,31],[38,57]]);
  const small=transform(body,(x,y)=>[x*.52,y*.82]);
  return split(add(small,wings),wings);
 }
 return split(body,mode===1?pair([[7,6],[23,-69],[86,-45],[87,35],[35,43]]):face([[0,-74],[93,-89],[56,-41],[0,-10]]));
}
function snake(mode,t){
 if(mode===1){
  const coil=curve(['M',38,-54],['C',-65,-91,-84,-16,5,-11],['C',143,0,79,132,-80,73],
   ['C',48,87,54,30,-15,28],['C',-141,24,-108,-121,44,-75]);
  const head=[[[8,-74],[54,-88],[109,-58],[52,-35],[14,-46]]];
  return split(cut(add(coil,head),disk(58,-62,7)),head);
 }
 if(mode===2){
  const coil=curve(['M',-52,-13],['C',-145,27,-75,102,24,80],['C',121,61,92,-5,41,-26],['L',39,0],['C',115,75,-120,71,-48,5]);
  const head=face([[0,-95],[57,-70],[43,-27],[19,-6],[24,31],[0,36]]);
  const eyes=pair([[11,-56],[45,-70],[30,-47]]);
  return split(add(coil,cut(head,eyes)),coil);
 }
 const hood=oval(0,-14,84,78);
 const head=face([[0,-100],[44,-81],[36,-37],[17,-11],[18,75],[0,103]]);
 let body=cut(add(hood,head),pair([[12,-66],[36,-74],[25,-55]]));
 body=cut(body,pair([[50,-55],[59,-19],[25,29],[39,-18]]));
 return split(body,head);
}
function shark(mode,t){
 if(mode===2){
  const head=face([[0,-101],[47,-31],[109,9],[52,5],[64,39],[43,86],[0,100]]);
  const mouth=face([[0,3],[40,13],[25,55],[16,38],[5,65],[0,44]]);
  return split(cut(cut(head,mouth),eyes),face([[0,-8],[60,14],[63,100],[0,102]]));
 }
 const fish=curve(['M',-81,-4],['Q',-35,-76,111,-6],['L',68,2],['L',89,17],['Q',15,49,-81,9],
 ['L',-116,41],['L',-103,2],['L',-120,-68]);
 const fin=[[[-38,-15],[-44,-89],[15,-24]],[[21,0],[-35,75],[44,18]]];
 let body=cut(add(fish,fin),disk(66,-12,6));
 for(const x of [3,15,27])body=cut(body,[[[x,-20],[x+7,-14],[x+3,7]]]);
 const belly=curve(['M',-100,7],['Q',1,21,115,-14],['L',104,94],['L',-86,89]);
 const parts=split(body,belly);
 return mode===1?parts:parts.map(p=>transform(p,(x,y)=>[x*.86+y*.5,y*.86-x*.5]));
}
function phoenix(mode,t){
 const wings=mode===1?pair([[0,8],[21,-41],[100,-101],[74,-48],[106,-61],[56,5],[87,-6],[28,49],[0,86]]):
  pair([[0,0],[59,-35],[116,-85],[96,-36],[51,-8],[104,-25],[74,11],[31,22],[70,25],[11,62],[0,102]]);
 const body=[[[0,-59],[19,-51],[32,-35],[10,-38],[16,-6],[27,24],[0,97],[-21,12],[-9,-33],[-27,-74]]];
 const flames=pair([[11,26],[57,46],[41,61],[26,39],[0,111]]);
 const mark=add(wings,body,flames);
 if(mode!==2)return split(cut(mark,pair([[22,0],[70,-41],[30,6]])),body);
 const blaze=transform(body,(x,y)=>[x*.85+15,y*.96]);
 const crest=curve(['M',-30,65],['Q',-84,37,-102,-85],['Q',-82,-38,-18,-7],['L',-40,-60],['Q',0,-32,7,5],['L',1,77]);
 const right=transform(crest,(x,y)=>[-x+20,y]);
 return split(add(crest,right,blaze),blaze);
}
function dragon(mode,t){
 if(!mode){
  const faceplate=face([[0,-56],[34,-44],[84,-112],[68,-36],[109,-61],[78,6],[98,11],[54,32],[27,89],[0,96]]);
  const jaw=face([[0,22],[36,45],[28,88],[0,95]]);
  let head=cut(faceplate,pair([[9,11],[56,-16],[35,14]]));
  head=cut(head,pair([[8,66],[21,51],[21,70]]));
  head=cut(head,pair([[49,-18],[72,-64],[59,-23]]));
  return split(head,add(jaw,face([[0,-91],[16,-40],[0,7]])));
 }
 if(mode===2){
  const wing=face([[0,37],[31,-24],[66,-83],[112,-44],[83,-47],[111,37],[71,16],[78,57],[40,31],[0,73]]);
  const body=[[[0,108],[-21,-3],[-13,-46],[-38,-88],[-10,-72],[-5,-101],[10,-65],[42,-50],[41,-33],[28,-39],[20,-31],[14,-41],[4,-42],[17,0]]];
  const mark=cut(add(wing,body),pair([[29,9],[64,-66],[46,-11],[85,9]]));
  return split(mark,body);
 }
 const horns=[[-101,-100],[-46,-75],[-78,-109],[-5,-70]];
 const head=[[[-110,93],[-61,7],[-96,19],[-52,-23],[-103,-32],[-48,-48],...horns,[49,-42],[57,-11],[104,-7],[93,24],[67,15],[56,31],[47,18],[19,13],[36,44],[82,42],[57,69],[21,63],[-13,28],[-32,93]]];
 const mane=[[[-120,105],[-38,-40],[-99,-18],[-19,-65],[-39,33],[-25,98]]];
 return split(cut(head,[[[-11,-32],[38,-23],[17,-10]]]),mane);
}
const draw={tiger:(m,t,e)=>feline(m,t,true,e),panther:(m,t,e)=>feline(m,t,false,e),horse,bear,deer,owl,snake,shark,phoenix,dragon};
export function wildlife(animal,mode,t,mood){return draw[animal](mode,t,mood)}
