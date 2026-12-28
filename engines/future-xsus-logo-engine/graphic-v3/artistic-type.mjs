import {instructions,clauses} from '../creative-v2/brief-language.mjs';
import {brandGeometry} from '../creative-v2/brand-geometry.mjs';
import {flatten,box} from '../creative-v2/contours.mjs';
import {faces} from './font-files.mjs';

export function artisticTypeRequest(prompt,name){
 const {wanted}=clauses(instructions(prompt,name));
 const text=wanted.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 return /\b(?:(?:custom |bespoke )?artistic (?:typography|lettering|wordmark|letterforms?)|(?:typographie|lettrage) artistique|(?:tipografi|shkronja) artistike|(?:tipografi|shkronja) elegante|elegant (?:typography|lettering)|typographie elegante)\b/.test(text);
}

const styles=[
 ['atelier','bodoni-moda','serif',.96,0,9],
 ['arc','outfit','sans-serif',1.04,0,10],
 ['italic','dm-serif-display','serif',.91,.20,6]
];
const polygon=points=>[...points.map((p,i)=>[i?'L':'M',...p]),['Z']];
// Alternate caps on a 100-unit grid. Narrow crossbars, a continuous U and
// an extended R leg share the same stroke proportions throughout a name.
function alternate(c,waist){
 switch(c){
 case 'É':case 'È':case 'Ê':case 'Ë':{
  const accent={
   'É':[[25,-111],[38,-132],[55,-132],[35,-111]],
   'È':[[11,-132],[28,-132],[41,-111],[31,-111]],
   'Ê':[[10,-111],[27,-131],[39,-131],[56,-111],[43,-111],[33,-121],[23,-111]]
  };
  const dots=[20,46].flatMap(x=>polygon([[x-7,-114],[x-7,-128],[x+7,-128],[x+7,-114]]));
  return [...alternate('E',waist),...(c==='Ë'?dots:polygon(accent[c]))];
 }
 case 'A':return polygon([[0,0],[39,-100],[49,-100],[88,0],[74,0],[44,-81],[13,0]]);
 case 'V':return polygon([[0,-100],[14,-100],[44,-19],[75,-100],[88,-100],[49,0],[39,0]]);
 case 'U':return [['M',0,-100],['L',13,-100],['L',13,-38],['C',13,-1,67,-1,67,-38],['L',67,-100],['L',80,-100],['L',80,-38],['C',80,15,0,15,0,-38],['Z']];
 case 'R':return [['M',0,0],['L',0,-100],['L',40,-100],['C',82,-100,85,-46,50,-40],['L',80,0],['L',63,0],['L',26,-50],['L',39,-50],['C',64,-50,64,-88,39,-88],['L',13,-88],['L',13,0],['Z']];
 case 'O':return [['M',46,-101],['C',108,-101,108,1,46,1],['C',-16,1,-16,-101,46,-101],['Z'],
  ['M',46,-89],['C',1,-89,1,-11,46,-11],['C',91,-11,91,-89,46,-89],['Z']];
 case 'E':case 'F':return polygon([[0,0],[0,-100],[66,-100],[66,-88],[13,-88],[13,waist-6],[54,waist-6],[54,waist+6],[13,waist+6],...(c==='E'?[[13,-12],[66,-12],[66,0]]:[[13,0]])]);
 case 'T':return polygon([[0,-100],[80,-100],[80,-88],[47,-88],[47,0],[33,0],[33,-88],[0,-88]]);
 case 'L':return polygon([[0,-100],[13,-100],[13,-12],[64,-12],[64,0],[0,0]]);
 default:return null;
 }
}
function project(commands,fn){
 return commands.map(([op,...coords])=>[op,...Array.from({length:coords.length/2},(_,i)=>fn(coords[i*2],coords[i*2+1])).flat()]);
}
function letter(fonts,c,mode,seed){
 const custom=mode===1&&alternate(c,-44-seed%10);
 if(custom)return custom;
 const font=fonts.find(f=>f.charToGlyphIndex(c));
 if(!font)return null;
 const cap=font.charToGlyph('H').getBoundingBox().y2;
 const path=font.charToGlyph(c).getPath(0,0,100*font.unitsPerEm/cap);
 return path.commands.map(p=>{
  const cmd=[p.type];
  if(p.type==='Q'||p.type==='C')cmd.push(p.x1,p.y1);
  if(p.type==='C')cmd.push(p.x2,p.y2);
  if(p.type!=='Z')cmd.push(p.x,p.y);
  return cmd;
 });
}
// Record the full horizontal extent in each 4-unit band. Padding neighboring
// bands keeps diagonal pairs apart even where bounding boxes interlock.
function profile(paths){
 const rows=new Map();
 for(const ring of paths)for(const [i,p] of ring.entries()){
  const q=ring[(i+1)%ring.length],steps=Math.ceil(Math.abs(q[1]-p[1])/2)+1;
  for(let j=0;j<=steps;j++){
   const x=p[0]+(q[0]-p[0])*j/steps,y=Math.floor((p[1]+(q[1]-p[1])*j/steps)/4);
   const row=rows.get(y)??[Infinity,-Infinity];
   rows.set(y,[Math.min(row[0],x),Math.max(row[1],x)]);
  }
 }
 return rows;
}
function tuck(previous,current){
 let room=18;
 for(const [y,[left]] of current.rows)for(const k of [y-1,y,y+1]){
  const prior=previous.rows.get(k);
  if(prior)room=Math.min(room,previous.max-prior[1]+left-current.min);
 }
 return Math.max(0,room*.8);
}
export function artisticWordmark(layer,width,slot,centerY=null){
 const chars=Array.from(layer.text.normalize('NFC'));
 if(!chars.length||chars.length>40||!Number.isSafeInteger(slot)||slot<0||
  !/^[A-Za-zÀ-ÖØ-öø-ÿŒœ0-9 &'’.-]+$/u.test(chars.join('')))return null;
 const mode=slot%3,group=Math.floor(slot/3)%4;
 const [style,fontId,fontFamily,ratio,lean,gap]=styles[mode],fonts=faces(fontId);
 const seed=brandGeometry(layer.text).seed;
 const stretch=ratio*[1,.87,1.12,.96][group];
 const spacing=gap+(seed%4)+group*2;
 let cursor=0,previous=null;
 const result=[];
 for(const [i,c] of chars.entries()){
  if(c===' '){cursor+=36;previous=null;continue}
  const outline=letter(fonts,c,mode,seed);
  if(!outline?.length)return null;
  const interior=mode===0&&chars.length>2&&i!==0&&i!==chars.length-1&&/\p{Lu}/u.test(c);
  const height=interior ? .88 : 1;
  const drawn=project(outline,(x,y)=>[(x*stretch-y*lean)*height,y*height]);
  const paths=flatten(drawn),b=box(paths);
  const current={min:b.minX,max:b.maxX,rows:profile(paths)};
  if(previous)cursor+=spacing-tuck(previous,current);
  result.push(...project(drawn,(x,y)=>[x-b.minX+cursor,y]));
  cursor+=b.maxX-b.minX;previous=current;
  if(result.length>8192)return null;
 }
 if(!result.length)return null;
 const points=result.flatMap(([, ...p])=>Array.from({length:p.length/2},(_,i)=>p.slice(i*2,i*2+2)));
 if(points.length>4096)return null;
 const hull=box([points]);
 const span=hull.maxX-hull.minX,h=hull.maxY-hull.minY;
 const scale=Math.min(width/span,layer.fontSize/h,layer.fontSize/80);
 if(!(scale>0&&Number.isFinite(scale)))return null;
 const baseline=centerY===null?layer.y:centerY-(hull.minY+hull.maxY)*scale/2;
 const round=x=>Math.round(x*100)/100;
 const outline=project(result,(x,y)=>[round(layer.x+(x-(hull.minX+hull.maxX)/2)*scale),round(baseline+y*scale)]);
 return {...layer,fontId,fontFamily,outline,y:baseline,advance:span*scale,fontSize:100*scale,
  trackingEm:spacing/100,curve:0,stretch,opticalSpacing:true,letterArchitecture:'artistic-'+style};
}
