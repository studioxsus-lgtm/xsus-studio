import {flatten,combine,area,similarity} from '../creative-v2/contours.mjs';
import {contourEvidence} from '../creative-v2/artistic-geometry.mjs';
import {ribbonCubics} from './ribbon-cubics.mjs';
export function sharedRibbonCubics(layers){
 const original=layers.map(l=>l.commands);
 if(layers.length!==2||layers.some(l=>l.strokeWidth||l.matrix||l.transform||l.gradient||l.commands.some(c=>!['M','L','Z'].includes(c[0]))))return original;
 const rings=original.map(flatten),base=combine(...rings),ink=area(base);if(!ink)return original;
 const on=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],n=dx*dx+dy*dy;if(!n)return false;const t=((p[0]-a[0])*dx+(p[1]-a[1])*dy)/n;return t>=-.0001&&t<=1.0001&&Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy)<.04;};
 for(const tension of [1/6,1/12,1/24,1/48,1/96]){
 const next=original.map((cmd,i)=>ribbonCubics(cmd,(a,b)=>rings[1-i].some(r=>r.some((p,j)=>on(a,p,r[(j+1)%r.length])||on(b,p,r[(j+1)%r.length]))),[tension]));
 const sampled=next.map(flatten);if(sampled.flat(2).length>4096)continue;
 const union=combine(...sampled),before=contourEvidence(base),after=contourEvidence(union);
 const overlap=area(combine(sampled[0],sampled[1],'intersect'));
 if(overlap>area(combine(rings[0],rings[1],'intersect'))+ink*.0005||similarity(base,union)<.995||before.components!==after.components||before.holes!==after.holes)continue;
 if(next.flat().some(c=>c[0]==='C'))return next;
 }
 // Dense seven-point sampling of every cubic can trigger polygon cleanup
 // loss. Try sparse exterior reconstruction and validate the actual union.
 const before=contourEvidence(base),originalOverlap=area(combine(rings[0],rings[1],'intersect'));
 const valid=next=>{
 const sampled=next.map(flatten),union=combine(...sampled),after=contourEvidence(union);
 return before.components===after.components&&before.holes===after.holes&&similarity(base,union)>=.995&&area(combine(sampled[0],sampled[1],'intersect'))<=originalOverlap+ink*.0005;
 };
 const next=structuredClone(original);
 for(let i=0;i<2;i++){
 let accepted=0;
 for(let j=2;j<original[i].length-1&&accepted<8;j++){
 const a=original[i][j-1],b=original[i][j],c=original[i][j+1],z=original[i][j-2];
 if(![a,b,c,z].every(v=>['M','L'].includes(v[0])))continue;
 const A=a.slice(1),B=b.slice(1),C=c.slice(1),Z=z.slice(1);
 if(rings[1-i].some(r=>r.some((p,k)=>on(A,p,r[(k+1)%r.length])||on(B,p,r[(k+1)%r.length]))))continue;
 const u=B.map((x,k)=>x-A[k]),v=C.map((x,k)=>x-B[k]),w=A.map((x,k)=>x-Z[k]);
 const h=Math.hypot(...u),dot=(x,y)=>(x[0]*y[0]+x[1]*y[1])/(Math.hypot(...x)*Math.hypot(...y));
 if(!h||dot(u,v)<.85||dot(u,w)<.85)continue;
 const tangent=(p,q)=>{const n=Math.hypot(...q)||1;return p.map((x,k)=>x+q[k]/n*h/3);};
 next[i][j]=['C',...tangent(A,B.map((x,k)=>x-Z[k])),...tangent(B,A.map((x,k)=>x-C[k])),...B];
 if(valid(next))accepted++;else next[i][j]=b;
 }
 }
 if(next.flat().some(c=>c[0]==='C')&&valid(next))return next;
 return original;
}
