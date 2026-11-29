import {area,box,combine,similarity} from './contours.mjs';
import {geometricHarmony} from './geometric-harmony.mjs';
const signed=r=>r.reduce((s,p,i)=>{const q=r[(i+1)%r.length];return s+p[0]*q[1]-q[0]*p[1]},0)/2;
export function contourEvidence(paths){
 const rings=combine(paths),ink=area(rings);
 if(!ink)return {components:0,holes:0,holeRatio:0,fragmentRatio:0};
 const largest=rings.reduce((a,b)=>area([a])>=area([b])?a:b),sign=Math.sign(signed(largest));
 const solids=rings.filter(r=>Math.sign(signed(r))===sign),holes=rings.filter(r=>Math.sign(signed(r))!==sign);
 const gross=solids.reduce((s,r)=>s+area([r]),0);
 return {components:solids.length,holes:holes.length,holeRatio:holes.reduce((s,r)=>s+area([r]),0)/gross,fragmentRatio:1-area([largest])/gross};
}
export function artisticGeometry(paths){
 const base=combine(paths),ink=area(base);if(!ink)return paths;
 const before=contourEvidence(base),q=geometricHarmony(base);
 const b=box(base),span=Math.min(b.maxX-b.minX,b.maxY-b.minY);
 // Small bevels on acute corners only; retain topology and silhouette.
 const candidate=combine(base.map(r=>r.flatMap((p,i)=>{
 const a=r[(i+r.length-1)%r.length],z=r[(i+1)%r.length],u=[a[0]-p[0],a[1]-p[1]],v=[z[0]-p[0],z[1]-p[1]],m=Math.hypot(...u),n=Math.hypot(...v);
 if(Math.min(m,n)<span*.12|| (u[0]*v[0]+u[1]*v[1])/(m*n)<.45)return [p];
 const d=Math.min(span*.012,m*.08,n*.08);
 return [[p[0]+u[0]*d/m,p[1]+u[1]*d/m],[p[0]+v[0]*d/n,p[1]+v[1]*d/n]];
 })));
 const after=contourEvidence(candidate),h=geometricHarmony(candidate);
 return candidate.length&&after.components===before.components&&after.holes===before.holes&&h.acceptable&&h.score>=q.score-.02&&similarity(base,candidate)>=.985?candidate:paths;
}
export function premiumContourReview(paths,{avoidFragments=false,negative=false}={}){
 const evidence=contourEvidence(paths),reasons=[];
 if(!evidence.components)reasons.push('empty_contour');
 if(avoidFragments&&evidence.components>1)reasons.push('disconnected_fragments');
 // Closed counters are measured separately; open negative spaces are not inferred.
 return {acceptable:!reasons.length,reasons,...evidence,negativeEvidence:negative?(evidence.holes?'closed_counter_present':'open_or_unverified'):'not_requested'};
}
