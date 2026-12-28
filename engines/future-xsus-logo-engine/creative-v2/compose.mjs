import {animals,mascot} from './mascot.mjs';
import {artisticFusion} from './artistic-fusion.mjs';
import {interlacedInitials} from './interlaced-initials.mjs';
import {brandVariety} from './brand-variety.mjs';
import {diningSymbol} from './dining-symbols.mjs';
import {signatureMonogram,signatureRequest} from '../graphic-v3/signature-type.mjs';
import {complexSymbol} from './complex-symbol.mjs';
import {synthesizeSymbol} from './symbol-synthesis.mjs';
import {galleryDirection} from './gallery-direction.mjs';
import {ribbonIdentity} from './ribbon-identity.mjs';
import {sculptedDirections} from './sculpted-direction.mjs';
import {nameDirections} from './name-identity.mjs';
import {artisticGeometry,premiumContourReview} from './artistic-geometry.mjs';
import {abstractionTheme,abstractMark} from './semantic-abstraction.mjs';
import {chromaticAccent} from './chromatic-accent.mjs';
import {fuseBrandInitial} from './brand-initial-fusion.mjs';
import {brandConceptSeed} from './brand-geometry.mjs';
import {originalMonogram} from './original-monogram.mjs';
import {finishContours} from './finish-contours.mjs';
import {structuralColor} from './structural-color.mjs';
import {optimizeConcept} from './optimize-concept.mjs';
import {conceptDirection} from './concept-direction.mjs';
import {generativeMark} from './generative-mark.mjs';
import {minimalistRefinement} from './minimalist-refinement.mjs';
import {premiumMonogram} from './premium-monogram.mjs';
import {cleanVector} from './clean-vector.mjs';
import {geometricHarmony,preferHarmoniousFusion} from './geometric-harmony.mjs';
import {reviewCandidate,retryableGeometry} from './candidate-review.mjs';
import {diversityCheck} from './concept-diversity.mjs';
import {colorPartition} from './color-partition.mjs';
import {letterFusion} from './letter-fusion.mjs';
import {negativeArchitecture} from './negative-architecture.mjs';
import {semanticDirections} from './semantic-direction.mjs';
import {architecturalMark,structuralQuality,architectures} from './architecture.mjs';
import {createHash} from 'node:crypto';
import {contrast,textColor} from '../design.mjs';
import {interpret,inks} from './intent.mjs';
import {monogram} from './alphabet.mjs';
import {shape,fuse,composeFusion} from './fusion.mjs';
import {random,procedure,families} from './procedural.mjs';
import {fit,combine,line,regular,transform,layer,box,area} from './contours.mjs';
import {verify} from './quality.mjs';
const hash=s=>createHash('sha256').update(s).digest().readUInt32BE()>>>1;
const review=reason=>({status:'review_required',reasons:[reason]});
function vary(base,mode,rng){
 if(mode===1)return combine([regular(4+Math.floor(rng()*4),145,0,0,rng()*.6)],fit(base,161,157),'cut');
 if(mode===2)return combine(base,line([[-110,62],[-6,7],[109,-60]],6+rng()*8),'cut');
 if(mode===3)return combine(base,transform(base,(x,y)=>[x*.78+10,y*.78]),'cut');
 if(mode===4)return combine(transform(base,(x,y)=>[x*.84-16,y*.84+5]),transform(base,(x,y)=>[x*.84+16,y*.84-5]));
 if(mode===5)return combine(combine([regular(6,135)],[regular(6,118)],'cut'),fit(base,216,206));
 return base;
}
export async function composeCreative({prompt,language,brief,strategy,creative}){
 const intent=interpret(prompt,brief,creative);
 if(intent.unknown.length)return review('unsupported_exclusion');
 if(intent.required.length>5)return review('symbol_budget');
 const profile=intent.profile,seed=creative.seed??hash(language+'|'+prompt),revision=creative.revision??0;
 if(creative.slot!==undefined&&creative.slot>=intent.count)throw RangeError('invalid_slot');
 const style=intent.traits.style[0]??(intent.traits.audience.includes('children')?'rounded':profile?.typography??'minimal');
 const banned=new Set(intent.forbidden.map(k=>inks[k]).filter(Boolean));
 const ink=inks[intent.colors[0]]??strategy.primary??brief.primary??profile?.primary??'#304573';
 const primary=banned.has(ink)?['#324975','#246647'].find(c=>!banned.has(c)):ink;
 const second=inks[intent.colors[1]]??strategy.secondary??profile?.secondary??textColor(primary);
 const secondary=chromaticAccent(primary,banned.has(second)?primary:second,{explicit:intent.colors.length>1,banned});
 const first=intent.required[0]??(intent.explicit?intent.selected:intent.family?null:profile?.symbol??intent.selected);
 const baseId=intent.forbidden.includes(first)?null:first;
 const variants=[],signatures=[],concept=conceptDirection(intent,prompt);
 concept.directions=nameDirections(concept.directions,brief.name);
 const variety=brandVariety(concept,intent,brief.name,prompt);
 concept.directions=variety.directions;
 const baseDirections=semanticDirections(intent);
 const directions=variety.shuffleGeneral?variety.shuffleGeneral(baseDirections):baseDirections;
 const customInitials=intent.glyphs&&!intent.open&&!intent.mirror&&signatureRequest(prompt,brief.name);
 const interlace=intent.artisticInitials&&intent.glyphs?.length===2&&!intent.open&&!intent.mirror&&
  !intent.negative&&!intent.required.length&&!intent.explicit&&!intent.avoidFragments;
 const slots=creative.slot===undefined?Array.from({length:intent.count},(_,i)=>i):[creative.slot];
 for(const slot of slots){
  let chosen;
  for(let attempt=0;attempt<10&&!chosen;attempt++){
   const index=slot+13*attempt+revision,stamp=hash([seed,index,revision].join('|')),rng=random(stamp);
   const family=intent.family??profile?.family??(intent.traits.mood.includes('calm')?'organic':families[index%families.length]);
   let mark,parts=intent.required.slice(1),letterMode=null,generatedDirection=null;
   const architectural=!intent.glyphs&&!intent.required.length&&!intent.explicit&&!intent.family&&!intent.forbidden.some(k=>!Object.hasOwn(inks,k)&&k!=='crown');
   const woven=interlace?await interlacedInitials(intent.glyphs,style,index,brandConceptSeed(stamp,brief.name)):null;
   if(interlace&&!woven)continue;
   const animalMark=animals.includes(baseId)&&intent.required.length===1&&!intent.explicit&&!intent.glyphs&&
    !intent.negative&&!intent.open&&!intent.mirror&&!intent.family?
    mascot(baseId,index,brandConceptSeed(stamp,brief.name),intent.animalView,intent.character):null;
   const fused=animalMark??(intent.fusion&&!intent.glyphs&&!intent.negative&&!intent.open&&!intent.mirror&&!intent.avoidFragments&&slot<3?
    artisticFusion(intent.required,index,brandConceptSeed(stamp,brief.name),intent.complexity):null);
   if(fused){
    mark=fused.paths;parts=[];generatedDirection=fused.direction;
   }else if(woven){
    mark=woven.paths;
    generatedDirection='interlaced-'+index%12;
   }else if(intent.glyphs){
    const mode=intent.open?'open':intent.mirror?'mirror':['woven','ligature','open','woven'][index%4];
    mark=customInitials?signatureMonogram(intent.glyphs,brief.name,index):null;
    mark??=await monogram(intent.glyphs,style,mode);parts=intent.required;
   }else if(architectural&&intent.complexSymbol&&!intent.open&&!intent.mirror){
    const symbol=complexSymbol(intent,concept.domain,brandConceptSeed(stamp,brief.name),index+variety.offset);
    mark=symbol.paths;
    generatedDirection=symbol.direction;
   }else if(architectural&&intent.originalSymbol&&!intent.open&&!intent.mirror){
    const symbol=synthesizeSymbol(intent,concept.domain,brandConceptSeed(stamp,brief.name),index+variety.offset);
    mark=symbol.paths;
    generatedDirection=symbol.direction;
   }else if(architectural&&concept.directions[0]?.startsWith('dining-')){
    generatedDirection=galleryDirection(concept.directions,slot,attempt,revision,intent.count);
    mark=diningSymbol(generatedDirection,brandConceptSeed(stamp,brief.name));
   }else if(architectural&&concept.directions.length){generatedDirection=galleryDirection(concept.directions,slot,attempt,revision,intent.count);mark=optimizeConcept(generatedDirection,brandConceptSeed(stamp,brief.name),intent.negative,ribbonIdentity(brief.name)).paths;const theme=abstractionTheme(prompt);if(theme&&!intent.negative&&!sculptedDirections.includes(generatedDirection)&&index%6===0){const abstract=abstractMark(theme,brandConceptSeed(stamp,brief.name));if(abstract){mark=abstract;generatedDirection='semantic-'+theme;}}}
   else if(architectural){const direction=architectures.indexOf(directions[index%directions.length]);mark=intent.negative?negativeArchitecture(direction,stamp):architecturalMark(direction,stamp);}
   else mark=baseId?shape(baseId,stamp,intent.complexity):procedure(family,stamp,intent.complexity);
   mark=parts.length?(intent.negative?fuse(mark,parts,index,stamp,intent.complexity):composeFusion(mark,parts,index,stamp,intent.complexity)):fit(mark,218,205);
   const initial=Array.from(brief.name.trim())[0]?.toUpperCase();
   if(architectural&&/monogram|initial|letter fusion|fusion de lettres|shkronj/i.test(prompt)&&/^[A-ZËÇ0-9]$/.test(initial??'')){
    const original=fuseBrandInitial(mark,initial)??originalMonogram(initial,index);
    const fused=original??await premiumMonogram(initial,style,index);
    if(fused.mode!=='standalone'&&preferHarmoniousFusion(mark,fused.paths)){mark=fused.paths;letterMode=fused.mode;}
   }
   const mode=(index+(profile?.composition==='linked'?2:0))%6;
   const freeMonogram=!woven&&!customInitials&&!!intent.glyphs&&intent.traits.style.includes('futuristic')&&!intent.explicit&&!parts.length;
   if(intent.negative&&!architectural&&!freeMonogram)mark=combine([regular(6+index%5,145)],fit(mark,158,151),'cut');
   if(freeMonogram){
    const custom=originalMonogram(intent.glyphs.toUpperCase(),0);
    if(custom&&intent.glyphs.length===1&&index%3===0)mark=custom.paths;
    if(index%3===1)mark=transform(mark,(x,y)=>[x+y*.12,y]);
    if(index%3===2)mark=transform(mark,(x,y)=>[x*.88,y]);
    // Distinct proportions and directional silhouettes, preserving glyph topology.
    const direction=Math.floor(index/3)%4;
    if(direction===1)mark=transform(mark,(x,y)=>[x*.78+y*.08,y]);
    if(direction===2)mark=transform(mark,(x,y)=>[x*1.18-y*.10,y]);
    if(direction===3)mark=transform(mark,(x,y)=>[x*(1+.18*Math.tanh(y/90)),y]);
    // Carve a bounded directional aperture directly into the glyph, not a generic enclosure.
    if(intent.negative&&index%3!==0){
     const normalized=fit(mark,215,185),b=box(normalized),ink=area(normalized);
     const y=b.minY+(b.maxY-b.minY)*(index%3===1?.58:.72);
     const cut=line([[b.minX-8,y+12],[b.maxX+8,y-12]],5);
     const carved=combine(normalized,cut,'cut'),remaining=area(carved);
     if(ink>0&&remaining/ink>=.88&&remaining/ink<.995&&geometricHarmony(carved).acceptable)mark=carved;
    }
   }
   if(!fused&&!woven&&!architectural&&!parts.length&&!freeMonogram&&(!customInitials||index>=3))mark=vary(mark,mode,rng);if(!mark.length)continue;
   const cleanup=architectural?cleanVector(mark):null;
   if(cleanup?.accepted)mark=cleanup.paths;
   const minimal=architectural?minimalistRefinement(mark):null;
   if(minimal?.accepted)mark=minimal.paths;
   if(architectural&&!generatedDirection&&!structuralQuality(mark).acceptable)continue;
   if(architectural)mark=finishContours(mark);
   if(architectural&&intent.traits.style.includes('minimal')&&!intent.negative&&!letterMode)mark=artisticGeometry(mark);
   const contourReview=premiumContourReview(mark,{avoidFragments:intent.avoidFragments,negative:intent.negative});
   if(!contourReview.acceptable)continue;
   if((generatedDirection?.startsWith('synthesis-')||generatedDirection?.startsWith('complex-'))&&intent.negative&&!contourReview.holes)continue;
   const harmony=geometricHarmony(mark);
   if(architectural&&!harmony.acceptable)continue;
   const rngSkew=architectural||woven||fused?0:(rng()-.5)*.22;
   const signature=fit(transform(mark,(x,y)=>[x+y*rngSkew,y]),180,180);
   const architecture=letterMode?`monogram:${letterMode}`:generatedDirection??(architectural?directions[index%directions.length]:null);
   if(!diversityCheck(signature,signatures,{architecture,attempt}))continue;
   const horizontal=intent.traits.layout.includes('horizontal')||(!intent.traits.layout.length&&strategy.design?.layout==='horizontal'&&index%3===1);
   const icon=intent.traits.layout.includes('icon');
   const cx=horizontal?108:256,cy=icon||horizontal?256:209;
   const final=fit(signature,horizontal?169:246,horizontal?180:234,cx,cy);
   try{
    let layers=[layer('creative-mark',final,primary)];
    if(woven||fused){
     const boundary=(woven||fused).boundary;
     layers=[layer('creative-mark',final.slice(0,boundary),primary),
      layer('creative-accent',final.slice(boundary),intent.colors.length>1?secondary:primary)];
    }else if(secondary!==primary && (intent.colors.length>1||(!customInitials&&index%2===1)) && (intent.colors.length>1||contrast(primary,secondary)>=1.4)){
     const split=generatedDirection?structuralColor(final,index):colorPartition(final,index);
     if(split)layers=[layer('creative-mark',split.main,primary),layer('creative-accent',split.accent,secondary)];
    }
    if(!icon){
     const fontSize=Math.min(32+index%4*3,(horizontal?268:426)/Math.max(1,brief.name.length));
     layers.push({id:'brand-name',type:'text',text:brief.name,x:horizontal?356:256,y:horizontal?266:398+index%3*9,fontSize,fill:primary,
      fontFamily:intent.traits.typography.includes('sans')?'sans-serif':style==='luxury'||intent.traits.typography.includes('serif')?'serif':index%4===3?'monospace':'sans-serif',
      fontWeight:intent.traits.typography.includes('bold')?700:[500,600,700][index%3]});
    }
    const document={version:'1.0.0',width:512,height:512,layers,creative:{version:'2.0.0',seed,slot,count:intent.count,revision,attempt,
     brief:prompt,language,name:brief.name,family,style,mode,...(woven||fused?{architecture}:{}),...(architectural?{architecture,...(generatedDirection?{conceptDomain:concept.domain}: {})}:{}),...(letterMode?{letterFusion:letterMode,initial}:{}),complexity:intent.complexity,subjects:intent.required,...(intent.glyphs?{glyphs:intent.glyphs}:{}),category:profile?.id??null,
     audience:intent.traits.audience,mood:intent.traits.mood,culture:intent.culture,usage:intent.traits.usage}};
    const fidelity=reviewCandidate(document,intent,brief.name);
    if(!fidelity.acceptable)continue;
    const checked=verify(final,document,primary,textColor(primary));
    checked.quality.fidelity=fidelity;
    checked.quality.harmony=harmony;
    checked.quality.contourReview=contourReview;
    if(cleanup)checked.quality.cleanup={removed:cleanup.removed,accepted:cleanup.accepted};
    if(minimal)checked.quality.minimalism={before:minimal.before,after:minimal.after,accepted:minimal.accepted};
    chosen={symbol:'creative-'+slot,document,...checked};signatures.push({signature,architecture});
   }catch(error){if(!retryableGeometry(error))throw error}
  }
  if(!chosen)return review('creative_constraints');variants.push(chosen);
 }
 return {status:'generated',kit:{version:'2.0.0',name:brief.name,seed,variants,palette:{primary,secondary}}};
}
