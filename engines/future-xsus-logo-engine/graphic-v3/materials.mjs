import {surfaceLight,studioLight} from './studio-light.mjs';
import {instructions,clauses} from '../creative-v2/brief-language.mjs';

import {mix,bevel,gemCuts,extrusion} from './material-geometry.mjs';
import {flatten,box} from '../creative-v2/contours.mjs';

export const materials=['neon','metallic','glass','crystal','3d'];
const names={
 neon:/\b(?:neon|neoni|neonit)\b/,
 metallic:/\b(?:metallic|metal|metalike?|metallique|chrome|krom)\b/,
 glass:/\b(?:glass|xham|xhami|xhamit|verre)\b/,
 crystal:/\b(?:crystal|kristal|kristali|kristalit|cristal)\b/,
 '3d':/\b(?:3d|3 d|extruded|ekstruduar|extrude)\b/
};
function requested(prompt,name){
 const text=clauses(name?instructions(prompt,name):prompt).wanted.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 const hits=materials.map(kind=>({kind,at:text.search(names[kind])})).filter(m=>m.at>=0);
 return hits.sort((a,b)=>a.at-b.at).map(h=>h.kind);
}
export function materialRequest(prompt,name,finish){
 if(finish&&finish!=='solid')return materials.includes(finish)?finish:null;
 return requested(prompt,name)[0]??null;
}
export function materialPlan(prompt,name,finish){
 const hits=finish&&finish!=='solid'?[materialRequest(prompt,name,finish)]:requested(prompt,name);
 const depth=hits.includes('3d');
 const kind=depth&&['3d','crystal','metallic'].includes(hits[0])
  ?hits.find(k=>k==='crystal'||k==='metallic')??'3d':hits[0]??null;
 return {kind,extrude:depth&&['3d','metallic','crystal'].includes(kind)};
}
const ramps={
 metallic:[[0,-.62],[.09,.12],[.18,.68],[.23,.94],[.27,.48],[.4,.03],[.47,-.26],[.49,-.65],[.57,-.36],[.69,.06],[.77,.76],[.8,.93],[.86,.24],[1,-.53]],
 glass:[[0,.96,.96],[.13,.46,.7],[.46,.17,.48],[.47,-.28,.78],[.72,.1,.4],[.94,.64,.76],[1,.97,1]],
 crystal:[[0,.7],[.29,.16],[.51,-.36],[.52,.46],[.82,-.15],[1,-.53]],
 neon:[[0,.72],[.27,.1],[.6,.48],[1,.02]],
 '3d':[[0,.55],[.23,.23],[.5,.04],[.84,-.23],[1,-.42]]
};
function paint(color,kind,angle){
 return {kind:'linear',angle:angle??(kind==='metallic'?78:55),stops:ramps[kind].map(([at,t,opacity=1])=>({at,color:mix(color,t),opacity}))};
}
const shift=(commands,x,y)=>commands.map(([op,...coords])=>[op,...coords.map((v,i)=>Math.round((v+(i%2?y:x))*100)/100)]);
export function applyMaterial(d,kind,angle,extrude=false,light=studioLight('',null,angle)){
 if(!kind)return d;
 if(!materials.includes(kind))throw RangeError('invalid_material');
 const back=[],front=[],detail=[],labels=[],lighting=[];
 const lit=['metallic','crystal','3d'].includes(kind);
 const ray=lit?light.ray:angle;
 const hasMark=d.layers.some(l=>l.type==='path');
 for(const [i,l] of d.layers.entries()){
  if(l.hollow||!(l.type==='path'||(!hasMark&&l.id==='brand-name'&&l.outline))){
   labels.push(l);continue;
  }
  const commands=l.commands??l.outline;
  const source=flatten(commands);
  if(!source.length){labels.push(l);continue;}
  if(source.flat().length>4096){
   front.push({...l,gradient:paint(l.fill,kind,ray)});
   continue;
  }
  const b=box(source);
  const span=Math.min(b.maxX-b.minX,b.maxY-b.minY);
  const margin=Math.max(0,Math.min(b.minX,b.minY,d.width-b.maxX,d.height-b.maxY));
  const unit=Math.min(span/180,margin/18);
  const depthUnit=Math.min(unit*light.depth,margin/18);
  const face={...l,gradient:paint(l.fill,kind,ray)};
  // Extra layers use ordinary scene paths; no external resources or SVG filters.
  const path=(n,fill)=>({id:'fx-'+i+'-'+n,type:'path',commands,fill});
  if(unit>0&&kind==='neon'){
   for(const [j,w] of [28,17,9,4].entries()){
    back.push({...path(j,l.fill),stroke:l.fill,strokeWidth:w*unit,opacity:[.065,.13,.26,.52][j]});
   }
   face.stroke=mix(l.fill,.82);face.strokeWidth=1.6*unit;
  }else if(kind==='3d'||extrude){
   const walls=extrusion(source,i,l.fill,angle??57,depthUnit,light);
   if(walls.length)back.push(...walls);
   else for(let j=5;j>=1&&unit>0;j--){
    const theta=(angle??57)*Math.PI/180;
    const fill=mix(l.fill,-.21-.1*j);
    back.push({...path(j,fill),commands:shift(commands,j*2.6*depthUnit*Math.cos(theta),j*2.6*depthUnit*Math.sin(theta)),stroke:fill,strokeWidth:2.7*unit});
   }
   if(unit>0){face.stroke=mix(l.fill,.55);face.strokeWidth=.85*unit;}
  }
  if(unit>0&&kind==='crystal'&&source.flat().length<=3500){
   if(source.length<=256)detail.push(...gemCuts(source,b,i,l.fill,ray??55));
   face.stroke=mix(l.fill,.58);face.strokeWidth=.65*unit;
  }else if(unit>0&&(kind==='glass'||kind==='metallic')){
   face.stroke=mix(l.fill,kind==='glass'?.82:.48);
   face.strokeWidth=(kind==='glass'?1.7:.8)*unit;
  }
  if(lit){
   detail.push(...bevel(source,i,l.fill,ray,unit));
   lighting.push(...surfaceLight(source,b,l,i,kind,light));
  }
  front.push(face);
 }
 const group=hasMark?'material-mark':'material-wordmark';
 // Remove finish details before sacrificing the projected depth of a large mark.
 const withinBudget=layers=>layers.length<=256&&layers.every(l=>!l.commands||l.commands.length<=4096)&&
  layers.reduce((sum,l)=>sum+(l.commands??l.outline??[]).length,0)<=32000&&
  Buffer.byteLength(JSON.stringify(layers))<=110000;
 for(const effects of [[...detail,...lighting],detail,detail.filter(l=>l.id.startsWith('facet-')),[]]){
  const layers=[...back,...front,...effects].map(l=>({...l,group})).concat(labels);
  if(withinBudget(layers))return {...d,layers};
 }
 return {...d,layers:[...front,...labels]};
}
