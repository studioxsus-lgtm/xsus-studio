import {renderGraphic} from './scene.mjs';
import {verifyGraphic} from './verification.mjs';
import {pixelQuality} from './pixel-quality.mjs';
export function refineComposition(document,{locked=false}={}){
 const evaluate=d=>{const svg=renderGraphic(d),geometry=verifyGraphic(d),pixel=pixelQuality(svg);return {document:d,svg,geometry,pixel};};
 const original=evaluate(document);let best=original,attempts=0;
 const penalty=q=>q.pixel.centerOffset+q.pixel.edgeInk/Math.max(1,q.pixel.width*q.pixel.height)*4;
 if(!locked&&original.pixel.acceptable&&(original.pixel.centerOffset>.12||original.pixel.edgeInk>0)){
 const b=original.geometry.bounds;
 const left=Math.min(...b.map(x=>x.xmin)),right=Math.max(...b.map(x=>x.xmax)),top=Math.min(...b.map(x=>x.ymin)),bottom=Math.max(...b.map(x=>x.ymax));
 const dx=document.width/2-(left+right)/2,dy=document.height/2-(top+bottom)/2;
 for(const factor of [.5,1]){
  attempts++;const d=structuredClone(document),x=dx*factor,y=dy*factor;
  for(const l of d.layers){for(const key of ['commands','outline'])if(l[key])l[key]=l[key].map(([op,...v])=>[op,...v.map((n,i)=>Math.round((n+(i%2?y:x))*100)/100)]);if(l.type==='text'){l.x+=x;l.y+=y;}}
  try{const candidate=evaluate(d);if(candidate.pixel.acceptable&&candidate.geometry.heuristics.review.every(w=>original.geometry.heuristics.review.includes(w))&&penalty(candidate)+.005<penalty(best))best=candidate;}catch(e){if(!(e instanceof RangeError))throw e;}
 }
 }
 if(!locked&&document.creative?.conceptDomain&&best.pixel.acceptable&&best.pixel.centroid&&best.pixel.centerOffset>.045&&best.document.layers.every(l=>['path','text'].includes(l.type)&&!l.matrix&&!l.transform&&!l.gradient&&['commands','outline'].every(k=>!l[k]||l[k].every(c=>['M','L','Q','C','Z'].includes(c[0]))))){
 const source=best.document,centroid=best.pixel.centroid;
 const dx=Math.max(-source.width*.08,Math.min(source.width*.08,(.5-centroid.x)*source.width)),dy=Math.max(-source.height*.08,Math.min(source.height*.08,(.5-centroid.y)*source.height));
 for(const factor of [.5,1]){
 attempts++;const d=structuredClone(source),x=dx*factor,y=dy*factor;
 for(const l of d.layers){for(const k of ['commands','outline'])if(l[k])l[k]=l[k].map(([op,...v])=>[op,...v.map((n,i)=>Math.round((n+(i%2?y:x))*100)/100)]);if(l.type==='text'){l.x+=x;l.y+=y;}}
 try{const candidate=evaluate(d);if(candidate.pixel.acceptable&&candidate.pixel.edgeInk<=best.pixel.edgeInk&&candidate.geometry.heuristics.review.every(w=>original.geometry.heuristics.review.includes(w))&&penalty(candidate)+.005<penalty(best))best=candidate;}catch(e){if(!(e instanceof RangeError))throw e;}
 }
 }
 if(!locked&&document.creative?.conceptDomain&&best.pixel.acceptable&&best.pixel.edgeInk>0&&best.document.layers.every(l=>['path','text'].includes(l.type)&&!l.matrix&&!l.transform&&!l.gradient&&!l.strokeWidth&&(!l.commands||l.commands.every(c=>['M','L','Q','C','Z'].includes(c[0])))&&(!l.outline||l.outline.every(c=>['M','L','Q','C','Z'].includes(c[0]))))){
 const source=best.document;
 for(const scale of [.96,.92,.88]){
 attempts++;const d=structuredClone(source),cx=d.width/2,cy=d.height/2;
 const x=n=>Math.round((cx+(n-cx)*scale)*100)/100,y=n=>Math.round((cy+(n-cy)*scale)*100)/100;
 for(const l of d.layers){
 for(const key of ['commands','outline'])if(l[key])l[key]=l[key].map(([op,...v])=>[op,...v.map((n,i)=>i%2?y(n):x(n))]);
 if(l.type==='text'){l.x=x(l.x);l.y=y(l.y);l.fontSize*=scale;if(Number.isFinite(l.advance))l.advance*=scale;}
 }
 try{const candidate=evaluate(d);if(candidate.pixel.acceptable&&candidate.pixel.edgeInk<best.pixel.edgeInk&&candidate.geometry.heuristics.review.every(w=>original.geometry.heuristics.review.includes(w))&&penalty(candidate)<penalty(best))best=candidate;}catch(e){if(!(e instanceof RangeError))throw e;}
 }
 }
 return {...best,refinement:{attempts,accepted:best!==original,before:original.pixel.centerOffset,after:best.pixel.centerOffset,edgeBefore:original.pixel.edgeInk,edgeAfter:best.pixel.edgeInk}};
}
