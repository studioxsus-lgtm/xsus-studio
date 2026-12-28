import {area,combine,flatten,integerPaths} from '../creative-v2/contours.mjs';
import {contourEvidence} from '../creative-v2/artistic-geometry.mjs';
import C from 'clipper-lib';

const organic=new Set(['lotus','pinwheel','plume','crescent','tide','flame','iris','vortex','wing'].map(k=>'synthesis-art-'+k));
const delta=(a,b)=>[b[0]-a[0],b[1]-a[1]];
const unit=v=>v.map(x=>x/(Math.hypot(...v)||1));
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
const offset=(p,u,d)=>p.map((x,k)=>x+u[k]*d);

// Distance-weighted tangents avoid kinks where polygon cleanup left uneven chords.
// A broken tangent at a cusp keeps petal tips sharp on both sides.
function spline(r,scale){
 const n=r.length,edges=r.map((p,i)=>delta(p,r[(i+1)%n]));
 const lengths=edges.map(e=>Math.hypot(...e)),dirs=edges.map(unit);
 const tangents=dirs.map((v,i)=>{
  const j=(i+n-1)%n,u=dirs[j];
  if(dot(u,v)<.76)return null;
  return unit(u.map((x,k)=>x*lengths[i]+v[k]*lengths[j]));
 });
 const out=[['M',...r[0]]];
 for(let i=0;i<n;i++){
  const j=(i+1)%n,p=r[i],q=r[j],v=dirs[i];
  const a=tangents[i],b=tangents[j];
  if(!a&&!b){if(j)out.push(['L',...q]);continue}
  const start=a??unit(v.map((x,k)=>2*dot(v,b)*x-b[k]));
  const end=b??unit(v.map((x,k)=>2*dot(v,a)*x-a[k]));
  const h=lengths[i]*scale/3;
  out.push(['C',...offset(p,start,h),...offset(q,end,-h),...q]);
 }
 return [...out,['Z']];
}

// Measure without CleanPolygon, which would discard closely spaced curve samples.
function difference(a,b,operation=C.ClipType.ctXor){
 const clip=new C.Clipper(),out=[];
 clip.AddPaths(integerPaths(a),C.PolyType.ptSubject,true);
 clip.AddPaths(integerPaths(b),C.PolyType.ptClip,true);
 clip.Execute(operation,out,C.PolyFillType.pftNonZero,C.PolyFillType.pftNonZero);
 return Math.abs(out.reduce((s,p)=>s+C.Clipper.Area(p),0))/4096;
}
function topology(rings){
 const {components,holes}=contourEvidence(rings);
 return components+':'+holes;
}
export function precisionCurves(layers,architecture){
 if(!organic.has(architecture)||!layers.length||layers.length>2)return null;
 if(layers.some(l=>l.commands.length>512||l.commands.at(-1)?.[0]!=='Z'||
  l.commands.some(c=>!['M','L','Z'].includes(c[0]))))return null;
 const rings=layers.map(l=>flatten(l.commands));
 if(rings.some(r=>!area(r)||r.some(p=>p.length<4)))return null;
 const original=rings.flat(),shape=topology(original);
 // Do not bend shared ink boundaries independently.
 if(layers.length===2&&combine(original).length!==original.length)return null;
 // Limit the changed area separately for each ink. A narrow accent should
 // not force a broad exterior curve to use the same short handles.
 const curves=[],sampled=[];
 for(const raw of rings){
  const limit=area(raw)*.015,expected=topology(raw);
  let chosen;
  for(const scale of [1,.8,.6,.45,.3,.2]){
   const commands=raw.flatMap(r=>spline(r,scale));
   if(commands.length>512)return null;
   const candidate=flatten(commands);
   if(candidate.flat().length>4096)return null;
   if(difference(raw,candidate)>limit||topology(candidate)!==expected)continue;
   chosen=commands;
   sampled.push(candidate);
   break;
  }
  if(!chosen)return null;
  curves.push(chosen);
 }
 if(sampled.flat(2).length>4096||topology(sampled.flat())!==shape)return null;
 if(sampled.length===2&&difference(...sampled,C.ClipType.ctIntersection)>0)return null;
 return curves;
}
