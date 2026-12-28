import {artisticSymbol} from './artistic-symbol.mjs';
import {combine,regular,line,transform} from './contours.mjs';
import {random} from './procedural.mjs';

const tau=2*Math.PI;
const polar=(r,a)=>[r*Math.cos(a),r*Math.sin(a)];
const curve=(n,point)=>Array.from({length:n},(_,i)=>point(i/n));
const rotate=(paths,a)=>transform(paths,(x,y)=>[x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)]);

// Each construction operates on closed polygons or expanded strokes, without icon assets.
const generators={
 eclipse({phase,bend,width}){
  const disc=[regular(80,94)];
  const crescent=combine(disc,[regular(64,92-width,30+bend*24,-16)],'cut');
  return rotate(combine(crescent,[regular(32,width*.68,32,0)]),phase);
 },
 fan({phase,bend,width}){
  const leaves=curve(5,t=>{
   const angle=(5*t-2)*(.48+bend*.16);
   return line([[0,62],[Math.sin(angle)*112,62-Math.cos(angle)*(138-20*Math.abs(5*t-2))]],width*.88);
  });
  return rotate(combine(leaves.flat()),phase*.25);
 },
 orbit({phase,bend,width}){
  const ellipse=transform([regular(64,104)],(x,y)=>[x,y*.42]);
  const hole=transform([regular(64,104-width)],(x,y)=>[x,y*.26]);
  const ring=combine(ellipse,hole,'cut');
  const angle=.47+bend*.33;
  return rotate(combine(rotate(ring,angle),rotate(ring,-angle)),phase*.5);
 },
 cascade({bend,width,phase}){
  const bands=curve(3,t=>{
   const y=114*t-38,tip=24*bend;
   return [[-88,y-width/2],[0,y+tip-width/2],[88,y-width/2],[88,y+width/2],[0,y+tip+width/2],[-88,y+width/2]];
  });
  return rotate(bands,phase*.24);
 },
 knot({phase,width,bend}){
  const track=curve(81,t=>{
   const a=t*tau*81/80;
   return [(42+8*bend)*Math.cos(a)-55*Math.cos(2*a),46*Math.sin(a)+55*Math.sin(2*a)];
  });
  return rotate(combine(line(track,width*.76)),phase);
 },
 gate({bend,width,phase}){
  const r=42+10*bend;
  const half=line([[-12,-78],[-80,-14],[-80,68],[-r,68],[-r,0],[-12,-26]],width*.72);
  return rotate(combine(half,transform(half,(x,y)=>[-x,-y])),phase*.32);
 },
 bloom({lobes,phase,bend}){
  const ring=curve(96,t=>{
   const a=t*tau,r=79+18*Math.cos(lobes*a)+bend*7*Math.sin(2*lobes*a);
   return polar(r,a+phase);
  });
  const eye=curve(72,t=>polar(33+7*Math.cos(lobes*t*tau),t*tau+phase+.22));
  return combine([ring],[eye],'cut');
 },
 turbine({lobes,phase,bend,width}){
  const blades=curve(lobes,t=>{
   const arc=curve(19,u=>polar(21+77*u,t*tau+phase+bend*u*u));
   return line(arc,width*.8);
  });
  return combine([regular(48,39),...blades.flat()],[regular(32,16)],'cut');
 },
 vault({width,bend,phase}){
  const arch=curve(37,t=>polar(73,Math.PI+t*Math.PI*37/36));
  const legs=line([[-73,71],...arch,[73,71]],width);
  const bridge=line([[-73,53],[0,-12-bend*16],[73,53]],width*.8);
  return rotate(combine(legs,bridge),phase*.25);
 },
 facets({lobes,phase,bend,width}){
  const n=lobes+1;
  const outer=regular(n,98,0,0,phase);
  const inner=regular(n,72-width*.55,9*bend,0,phase+.24);
  const mark=combine([outer],[inner],'cut');
  return combine(combine(mark,line([outer[0],[0,0],outer[Math.floor(n/2)]],width*.66)),[outer],'intersect');
 },
 tide({bend,phase,width}){
  const ribbon=curve(51,t=>{
   const x=t*2*51/50-1;
   return [80*x,34*Math.sin(Math.PI*x+phase)+bend*16*x];
  });
  const lower=ribbon.map(([x,y])=>[x,y+56]);
  return combine(line(ribbon,width),line(lower,width*.74));
 },
 fold({width,bend,phase}){
  const peak=12+24*bend;
  const path=[[-86,66],[-peak,-72],[78,66],[-16,66],[peak,-16],[86,-16]];
  return rotate(combine(line(path,width)),phase*.22);
 }
};
const orders={
 soft:['bloom','tide','turbine','vault','fold','facets'],
 sharp:['facets','fold','turbine','vault','tide','bloom'],
 balanced:['vault','bloom','fold','turbine','facets','tide']
};
export function synthesizeSymbol(intent,domain,seed,index){
 const rng=random(seed);
 const style=intent.traits.style[0];
 if(!intent.negative&&(intent.artisticSymbol||intent.artStyle))return artisticSymbol(seed,index,intent.artStyle);
 if(!intent.negative&&(style==="luxury"||intent.traits.audience.includes("premium"))&&index%12<6)return artisticSymbol(seed,index);
 const soft=style==='rounded'||intent.traits.mood.includes('calm');
 const sharp=style==='angular'||style==='futuristic';
 const order=soft?orders.soft:sharp?orders.sharp:
  ['environment','health','fashion'].includes(domain)?orders.soft:
  ['technology','finance'].includes(domain)?orders.sharp:orders.balanced;
 const sequence=[...order,'eclipse','fan','orbit','cascade','knot','gate'];
 const kind=sequence[index%sequence.length];
 const params={
  lobes:3+Math.floor(rng()*3)+(intent.complexity===3?1:0),
  phase:(rng()-.5)*1.3,
  bend:.35+rng()*.64,
  width:24+12*rng()+(intent.complexity===1?4:0)
 };
 return {direction:'synthesis-'+kind,paths:generators[kind](params)};
}
