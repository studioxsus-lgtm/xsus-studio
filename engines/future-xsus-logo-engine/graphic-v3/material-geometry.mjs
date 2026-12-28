import {combine,area,transform} from '../creative-v2/contours.mjs';

const round=n=>Math.round(n*100)/100;
const move=(rings,dx,dy)=>transform(rings,(x,y)=>[x+dx,y+dy]);
const vector=(angle,length)=>[Math.cos(angle*Math.PI/180)*length,Math.sin(angle*Math.PI/180)*length];
function piece(id,paths,fill,opacity=1){
 if(!paths.length||paths.length+paths.flat().length>4096)return null;
 const commands=paths.flatMap(r=>[...r.map(([x,y],i)=>[i?'L':'M',round(x),round(y)]),['Z']]);
 return {id,type:'path',commands,fill,opacity};
}
export function mix(hex,t){
 return '#'+hex.slice(1).match(/../g).map(pair=>{
  const c=parseInt(pair,16);
  return Math.round(c*(1-Math.abs(t))+(t>0?255*t:0)).toString(16).padStart(2,'0');
 }).join('');
}
function ramp(color,angle,values){
 return {kind:'linear',angle:angle%360,stops:values.map(([at,t])=>({at,color:mix(color,t),opacity:1}))};
}
// Subtract a translated copy of the ink to keep the highlights inside the
// outer edge and along the opposite side of every counter.
export function bevel(source,i,color,angle,unit){
 if(unit<=0||source.length>128||source.flat().length>1800)return [];
 const details=[];
 for(const [j,[distance,t,opacity]] of [[3.4,.74,.56],[-3.4,-.92,.52],[1.1,.98,.89],[-1,-.97,.64]].entries()){
  const [dx,dy]=vector(angle,distance*unit);
  const strip=combine(source,move(source,dx,dy),'cut');
  const edge=piece('fx-'+i+'-'+(20+j),strip,mix(color,t),opacity);
  if(edge)details.push(edge);
 }
 return details;
}

// Jewel table, triangular crown and outer girdle. Clip each facet against
// the actual silhouette so holes and disconnected letters stay transparent.
export function gemCuts(source,b,i,color,angle){
 const w=b.maxX-b.minX,h=b.maxY-b.minY,ink=area(source);
 const cx=b.minX+w*.47,cy=b.minY+h*.46;
 const outer=[[0,0],[.45,0],[1,0],[1,.46],[1,1],[.55,1],[0,1],[0,.54]]
  .map(([u,v])=>[b.minX+u*w,b.minY+v*h]);
 const inner=outer.map(([x,y],k)=>{
  const t=k%2?.54:.38;
  return [cx+(x-cx)*t,cy+(y-cy)*t];
 });
 const details=[];
 function emit(mask,n,dir,shade){
  const paths=combine(source,[mask],'intersect');
  if(!paths.length||area(paths)<.001*ink)return;
  const facet=piece('facet-'+i+'-'+n,paths,color,.86);
  if(!facet)return;
  facet.gradient=ramp(color,angle+dir,[[0,Math.min(.99,shade+.48)],[.55,shade],[1,Math.max(-.9,shade-.4)]]);
  details.push(facet);
 }
 for(let k=0;k<8;k++){
  const j=(k+1)%8,dir=k*45;
  const tone=Math.cos((dir-angle)*Math.PI/180)*.27;
  emit([outer[k],outer[j],inner[k]],2*k,dir,tone-.09);
  emit([inner[k],outer[j],inner[j]],2*k+1,dir+125,.29-tone);
 }
 emit(inner,16,30,.08);
 return details;
}

// Sweep silhouette edges along a fixed projection. The normal of each
// wall determines its shade. The original front path hides internal walls.
export function extrusion(source,i,color,angle,unit,light={ray:angle,power:.76}){
 if(unit<=0||source.flat().length>740)return [];
 const [dx,dy]=vector(angle,15*unit);
 const cap=piece('fx-'+i+'-0',move(source,dx,dy),mix(color,-.68));
 if(!cap)return [];
 const bins=Array.from({length:7},()=>[]);
 for(const ring of source)for(const [k,p] of ring.entries()){
  const q=ring[(k+1)%ring.length],x=q[0]-p[0],y=q[1]-p[1];
  const cross=x*dy-y*dx;
  if(Math.abs(cross)<.001)continue;
  const shade=Math.round(3+3*(x*dx+y*dy)*Math.sign(cross)/(Math.hypot(x,y)*Math.hypot(dx,dy)));
  const quad=[p,q,[q[0]+dx,q[1]+dy],[p[0]+dx,p[1]+dy]];
  bins[shade].push(cross<0?quad.reverse():quad);
 }
 // Each bin represents a range of projected surface normals. Keep wall
 // geometry fixed when only the light moves.
 const walls=[cap];
 const delta=(light.ray-angle)*Math.PI/180;
 for(const [k,quads] of bins.entries()){
  if(!quads.length)continue;
  const lateral=(k-3)/3;
  const facing=Math.sqrt(Math.max(0,1-lateral*lateral));
  const diffuse=Math.max(0,-facing*Math.cos(delta)+lateral*Math.sin(delta));
  const tone=-.78+.16*lateral+light.power*.79*diffuse;
  const wall=piece('fx-'+i+'-'+(k+1),quads,mix(color,tone));
  if(!wall)return [];
  wall.gradient=ramp(color,light.ray,[[0,tone-.04],[.18,tone+.18],[.48,tone+.05],[.91,Math.max(-.99,tone-.17)],[1,tone+.14]]);
  wall.stroke=wall.fill;wall.strokeWidth=.42*unit;
  walls.push(wall);
 }
 return walls;
}
