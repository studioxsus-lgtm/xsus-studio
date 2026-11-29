import {box,flatten} from '../creative-v2/contours.mjs';
// Adjust only vertical premium lockups; preserve mark geometry and text size.
export function ribbonLockup(layers,width,height,{locked=false,layout}={}){
 if(locked||!['central','vertical'].includes(layout))return layers;
 const marks=layers.filter(l=>l.type==='path'),texts=layers.filter(l=>l.type==='text'),name=texts.find(l=>l.id==='brand-name');
 if(!marks.length||!name||texts.some(l=>!l.outline?.length||l.matrix||l.transform)||marks.some(l=>l.matrix||l.transform||l.strokeWidth))return layers;
 const a=box(marks.flatMap(l=>flatten(l.commands))),b=box(flatten(name.outline));
 if(b.minY<a.maxY||Math.min(a.maxX,b.maxX)<=Math.max(a.minX,b.minX))return layers;
 const target=Math.max(height*.035,Math.min(height*.085,(b.maxY-b.minY)*.65));
 const dy=target-(b.minY-a.maxY);
 if(Math.abs(dy)<height*.005||Math.abs(dy)>height*.08)return layers;
 if(texts.some(l=>{const q=box(flatten(l.outline));return q.minY+dy<height*.03||q.maxY+dy>height*.97;}))return layers;
 return layers.map(l=>l.type!=='text'?l:{...l,y:l.y+dy,outline:l.outline.map(([op,...v])=>[op,...v.map((n,i)=>i%2?n+dy:n)])});
}
