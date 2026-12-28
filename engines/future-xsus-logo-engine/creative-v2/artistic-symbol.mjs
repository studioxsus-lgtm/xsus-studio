import {random} from './procedural.mjs';

// Each segment carries two control points and an endpoint. Sample in the
// engine's polygon space so that clipping, editing and vector QA still apply.
function contour(start,...segments){
 const points=[start];
 for(const segment of segments){
  if(segment.length===2){points.push(segment);continue}
  const a=points.at(-1);
  for(let i=1;i<=16;i++){
   const t=i/16,u=1-t;
   points.push(a.map((x,j)=>u**3*x+3*u*u*t*segment[j]+3*u*t*t*segment[2+j]+t**3*segment[4+j]));
  }
 }
 return points;
}
const pair=p=>[p,p.map(([x,y])=>[-x,y]).reverse()];
const radial=(p,n)=>Array.from({length:n},(_,i)=>{
 const a=i*2*Math.PI/n,c=Math.cos(a),s=Math.sin(a);
 return p.map(([x,y])=>[x*c-y*s,x*s+y*c]);
});
const jewel=(x,y)=>[[0,-y],[x,0],[0,y],[-x,0]];
const designs={
 tide(t,b){
  const bend=82+32*t,step=47+b*6;
  return [-1,0,1].map(i=>{
   const w=i?85:106,y=i*step;
   return contour([-w,y+17],[0,y-bend,10,y+52,w,y-23],
    [20,y+89,0,y-18,-w,y+17]);
  });
 },
 flame(t,b){
  const h=94+18*t,w=74+10*b;
  return [contour([8,-h],[24,-25,-90,14,-23,91],[-136,21,-24,-39,8,-h]),
   contour([43,-68],[45,-8,-57,37,8,100],[-9,47,98,18,43,-68]),
   contour([w,-18],[109,36,64,80,27,90],[36,54,76,37,w,-18])];
 },
 iris(t,b){
  const n=7+Math.floor(t*2),w=22+5*b;
  return radial(contour([0,-109],[w,-84,w,-49,0,-28],[-w,-49,-w,-84,0,-109]),n);
 },
 prism(t,b){
  const w=83+13*t,y=20+10*b;
  return [[[0,-104],[w,-50],[0,2],[-w,-50]],
   ...pair([[7,14],[w,-36],[w,y],[7,96]])];
 },
 axis(t,b){
  const a=32+8*t,h=96+10*b;
  return [jewel(a,a),...pair([[-h,0],[-10,-h+5],[-10,-h+43],[40-h,0],[-10,h-43],[-10,h-5]])];
 },
 summit(t,b){
  const w=96+12*t,h=89+11*b;
  return [[[0,-h],[w,75],[w-35,75],[0,-h+60],[35-w,75],[-w,75]],
   [[0,-h+87],[w-51,75],[51-w,75]]];
 },
 vortex(t,b){
  const w=46+14*t,h=92+12*b;
  return radial(contour([0,-h],[w,-h,107,-50,89,12],[64,-33,17,-15,-9,-41],[-25,-57,-16,-81,0,-h]),3);
 },
 sprint(t,b){
  const lean=54+t*18,y=70+18*b;
  return [-1,0,1].map(i=>{
   const x=i*55,h=i?y*.72:y;
   return [[x-lean/2-22,h],[x+lean/2-11,-h],[x+lean/2+22,-h],[x-lean/2+11,h]];
  });
 },
 wing(t,b){
  const w=92+13*t,h=77+14*b;
  return [0,1,2].map(i=>{
   const x=-w+i*23,y=-h+i*51,r=w-i*22;
   return contour([x,y],[x+54,y+31,r-37,y+11,r,y-9],
    [r-33,y+49,x+48,y+72,x,y]);
  });
 },

 lotus(t,b){
  const w=30+t*12,h=98+b*16;
  return [contour([0,-h],[w,-52,w,1,0,45],[-w,1,-w,-52,0,-h]),
   ...pair(contour([96,-45-t*12],[86,18,53,55,4,66],[39,23,29,-24,96,-45-t*12]))];
 },
 pinwheel(t,b){
  const n=t>.5?6:5;
  return radial(contour([0,-106],[38+b*14,-78,34,-35,7,-15],[15,-55,-16,-62,0,-106]),n);
 },
 ascent(t,b){
  const w=94+10*t,h=94+10*b;
  return [contour([0,-h],[w,76],[w-34,76],[0,-30],[34-w,76],[-w,76]),
   contour([0,-4],[36,63],[0,42],[-36,63])];
 },
 plume(t,b){
  const y=-78-b*18,w=92+t*15;
  return [...pair(contour([w,y],[w,0,30,4,6,79],[1,-10,49,-29,w,y])),
   ...pair(contour([w,3],[87,55,42,66,21,76],[36,39,61,22,w,3]))];
 },
 crescent(t,b){
  const x=18+18*t;
  return [contour([x,-94],[-111,-104,-111,104,x,94],[-54,62,-54,-62,x,-94]),
   contour([34,-66],[42,-20,53,-9,91,0],[53,9,42,20,34,66],[26,20,15,9,-19,0],[15,-9,26,-20,34,-66]).map(([a,y])=>[a,y*(.84+.16*b)])];
 },
 compass(t,b){
  return [jewel(28+t*7,28+t*7),...radial([[0,-108],[27+b*5,-39],[0,-56],[-27-b*5,-39]],4)];
 }
};
const classic=['lotus','pinwheel','ascent','plume','crescent','compass'];
const families={
 fluid:['tide','flame','iris','lotus','plume','crescent'],
 geometric:['prism','axis','summit','compass','ascent','sprint'],
 dynamic:['vortex','sprint','wing','pinwheel','flame','plume']
};
const defaults=[...classic,'tide','prism','vortex','iris','axis','wing'];
// Keep the first requests on theme and avoid recycling families in a 12-slot gallery.
const orders=Object.fromEntries(Object.entries(families).map(([key,first])=>
 [key,[...new Set([...first,...defaults,...Object.keys(designs)])].slice(0,12)]));
export function artisticSymbol(seed,index,style){
 const names=Object.hasOwn(orders,style)?orders[style]:defaults;
 const rng=random(seed),name=names[index%names.length];
 const paths=designs[name](rng(),rng());
 const stretch=.91+.18*rng();
 return {direction:'synthesis-art-'+name,paths:paths.map(r=>r.map(([x,y])=>[x*stretch,y]))};
}
