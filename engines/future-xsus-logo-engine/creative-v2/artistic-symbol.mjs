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
const names=Object.keys(designs);
export function artisticSymbol(seed,index){
 const rng=random(seed),name=names[index%names.length];
 const paths=designs[name](rng(),rng());
 const stretch=.91+.18*rng();
 return {direction:'synthesis-art-'+name,paths:paths.map(r=>r.map(([x,y])=>[x*stretch,y]))};
}
