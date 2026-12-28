import C from 'clipper-lib';
import {integerPaths,points,area,combine,fit,flatten,line,regular,transform} from './contours.mjs';
import {random} from './procedural.mjs';
import {shape} from './fusion.mjs';

const mirror=paths=>transform(paths,(x,y)=>[-x,y]).map(r=>r.reverse());
const both=paths=>[...paths,...mirror(paths)];
const cut=(a,b)=>combine(a,b,'cut');
// Expand the actual contour rather than scaling it about its center.
// Scaling a hollow or concave shape can leave the two inks overlapping.
function halo(paths,width){
 const offset=new C.ClipperOffset(2,30),out=[];
 offset.AddPaths(integerPaths(combine(paths)),C.JoinType.jtRound,C.EndType.etClosedPolygon);
 offset.Execute(out,width*64);
 return points(out);
}
const disk=(x,y,r)=>[regular(48,r,x,y)];
const outline=(paths,k)=>cut(paths,transform(paths,(x,y)=>[k*x,k*y]));

function landscape(mode,t,river){
 const peak=-60-12*t;
 const ridge=[
  [[-112,65],[-39,peak],[-4,-13],[28,-43],[112,65]],
  [[-110,68],[-55,-11],[-28,9],[17,peak],[112,68]],
  [[-112,61],[-63,-24],[-35,3],[0,peak],[44,-11],[65,-30],[112,61]]
 ][mode];
 const [x,y,r]=[[40,-44,50],[-41,-45,47],[0,-19,84]][mode];
 const sun=cut(disk(x,y,r),[[...ridge.map(([a,b])=>[a,b-9]),[112,120],[-112,120]]]);
 const snow=mode===0?[[-39,peak+23],[-64,-4],[-39,-17],[-28,-7],[-13,-6]]:
  mode===1?[[17,peak+22],[-10,1],[9,-14],[24,-3],[40,-7]]:
  [[0,peak+21],[-21,-4],[-3,-18],[9,-6],[29,-9]];
 let land=cut([ridge],[snow]);
 if(river){
  const bend=mode===1?-1:1;
  const water=flatten([['M',0,4],['C',65,24,-47,34,41,75],['L',-13,75],['C',-65,29,53,28,0,4],['Z']]);
  land=cut(land,transform(water,(a,b)=>[a*bend,b]));
 }
 return [land,sun];
}
function cardiac(mode,t){
 const heart=flatten([['M',0,96],['C',-24,67,-106,12,-99,-43],['C',-93,-96,-39,-105,0,-59],
  ['C',39,-105,93,-96,99,-43],['C',106,12,24,67,0,96],['Z']]);
 const extent=[108,73,118][mode],high=-36-t*11;
 const pulse=[[-extent,0],[-36,0],[-17,high],[5,37],[23,-17],[34,0],[extent,0]];
 const base=mode===0?heart:mode===1?outline(heart,.73):cut(heart,[[[-120,-4],[120,-4],[120,120],[-120,120]]]);
 const mark=mode===2?combine(base,line([[-74,17],[0,95],[74,17]],15)):base;
 return [cut(mark,line(pulse,24)),line(pulse,10)];
}
function knowledge(mode,t){
 const page=flatten([['M',5,9],['Q',37,-19,88,-20],['L',88,41],['Q',40,42,5,69],['Z']]);
 const spine=line([[4,83],[40,66],[103,55],[103,-4]],10);
 const book=mode===1?both(page):mode===2?both([...page,...spine]):both([...page,...line([[6,82],[46,65],[96,56]],9)]);
 const r=mode===1?62:36+5*t;
 const sun=cut(disk(0,-29,r),[[[-105,-40],[0,0],[105,-40],[105,60],[-105,60]]]);
 const rays=mode===1?[]:Array.from({length:mode===2?5:7},(_,i)=>{
  const a=Math.PI*(1.12+.76*i/(mode===2?4:6));
  const point=distance=>[Math.cos(a)*distance,-29+Math.sin(a)*distance];
  return line([point(r+12),point(r+26+(i%2)*7)],8)[0];
 });
 return [combine(book),combine([...sun,...rays])];
}
function eagleSun(mode,t){
 const eagle=fit(shape('eagle'),210,152,0,20);
 const sun=disk([0,-40,24][mode],[-38,-50,-65][mode],[85,51,39][mode]+t*5);
 return [eagle,cut(sun,halo(eagle,7))];
}
function royal(mode){
 const shell=flatten([['M',0,107],['Q',-96,60,-90,-38],['L',0,-73],['L',90,-38],['Q',96,60,0,107],['Z']]);
 const crown=shape('crown');
 if(mode===0)return [cut(outline(shell,.75),[[[-120,-120],[120,-120],[120,-10],[-120,-10]]]),fit(crown,182,89,0,-63)];
 const inset=fit(crown,mode===1?114:108,76,0,0);
 return [mode===1?outline(shell,.75):cut(shell,halo(inset,7)),inset];
}

// For other pairs, reserve a clear channel around the secondary motif.
// Reject candidates where cutting would erase most of the host silhouette.
function nested(ids,mode,seed,detail){
 const host=fit(shape(ids[0],seed,detail),210,210);
 const count=ids.length-1,accent=[];
 // Extra subjects occupy separated positions along a common arc.
 const size=count===1?[102,124,111][mode]:count===2?76:60;
 for(let i=0;i<count;i++){
  const angle=(i/count)*Math.PI*2+mode*Math.PI/4;
  const x=count===1?[0,39,-31][mode]:Math.cos(angle)*64;
  const y=count===1?[0,-29,38][mode]:Math.sin(angle)*64;
  const motif=fit(shape(ids[i+1],seed+i+1,detail),size,size,x,y);
  if(area(motif)<60)return null;
  accent.push(...motif);
 }
 const gap=halo(accent,6);
 const base=cut(host,gap);
 return area(base)>=area(host)*.45?[base,accent]:null;
}
export function artisticFusion(ids,index,seed,detail){
 if(ids.length<2||ids.length>5)return null;
 const mode=index%3,t=random(seed)(),key=[...ids].sort().join('+');
 let pair;
 if(key==='mountain+sun'||key==='mountain+river+sun')pair=landscape(mode,t,ids.includes('river'));
 else if(key==='heart+wave')pair=cardiac(mode,t);
 else if(key==='book+sun')pair=knowledge(mode,t);
 else if(key==='crown+shield')pair=royal(mode);
 else if(key==='eagle+sun')pair=eagleSun(mode,t);
 else pair=nested(ids,mode,seed,detail);
 if(!pair)return null;
 const [main,accent]=pair.map(p=>combine(p));
 if(Math.min(area(main),area(accent))<160||area(combine(main,accent,'intersect'))>1)return null;
 const paths=transform([...main,...accent],(x,y)=>[x*(.96+.08*t),y]);
 return {paths,boundary:main.length,direction:'fusion-'+ids.join('-')+'-'+mode};
}
