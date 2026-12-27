import {instructions,clauses} from '../creative-v2/brief-language.mjs';

import {combine,flatten,box,layer,area} from '../creative-v2/contours.mjs';

export const materials=['neon','metallic','glass','crystal','3d'];
const names={
 neon:/\b(?:neon|neoni|neonit)\b/,
 metallic:/\b(?:metallic|metal|metalike?|metallique|chrome|krom)\b/,
 glass:/\b(?:glass|xham|xhami|xhamit|verre)\b/,
 crystal:/\b(?:crystal|kristal|kristali|kristalit|cristal)\b/,
 '3d':/\b(?:3d|3 d|extruded|ekstruduar|extrude)\b/
};
export function materialRequest(prompt,name,finish){
 if(finish&&finish!=='solid')return materials.includes(finish)?finish:null;
 const text=clauses(name?instructions(prompt,name):prompt).wanted.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase();
 const hits=materials.map(kind=>({kind,at:text.search(names[kind])})).filter(m=>m.at>=0);
 return hits.sort((a,b)=>a.at-b.at)[0]?.kind??null;
}
const mix=(hex,t)=>'#'+hex.slice(1).match(/../g).map(pair=>{
 const c=parseInt(pair,16);
 return Math.round(c*(1-Math.abs(t))+(t>0?255*t:0)).toString(16).padStart(2,'0');
}).join('');
const ramps={
 metallic:[[0,-.65],[.16,.5],[.29,.94],[.43,.05],[.48,-.58],[.59,-.22],[.74,.81],[.89,.1],[1,-.46]],
 glass:[[0,.96,.96],[.13,.46,.7],[.46,.17,.48],[.47,-.28,.78],[.72,.1,.4],[.94,.64,.76],[1,.97,1]],
 crystal:[[0,.7],[.29,.16],[.51,-.36],[.52,.46],[.82,-.15],[1,-.53]],
 neon:[[0,.72],[.27,.1],[.6,.48],[1,.02]],
 '3d':[[0,.54],[.46,.06],[1,-.25]]
};
function paint(color,kind,angle){
 return {kind:'linear',angle:angle??(kind==='metallic'?78:55),stops:ramps[kind].map(([at,t,opacity=1])=>({at,color:mix(color,t),opacity}))};
}
function facets(source,bounds,index){
 const {minX:x,minY:y,maxX:X,maxY:Y}=bounds;
 const center=[x+.44*(X-x),y+.52*(Y-y)];
 const corners=[[x,y],[(x+X)/2,y],[X,y],[X,Y],[(x+X)/2,Y],[x,Y]];
 const pieces=[];
 for(const [i,p] of corners.entries()){
  const paths=combine(source,[ [p,corners[(i+1)%6],center] ],'intersect');
  if(!paths.length||area(paths)<.005*area(source)||paths.flat().length+paths.length>512)continue;
  const item=layer('facet-'+index+'-'+i,paths,i%2?'#ffffff':'#091331');
  pieces.push({...item,opacity:[.21,.34,.11,.26,.38,.16][i]});
 }
 return pieces;
}
const shift=(commands,x,y)=>commands.map(([op,...coords])=>[op,...coords.map((v,i)=>Math.round((v+(i%2?y:x))*100)/100)]);
export function applyMaterial(d,kind,angle){
 if(!kind)return d;
 if(!materials.includes(kind))throw RangeError('invalid_material');
 const back=[],front=[],detail=[],labels=[];
 const hasMark=d.layers.some(l=>l.type==='path');
 for(const [i,l] of d.layers.entries()){
  if(l.hollow||!(l.type==='path'||(!hasMark&&l.id==='brand-name'&&l.outline))){
   labels.push(l);continue;
  }
  const commands=l.commands??l.outline;
  const source=flatten(commands);
  if(!source.length){labels.push(l);continue;}
  const b=box(source);
  const span=Math.min(b.maxX-b.minX,b.maxY-b.minY);
  const margin=Math.max(0,Math.min(b.minX,b.minY,d.width-b.maxX,d.height-b.maxY));
  const unit=Math.min(span/180,margin/18);
  const face={...l,gradient:paint(l.fill,kind,angle)};
  // Extra layers use ordinary scene paths; no external resources or SVG filters.
  const path=(n,fill)=>({id:'fx-'+i+'-'+n,type:'path',commands,fill});
  if(kind==='neon'){
   for(const [j,w] of [28,17,9,4].entries()){
    back.push({...path(j,l.fill),stroke:l.fill,strokeWidth:w*unit,opacity:[.065,.13,.26,.52][j]});
   }
   face.stroke=mix(l.fill,.82);face.strokeWidth=1.6*unit;
  }else if(kind==='3d'){
   for(let j=5;j>=1;j--){
    const fill=mix(l.fill,-.21-.1*j);
    back.push({...path(j,fill),commands:shift(commands,j*1.35*unit,j*2.15*unit),stroke:fill,strokeWidth:2.7*unit});
   }
   face.stroke=mix(l.fill,.55);face.strokeWidth=.85*unit;
  }else if(kind==='crystal'&&source.flat().length<=3500){
   detail.push(...facets(source,b,i));
  }else if(kind==='glass'||kind==='metallic'){
   face.stroke=mix(l.fill,kind==='glass'?.82:.48);
   face.strokeWidth=(kind==='glass'?1.7:.8)*unit;
  }
  front.push(face);
 }
 const group=hasMark?'material-mark':'material-wordmark';
 const layers=[...back,...front,...detail].map(l=>({...l,group})).concat(labels);
 const count=layers.reduce((sum,l)=>sum+(l.commands??l.outline??[]).length,0);
 if(count>32000||layers.some(l=>l.commands?.length>4096)||Buffer.byteLength(JSON.stringify(layers))>110000)
  return {...d,layers:[...front,...labels]};
 return {...d,layers};
}
