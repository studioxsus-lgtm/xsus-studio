import {flatten,combine,area,similarity} from '../creative-v2/contours.mjs';
import {contourEvidence} from '../creative-v2/artistic-geometry.mjs';
import {ribbonCubics} from './ribbon-cubics.mjs';
export function sharedRibbonCubics(layers){
 const original=layers.map(l=>l.commands);
 if(layers.length!==2||layers.some(l=>l.strokeWidth||l.matrix||l.transform||l.gradient||l.commands.some(c=>!['M','L','Z'].includes(c[0]))))return original;
 const rings=original.map(flatten),base=combine(...rings),ink=area(base);if(!ink)return original;
 const on=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],n=dx*dx+dy*dy;if(!n)return false;const t=((p[0]-a[0])*dx+(p[1]-a[1])*dy)/n;return t>=-.0001&&t<=1.0001&&Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy)<.04;};
 const next=original.map((cmd,i)=>ribbonCubics(cmd,(a,b)=>rings[1-i].some(r=>r.some((p,j)=>on(a,p,r[(j+1)%r.length])||on(b,p,r[(j+1)%r.length])))));
 const sampled=next.map(flatten);if(sampled.flat(2).length>4096)return original;
 const union=combine(...sampled),before=contourEvidence(base),after=contourEvidence(union);
 const overlap=area(combine(sampled[0],sampled[1],'intersect'));
 if(overlap>area(combine(rings[0],rings[1],'intersect'))+ink*.0005||similarity(base,union)<.995||before.components!==after.components||before.holes!==after.holes)return original;
 return next;
}
