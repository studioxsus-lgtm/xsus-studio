import {studioLight} from './studio-light.mjs';
import {artisticTypeRequest,artisticWordmark} from './artistic-type.mjs';
import {precisionCurves} from './precision-curves.mjs';
import {repairWordmark} from './wordmark-repair.mjs';
import {harmonize} from './visual-harmony.mjs';
import {materialPlan,applyMaterial} from './materials.mjs';
import {signatureRequest,signatureWordmark} from './signature-type.mjs';
import {ribbonLockup} from './ribbon-lockup.mjs';
import {sharedRibbonCubics} from './shared-ribbon-cubics.mjs';
import {ribbonCubics} from './ribbon-cubics.mjs';
import {sculptedDirections} from '../creative-v2/sculpted-direction.mjs';
import {opticalMarkAlignment} from './optical-mark-alignment.mjs';
import {typographyCoherence} from './typography-coherence.mjs';
import {letterformProfile} from './letterform-profile.mjs';
import {professionalLayout,customTypography} from './professional-layout.mjs';
import {artisticFamily} from './artistic-family.mjs';
import {cubicContour} from './cubic-contour.mjs';
import {designReview} from './design-review.mjs';
import {lockupHarmony} from './lockup-harmony.mjs';
import {geometricWordmark} from './geometric-letter.mjs';
import {softenCorners} from './soften-corners.mjs';
import {brandComposition} from './brand-composition.mjs';
import {artisticEvidence} from './artistic-evidence.mjs';
import {opticalBalance} from './optical-balance.mjs';
import {visualEvidence} from './visual-evidence.mjs';
import {letterDirection} from './letter-architecture.mjs';
import {attachCreativeRanking} from './creative-ranking.mjs';
import {refineComposition} from './refinement.mjs';
import {chooseComposition} from './composition-direction.mjs';
import {wordmarkDirection} from './wordmark-direction.mjs';
import {verifyGraphic} from './verification.mjs';
import {direction,detectStyles} from './style.mjs';
import {composition,layouts} from './composition.mjs';
import {gradient,finishes} from './color.mjs';
import {renderGraphic} from './scene.mjs';
import {faces,catalog} from './font-files.mjs';
import {typeset} from './typography.mjs';
import {flatten,box,area} from '../creative-v2/contours.mjs';
const defaults={'serif':'libre-baskerville','sans-serif':'dm-sans','monospace':'ibm-plex-mono'};
export function graphicOptions(p){
 if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).some(k=>!['styles','treatment','layout','font','width','height','finish','slogan','angle'].includes(k)))throw TypeError('invalid_graphic_options');
 if(p.styles!==undefined||p.treatment!==undefined)direction(p.styles??['modern'],p.treatment);
 if(p.layout!==undefined&&!layouts.includes(p.layout)||p.finish!==undefined&&!finishes.includes(p.finish)||p.font!==undefined&&!catalog.some(f=>f.id===p.font))throw TypeError('invalid_graphic_choice');
 if(p.slogan!==undefined&&(typeof p.slogan!=='string'||p.slogan.length>100||/[\u0000-\u001f]/.test(p.slogan)))throw TypeError('invalid_slogan');
 for(const k of ['width','height'])if(p[k]!==undefined&&(!Number.isInteger(p[k])||p[k]<32||p[k]>4096))throw RangeError('invalid_dimension');
 if(p.angle!==undefined&&(!Number.isFinite(p.angle)||Math.abs(p.angle)>360))throw RangeError('invalid_angle');
 return p;
}
export function enhance(kit,p,prompt=''){
 graphicOptions(p);
 const matched=detectStyles(prompt);
 const light=studioLight(prompt,kit.name,p.angle);
 const {kind:material,extrude}=materialPlan(prompt,kit.name,p.finish);
 const choices=p.styles??(matched.length?matched:['modern']),style=direction(choices,p.treatment);
 return attachCreativeRanking({...kit,version:'3.0.0',variants:kit.variants.map(v=>{
  const old=v.document,width=p.width??512,height=p.height??512;
  const selectedLayout=chooseComposition({explicit:p.layout,preferred:style.layout,slot:old.creative?.slot??0,width,height,usage:old.creative?.usage,prompt});
  const compositionDomain=old.creative?.conceptDomain??(old.creative?.glyphs&&old.creative.style==='futuristic'?'monogram':undefined);
  const layout=professionalLayout(selectedLayout,{locked:p.layout!==undefined,domain:compositionDomain,prompt,width,height,slot:old.creative?.slot??0});
  let place=composition(layout,width,height,kit.name);
  if(old.creative?.conceptDomain)place=brandComposition(place,{layout,width,height,locked:p.layout!==undefined});const layers=[];
  const mark=old.layers.filter(l=>l.type==='path'),primary=kit.palette.primary,secondary=style.monochrome?primary:kit.palette.secondary;
  if(layout!=='text'&&mark.length){
   const bbox=box(mark.flatMap(l=>flatten(l.commands))),mx=(bbox.minX+bbox.maxX)/2,my=(bbox.minY+bbox.maxY)/2;
   const bw=bbox.maxX-bbox.minX,bh=bbox.maxY-bbox.minY;
   const occupancy=area(mark.flatMap(l=>flatten(l.commands)))/Math.max(1,bw*bh);
   if(old.creative)place=opticalBalance(place,{layout,width,height,occupancy,locked:p.layout!==undefined});
   const scale=Math.min(place.w/(bw*style.ratio+bh*Math.abs(style.slant)),place.h/bh);
   const adjust=(x,y)=>[place.cx+((x-mx)*style.ratio+(y-my)*style.slant)*scale,place.cy+(y-my)*scale].map(v=>Math.round(v*100)/100);
   const freeMonogram=!!old.creative?.glyphs&&old.creative?.style==='futuristic';
   const curvedMark=sculptedDirections.includes(old.creative?.architecture)||freeMonogram;
   const shared=precisionCurves(mark,old.creative?.architecture)??(mark.length===2&&curvedMark&&!style.stroke&&!style.hollow&&!p.finish&&!choices.includes('gradient')?sharedRibbonCubics(mark):null);
   for(const [i,l] of mark.entries()){
    const organic=['botanical','halo','silk','organic-orbit','organic-bloom'].includes(old.creative?.architecture);
    const source=shared?.[i]??(mark.length===1&&curvedMark?ribbonCubics(l.commands):mark.length===1&&organic?cubicContour(l.commands):old.creative?.conceptDomain&&mark.length===1&&choices.includes('rounded')?softenCorners(l.commands):l.commands);
    const commands=source.map(([op,...coords])=>[op,...Array.from({length:coords.length/2},(_,n)=>adjust(coords[2*n],coords[2*n+1])).flat()]);
    const fill=style.monochrome?primary:l.fill;
    const g=!material&&i===0&&!style.monochrome?gradient(p.finish??(choices.includes('gradient')?'linear':'solid'),fill,secondary,p.angle):null;
    layers.push({...l,commands,fill,...(g?{gradient:g}:{}),...(style.stroke?{stroke:fill,strokeWidth:style.stroke*Math.min(width,height)/512}:{}),hollow:style.hollow});
   }
  }
  const directionType=wordmarkDirection({family:!p.font&&/futuristic|futuriste|futurist/i.test(prompt)?'sans-serif':style.font,slot:old.creative?.slot??0,tracking:style.tracking,font:p.font,architecture:old.creative?.architecture});
  const font=directionType.font,addText=(id,text,x,y,size,fontId,tracking,curve=0)=>{
   const base={id,type:'text',text,x,y,fontSize:size,fontId,fill:primary,fontFamily:style.font};
   const solo=layout==='text'&&!p.slogan;
   if(id==='brand-name'&&old.creative&&!p.font&&!curve&&artisticTypeRequest(prompt,kit.name)){
    const lettering=artisticWordmark({...base,fontSize:solo?height*.46:size*.87},place.room,old.creative.slot??0,solo?height/2:null);
    if(lettering){layers.push(lettering);return}
   }
   const signature=id==='brand-name'&&old.creative&&!p.font&&!curve&&signatureRequest(prompt,kit.name)
    ?signatureWordmark(solo?{...base,fontSize:height*.32}:base,place.room,old.creative.slot??0,solo?height/2:null):null;
   const custom=!signature&&id==='brand-name'&&old.creative&&customTypography(prompt,{font:p.font,curve})?geometricWordmark(base,{width:place.room,...typographyCoherence(layers.filter(l=>l.type==='path'),artisticFamily(old.creative.conceptDomain,old.creative.slot??0)),curved:!!old.creative.glyphs&&old.creative.style==='futuristic'&&(old.creative.slot??0)%3===1,profile:letterformProfile(kit.name,old.creative.slot??0),tracking:letterformProfile(kit.name,old.creative.slot??0).tracking}):null;
   layers.push(signature??custom??typeset(base,faces(fontId),{tracking,width:place.room,curve,optical:id==='brand-name'&&!p.font,stretch:id==='brand-name'?directionType.stretch:1,letterArchitecture:id==='brand-name'?letterDirection(prompt,old.creative?.slot??0,p.font):'original'}));
  };
  if(layout!=='symbol'){
   addText('brand-name',kit.name,place.x,place.y,place.size,font,directionType.tracking,layout==='circular'?-.45:0);
   if(p.slogan)addText('brand-slogan',p.slogan,place.x,place.sloganY,place.size*.50,font===defaults.serif?defaults['sans-serif']:defaults.serif,.06);
  }
  const draft={...old,width,height,layers:compositionDomain?ribbonLockup(lockupHarmony(opticalMarkAlignment(layers,width,height,{locked:p.layout!==undefined,layout}),width,height,{locked:p.layout!==undefined}),width,height,{locked:p.layout!==undefined||!sculptedDirections.includes(old.creative?.architecture),layout}):layers,graphic:{version:'3.0.0',styles:choices,layout,options:p}};
  const {document,svg,geometry,pixel,refinement,composition:balance}=repairWordmark(harmonize(refineComposition(applyMaterial(draft,material,p.angle,extrude,light),{locked:p.layout!==undefined})));
  if(Buffer.byteLength(svg)>240000)throw RangeError('graphic_budget');
  const expected=old.creative&&v.quality?.fidelity?.acceptable&&!style.monochrome&&layout!=='text'&&!material&&!p.finish&&!choices.includes('gradient')?[...new Set(mark.map(l=>l.fill))].slice(0,2):[];
  const visual=visualEvidence(svg,expected);
  const artistic=artisticEvidence(svg,v.quality?.harmony);
  const design=old.creative?.conceptDomain?designReview(document,geometry,artistic):null;
  return {...v,document,svg,quality:{...geometry,...(balance?{composition:balance}:{}),pixel,visual,artistic,design,refinement,artboard:[width,height],layerCount:document.layers.length,svgBytes:Buffer.byteLength(svg)}};
 })});
}
