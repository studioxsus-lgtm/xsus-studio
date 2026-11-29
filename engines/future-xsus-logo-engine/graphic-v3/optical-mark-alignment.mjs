import {flatten,box} from '../creative-v2/contours.mjs';
export function opticalMarkAlignment(layers,width,height,{locked=false,layout}={}){
 if(locked||!['central','vertical','emblem','radial'].includes(layout))return layers;
 const marks=layers.filter(l=>l.type==='path'),text=layers.find(l=>l.id==='brand-name');
 if(!marks.length||!text?.outline?.length||marks.some(l=>l.matrix||l.transform||l.gradient||l.strokeWidth||!l.commands?.every(c=>['M','L','Q','C','Z'].includes(c[0]))))return layers;
 const rings=marks.flatMap(l=>flatten(l.commands)),b=box(rings),t=box(flatten(text.outline));
 const weight=fill=>{if(!/^#[0-9a-f]{6}$/i.test(fill??''))return 1;const rgb=[1,3,5].map(i=>parseInt(fill.slice(i,i+2),16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return .65+.35*(1-(.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]));};
 let mass=0,moment=0;
 for(const l of marks)for(const r of flatten(l.commands))for(let i=0;i<r.length;i++){const a=r[i],z=r[(i+1)%r.length],cross=(a[0]*z[1]-z[0]*a[1])*weight(l.fill);mass+=cross;moment+=(a[0]+z[0])*cross;}
 if(Math.abs(mass)<1e-6)return layers;
 const cx=moment/(3*mass),target=(t.minX+t.maxX)/2;
 if(!Number.isFinite(cx)||cx<b.minX||cx>b.maxX)return layers;
 const dx=Math.max(-width*.035,Math.min(width*.035,target-cx));
 if(Math.abs(dx)<width*.005||b.minX+dx<width*.04||b.maxX+dx>width*.96)return layers;
 return layers.map(l=>!marks.includes(l)?l:{...l,commands:l.commands.map(([op,...v])=>[op,...v.map((n,i)=>i%2?n:Math.round((n+dx)*100)/100)])});
}
