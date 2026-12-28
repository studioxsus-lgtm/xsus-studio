import {brandPresentation} from './graphic-v3/brand-presentation.mjs';
import {automaticQuality} from './graphic-v3/automatic-quality.mjs';
import {premiumGalleryGate} from './graphic-v3/premium-gallery-gate.mjs';
import {artDirectionRequested,directArt,designCritique} from './graphic-v3/art-director.mjs';
import {masterpieceReview} from './graphic-v3/masterpiece-review.mjs';
import {finalQualityGate} from './graphic-v3/final-quality-gate.mjs';
import {quoteBrandName} from './creative-v2/brand-name.mjs';
import {refineCandidates,qualityRetryRequested} from './graphic-v3/quality-retry.mjs';
import {attachCreativeRanking} from './graphic-v3/creative-ranking.mjs';
import {enhance,graphicOptions} from './graphic-v3/professional.mjs';
import {options,interpret as designIntent,inks} from './creative-v2/intent.mjs';
import {composeCreative} from './creative-v2/compose.mjs';
import {requestedTheme} from './thematic-symbols.mjs';
import {catalogRequest} from './symbol-catalog.mjs';
import {textColor} from './design.mjs';
import {readMotif} from './motif.mjs';
import {brandKit} from './brand.mjs';
import {diversify} from './intelligence-v4/diversity.mjs';
const VERSION='1.0.0';
export function createOrchestrator({interpret,plan}={}){
 if(typeof interpret!=='function'||typeof plan!=='function')throw new TypeError('Both core adapters required');
 return Object.freeze({async editPlan({name,instruction,language,requestId}){
 const prompt='Logo for "'+name.replace(/["“”«»]/gu,' ')+'". '+instruction;
 const check=value=>{if(value?.version!==VERSION||value.requestId!==requestId)throw Error('core_unavailable');return value};
 try{
  const semantic=check(await interpret({version:VERSION,operation:'logo.interpret',requestId,language,prompt}));
  if(!semantic.brief||semantic.clarification_required||semantic.brief.name!==name)return {approved:false};
  const {primary,secondary,industry,style}=semantic.brief;
  const strategy=check(await plan({version:VERSION,operation:'logo.plan',requestId,brief:{name,primary,secondary,industry,style}}));
  return {approved:strategy.approved===true&&strategy.review_required===false};
 }catch{throw Error('core_unavailable')}
 },async generate({prompt,language='en',requestId,creative,graphic}={}){
 if(typeof prompt!=='string'||!prompt.trim()||prompt.length>4000||!['en','fr','sq'].includes(language)||typeof requestId!=='string'||! /^[a-zA-Z0-9_-]{1,80}$/.test(requestId))throw new TypeError('Invalid request');
 if(creative!==undefined)options(creative);
 if(graphic!==undefined){graphicOptions(graphic);if(!creative)throw TypeError('creative_required')}
 const check=r=>{if(!r||r.version!==VERSION||r.requestId!==requestId)throw new Error('Invalid core response');return r};
 const briefText=prompt.replace(/\n\[XSUS symbol: [a-z0-9-]+\]$/,'');
 const result=check(await interpret({version:VERSION,requestId,operation:'logo.interpret',prompt:quoteBrandName(briefText),language}));
 const b=result.brief;
 if(!b||typeof b.name!=='string'||b.name.length>120)throw new Error('Invalid brief');
 if(result.clarification_required===true||!b.name.trim())return {version:VERSION,requestId,status:'review_required',reasons:['missing_brand_name']};
 const motif=readMotif(briefText,b.name);
 const theme=requestedTheme(briefText,b.name);
 const catalogId=briefText!==prompt || (!motif && !theme) ? catalogRequest(prompt,b.name) : null;
 const planBrief={name:b.name,primary:b.primary,secondary:b.secondary,industry:b.industry,style:b.style};
 if(creative){
  const intent=designIntent(prompt,b,creative);
  if(intent.unknown.length)return {version:VERSION,requestId,status:'review_required',reasons:['unsupported_exclusion']};
  if(intent.colors[0])planBrief.primary=inks[intent.colors[0]];
  else if(intent.profile)planBrief.primary=intent.profile.primary;
  if(intent.colors[1])planBrief.secondary=inks[intent.colors[1]];
  if(intent.traits.style.length)planBrief.style=intent.traits.style[0];
 }
 const assess=async brief=>check(await plan({version:VERSION,requestId,operation:'logo.plan',brief}));
 let strategy=await assess(planBrief);
 let accent;
 // Verify legibility against a contrasting surface when the two requested inks are accents.
 if((motif || catalogId || creative) && strategy.review_required && strategy.reasons?.length===1 &&
    strategy.reasons[0]==='low_palette_contrast' && /^#[0-9a-f]{6}$/i.test(b.primary) &&
    /^#[0-9a-f]{6}$/i.test(b.secondary)){
   accent=b.secondary;
   strategy=await assess({...planBrief,secondary:textColor(b.primary)});
 }
 if(strategy.review_required!==false)return {version:VERSION,requestId,status:'review_required',reasons:strategy.reasons};
 if(strategy.approved!==true)throw new Error('Plan not approved');
 if(creative){const result=await composeCreative({prompt,language,brief:b,strategy,creative});
 if(graphic&&result.status==='generated'){
   try {
    result.kit=enhance(result.kit,graphic,prompt);
    const regenerate=async(slot,attempt)=>{
     const revision=(creative.revision??0)+attempt;
     if(revision>2147483647)return null;
     const revised=await composeCreative({prompt,language,brief:b,strategy,creative:{...creative,slot,revision}});
     if(revised.status!=='generated')return null;
     return enhance(revised.kit,graphic,prompt).variants[0];
    };
    if(creative.slot===undefined){
    const refined=qualityRetryRequested(prompt)?await refineCandidates(result.kit.variants,(slot,attempt)=>regenerate(slot,attempt+6)):{variants:result.kit.variants,attempts:0,accepted:0};
    const directed=artDirectionRequested(prompt)?await directArt(refined.variants,(slot,attempt)=>regenerate(slot,attempt+12),{budget:Math.max(0,3-refined.attempts)}):{variants:refined.variants,attempts:0,accepted:0};
    const variants=await diversify(directed.variants,regenerate);
    if(!variants)return {version:VERSION,requestId,status:'review_required',reasons:['creative_constraints'],qualityReview:{stage:'diversity'}};
    result.kit=attachCreativeRanking({...result.kit,variants,qualityRefinement:{attempts:refined.attempts,accepted:refined.accepted},artDirection:{attempts:directed.attempts,accepted:directed.accepted}});
   }
   let premiumGate=premiumGalleryGate(result.kit.variants);
   // Retry rejected slots without weakening the gallery acceptance criteria.
   if(premiumGate&&!premiumGate.acceptable&&creative.slot===undefined){
    const candidates=[...result.kit.variants];
    for(let attempt=0;attempt<6&&!premiumGate.acceptable;attempt++){
     const slot=premiumGate.rejected[0]?.index??candidates.findIndex((v,i)=>candidates.slice(0,i).some(p=>p.document?.creative?.architecture===v.document?.creative?.architecture));
     if(!Number.isInteger(slot)||slot<0||slot>=candidates.length)break;
     const revision=(creative.revision??0)+24+attempt;
     if(revision>2147483647)break;
     const revised=await composeCreative({prompt,language,brief:b,strategy,creative:{...creative,slot,revision}});
     if(revised.status!=='generated')continue;
     const replacement=enhance(revised.kit,graphic,prompt).variants[0];
     const trial=candidates.map((v,i)=>i===slot?replacement:v);
     const gate=premiumGalleryGate(trial);
     if(!gate||gate.rejected.some(e=>e.index===slot)||(!premiumGate.duplicate&&gate.duplicate))continue;
     const distinct=await diversify(trial,async()=>null);
     if(!distinct)continue;
     candidates[slot]=replacement;
     premiumGate=gate;
    }
    result.kit=attachCreativeRanking({...result.kit,variants:candidates});
   }
   if(premiumGate&&!premiumGate.acceptable)return {version:VERSION,requestId,status:'review_required',reasons:['creative_constraints'],qualityReview:premiumGate};
   const checked=await automaticQuality(result.kit.variants,(slot,attempt)=>regenerate(slot,32+attempt));
   if(!checked.report.acceptable)return {version:VERSION,requestId,status:'review_required',reasons:['creative_constraints'],qualityReview:checked.report};
   result.kit=attachCreativeRanking({...result.kit,variants:checked.variants,automaticQuality:checked.report});
   const gate=finalQualityGate(result.kit.variants);
   if(gate.eligibleCount!==gate.total)return {version:VERSION,requestId,status:'review_required',reasons:['creative_constraints'],qualityReview:{stage:'final_quality',...gate}};
   result.kit.qualityGate=gate;
   if(premiumGate)result.kit.premiumGalleryGate=premiumGalleryGate(result.kit.variants);
   result.kit.masterpieceReview=masterpieceReview(result.kit.variants);
   result.kit.designCritique=designCritique(result.kit.variants);
   result.kit.brandPresentation=brandPresentation(result.kit);
   const docs=result.kit.variants.map(v=>({symbol:v.symbol,document:v.document}));
    if(Buffer.byteLength(JSON.stringify([docs,docs[0]]))>1750000)throw RangeError('graphic_budget');
   }catch(e){if(!['graphic_budget','type_budget','missing_glyph','graphic_outside_artboard'].includes(e.message))throw e;
    return {version:VERSION,requestId,status:'review_required',reasons:[e.message]}}
  }
 return {version:VERSION,requestId,...result};}
 const kit=brandKit({name:b.name,primary:strategy.primary??b.primary??undefined,
   secondary:accent??strategy.secondary??b.secondary??undefined,motif,prompt:briefText,theme,catalogId});
 return {version:VERSION,requestId,status:'generated',kit};
 }});
}
