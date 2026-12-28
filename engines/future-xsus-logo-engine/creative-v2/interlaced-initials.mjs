import C from 'clipper-lib';
import {createOpenTypeProvider} from '../opentype-provider.mjs';
import {outline} from './alphabet.mjs';
import {flatten,area,box,combine,fit,integerPaths,points,transform} from './contours.mjs';
import {random} from './procedural.mjs';

function expand(paths,gap){
 const offset=new C.ClipperOffset(2,12),out=[];
 offset.AddPaths(integerPaths(paths),C.JoinType.jtRound,C.EndType.etClosedPolygon);
 offset.Execute(out,gap*64);
 return points(out);
}
function face(paths,height){
 const b=box(paths),scale=height/(b.maxY-b.minY);
 return transform(paths,(x,y)=>[(x-b.minX)*scale,(y-b.minY)*scale]);
}
// Find disconnected crossing zones at the desired clearance. Alternate the
// upper stroke in reading order without cutting both initials at one crossing.
function weave(a,b,gap,phase){
 const zones=combine(expand(a,gap),expand(b,gap),'intersect')
  .sort((p,q)=>box([p]).minY-box([q]).minY||box([p]).minX-box([q]).minX);
 if(!zones.length||zones.length>16)return null;
 const pair=[a,b];
 // Detached accents and dots must never become part of a crossing.
 for(const ink of pair){
  const bounds=box(ink),top=bounds.minY+.27*(bounds.maxY-bounds.minY);
  if(ink.some(r=>box([r]).maxY<top&&area(combine([r],zones,'intersect'))>0))return null;
 }
 const split=pair.map((ink,i)=>{
  const cuts=zones.filter((_,k)=>(k+phase)%2===i);
  if(!cuts.length)return ink;
  const bounds=box(ink),top=bounds.minY+.27*(bounds.maxY-bounds.minY);
  const kept=combine(ink,cuts,'cut').filter(r=>area([r])>=area(ink)*.016||box([r]).maxY<top);
  return area(kept)>=area(ink)*.65?kept:null;
 });
 if(split.some(s=>!s?.length)||area(combine(...split,'intersect'))>.05)return null;
 return split;
}
async function outlines(text,style){
 if(!/[ÀÂÆÉÈÊÎÏÔŒÙÛÜŸ]/iu.test(text))return Promise.all([...text].map(c=>outline(c,style)));
 // Use the same full typeface for both letters when the compact fonts lack accents.
 const {faces}=await import('../graphic-v3/font-files.mjs');
 const fonts=faces(style==='luxury'?'libre-baskerville':'dm-sans');
 const shape=createOpenTypeProvider(new Map(fonts.map((font,i)=>[i,font])));
 return Promise.all([...text].map(async c=>{
  const fontId=fonts.findIndex(font=>font.charToGlyphIndex(c));
  if(fontId<0)return [];
  const [commands]=await shape({fontId,text:c,fontSize:160,x:0,y:0});
  return combine(flatten(commands));
 }));
}
export async function interlacedInitials(text,style,index,seed){
 const [first,second]=await outlines(text,style);
 if(!first?.length||!second?.length)return null;
 const rng=random(seed),variant=index%3,group=Math.floor(index/3)%4;
 const lift=[0,48,-46][variant]+[0,-8,10,6][group];
 const slant=[0,.12,-.08,.04][group];
 const a=face(first,160),base=face(second,group===3?136:160);
 const width=box(a).maxX,span=Math.min(width,box(base).maxX);
 const gap=4+rng()*2;
 for(const depth of [[.52,.62,.40,.30,.75],[.69,.55,.44,.33,.23],[.55,.72,.44,.31,.23]][variant]){
  const x0=width-span*(depth+.035*rng());
  const b=transform(base,(x,y)=>[x+x0,y+lift]);
  const crossing=area(combine(a,b,'intersect'));
  if(crossing<8||crossing>.29*Math.min(area(a),area(b)))continue;
  const pair=weave(a,b,gap,index%2);
  if(!pair)continue;
  const paths=pair.map(rs=>transform(rs,(x,y)=>[x-y*slant,y]));
  if(paths.some(rs=>rs.flat().length+rs.length>490))continue;
  return {paths:fit(paths.flat(),215,185),boundary:paths[0].length};
 }
 return null;
}
