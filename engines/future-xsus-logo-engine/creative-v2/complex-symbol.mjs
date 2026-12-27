import {combine,regular,line,transform} from './contours.mjs';
import {random} from './procedural.mjs';

const tau=Math.PI*2;
const polar=(r,a)=>[r*Math.cos(a),r*Math.sin(a)];
const cycle=(n,fn)=>Array.from({length:n},(_,i)=>fn(i*tau/n));
const rotate=(paths,a)=>transform(paths,(x,y)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)]);
const repeat=(paths,n)=>combine(cycle(n,a=>rotate(paths,a)).flat());
const cut=(a,b)=>combine(a,b,'cut');
const ring=(n,r,w,a=0)=>cut([regular(n,r,0,0,a)],[regular(n,r-w,0,0,a)]);
const upper=[[[-200,-200],[200,-200],[200,0],[-200,0]]];

// Use clearance around the upper strand at each crossing. The voids are
// part of the silhouette, so they also work on transparent backgrounds.
function links({tilt,width,connected},n,angle){
 const offset=n===4?36:34;
 const band=(x,pad)=>transform(ring(n,62+pad,width+2*pad,angle),(u,v)=>[u+x,v]);
 const left=band(-offset,0),right=band(offset,0);
 if(connected)return rotate(combine(left,right),tilt);
 const leftGap=combine(band(-offset,7),upper,'intersect');
 const rightGap=cut(band(offset,7),upper);
 return rotate(combine(cut(left,rightGap),cut(right,leftGap)),tilt);
}
function whorl({width,turn,connected},n){
 // Each blade passes below its clockwise neighbour.
 const blade=pad=>transform(ring(48,52+pad,width+2*pad),(x,y)=>[x+54,y*.8]);
 const strand=connected?blade(0):cut(blade(0),rotate(blade(6),tau/n));
 return rotate(repeat(strand,n),turn);
}
function rosette({turn,width},n){
 const contour=(r,phase)=>cycle(96,a=>polar(r+12*Math.cos(n*a+phase),a+turn));
 const band=cut([contour(84,0)],[contour(84-width,0)]);
 return combine(band,cut([contour(46,Math.PI)],[regular(36,16)]));
}
function compass({turn,width},n){
 const point=[[ [0,-102],[41,-38],[0,-14],[-41,-38] ]];
 const hole=[[ [0,-102+width*1.6],[15,-43],[0,-34],[-15,-43] ]];
 return rotate(repeat(cut(point,hole),n),turn);
}
function lantern({turn,width}){
 const frame=ring(6,104,width,-Math.PI/2);
 const rib=line([[0,0],[0,92]],width*.8);
 return rotate(combine(frame,repeat(rib,3)),turn*.36);
}
function plumes({turn,width,connected}){
 if(connected)return rotate(combine(ring(4,100,width),ring(4,85,width,Math.PI/4)),turn);
 const bars=Array.from({length:3},(_,i)=>{
  const x=98-i*17,y=i*(width+12)-16;
  return [[[7,y],[x,y-50],[x-10,y-50+width],[7,y+width]]];
 });
 const side=combine(bars.flat());
 return rotate(combine(side,transform(side,(x,y)=>[-x,y])),turn*.12);
}
function braid({turn,width,connected}){
 const ribbons=Array.from({length:3},(_,i)=>{
  const trace=Array.from({length:49},(_,j)=>{
   const a=j/48;
   return [198*a-99,44*Math.sin(tau*a+tau*i/3+turn*.08)];
  });
  return pad=>line(trace,width*.8+pad);
 });
 if(connected)return combine(ribbons.flatMap(stroke=>stroke(0)));
 return combine(ribbons.flatMap((stroke,i)=>cut(stroke(0),ribbons[(i+1)%3](11))));
}
const patterns={
 chain:p=>links(p,64,0),diamond:p=>links(p,4,0),hex:p=>links(p,6,0),
 trefoil:p=>whorl(p,3),clover:p=>whorl(p,4),braid,
 lotus:p=>rosette(p,5),seal:p=>rosette(p,8),
 compass:p=>compass(p,4),prism:p=>compass(p,5),lantern,plumes
};
export function complexSymbol(intent,domain,seed,index){
 const rng=random(seed);
 const sharp=intent.traits.style.includes('angular')||domain==='technology'||domain==='finance';
 const first=sharp?['hex','diamond','braid','chain','trefoil','clover']:['trefoil','chain','braid','clover','hex','diamond'];
 const order=[...first,'lotus','compass','lantern','seal','plumes','prism'];
 const kind=order[index%order.length];
 const params={connected:intent.negative||intent.avoidFragments,width:17+4*rng(),turn:(rng()-.5)*.8,tilt:(rng()-.5)*1.5};
 return {direction:'complex-'+kind,paths:patterns[kind](params)};
}
