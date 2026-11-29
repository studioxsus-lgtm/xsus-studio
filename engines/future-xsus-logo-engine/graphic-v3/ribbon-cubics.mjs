import {flatten,combine,area,similarity} from '../creative-v2/contours.mjs';
import {contourEvidence} from '../creative-v2/artistic-geometry.mjs';
// Smooth only gentle turns; preserve hard endpoints and shared straight color seams.
export function ribbonCubics(commands,locked=()=>false,tensions=[1/6,1/12,1/24]){
 if(commands.some(c=>!['M','L','Z'].includes(c[0])))return commands;
 const rings=flatten(commands),base=combine(rings),ink=area(base);if(!ink)return commands;
 const topology=contourEvidence(base);
 for(const tension of tensions){
 const out=[];
 for(const r of rings){
 const smooth=i=>{const a=r[(i+r.length-1)%r.length],b=r[i],c=r[(i+1)%r.length],u=[b[0]-a[0],b[1]-a[1]],v=[c[0]-b[0],c[1]-b[1]],m=Math.hypot(...u),n=Math.hypot(...v);return m>0&&n>0&&Math.max(m,n)/Math.min(m,n)<4&&(u[0]*v[0]+u[1]*v[1])/(m*n)>.85;};
 out.push(['M',...r[0]]);
 for(let i=0;i<r.length;i++){
 const j=(i+1)%r.length,a=r[(i+r.length-1)%r.length],b=r[i],c=r[j],d=r[(j+1)%r.length];
 if(locked(b,c)||!smooth(i)||!smooth(j)){out.push(['L',...c]);continue;}
 const h=Math.hypot(c[0]-b[0],c[1]-b[1]),control=(p,q,z)=>{const v=q.map((x,k)=>x-z[k]),n=Math.hypot(...v)||1;return p.map((x,k)=>x+v[k]/n*h*tension*2);};
 const u=control(b,c,a),v=control(c,b,d);
 // Blend tangent controls toward the exact straight cubic as tension decreases.
 const blend=(p,q,t)=>p.map((x,k)=>x+(q[k]-x)*t);
 out.push(['C',...blend(blend(b,c,1/3),u,tension*6),...blend(blend(c,b,1/3),v,tension*6),...c]);
 }out.push(['Z']);
 }
 if(out.length>512||!out.some(c=>c[0]==='C'))return commands;
 const sampled=flatten(out);if(sampled.flat().length>4096)continue;
 const next=combine(sampled),e=contourEvidence(next);
 if(e.components===topology.components&&e.holes===topology.holes&&similarity(base,next)>=.995&&Math.abs(area(next)/ink-1)<=.005)return out;
 }
 return commands;
}
