import {planApplicationExpansion} from "./application-expansion-intelligence.js";
import {evolveApplicationFeatures} from "./feature-evolution-engine.js";
import {evolveArchitecture} from "./architecture-evolution.js";
import {reviewEvolutionCompatibility} from "./evolution-compatibility.js";
import {generateStaticApp} from "../generator/code-generator.js";
export function verifyApplicationEvolution(input,{features=[],edits=[],expansion,previousEntities=[],nextEntities=previousEntities,fromVersion=0}={}){
 const blockers=[],stages=[];
 let draft=structuredClone(input);
 try{
  if(!Array.isArray(features)||!Array.isArray(edits))throw new TypeError("Invalid evolution request");
  if(features.length){
   const result=planApplicationExpansion(draft,features);
   if(result.blockers.length)throw new TypeError("Expansion blocked");
   if(result.preview)draft=result.preview;
   stages.push("expansion");
  }
  if(expansion!==undefined){draft=evolveArchitecture(draft,expansion);stages.push("architecture");}
  if(edits.length){draft=evolveApplicationFeatures(draft,edits).preview;stages.push("features");}
  const compatibility=reviewEvolutionCompatibility(input,draft,{previousEntities,nextEntities,fromVersion});
  blockers.push(...compatibility.blockers);
  stages.push("compatibility");
  if(!blockers.length){
   const artifact=generateStaticApp(draft.architecture,draft.options);
   return {stages,blockers,preview:{architecture:draft.architecture,options:draft.options??{},dependencies:draft.dependencies??[],artifact},migration:compatibility.migration,backupRequired:compatibility.backupRequired,structuralValidationPassed:true,requiresApproval:true,persisted:false,published:false,dataPreservationVerified:false,productionReady:false};
  }
 }catch{blockers.push({code:"evolution-validation-failed"});}
 return {stages,blockers,preview:null,migration:null,structuralValidationPassed:false,requiresApproval:true,persisted:false,published:false,dataPreservationVerified:false,productionReady:false};
}
