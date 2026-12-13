import {generateQualityControlledProject} from "./quality-controlled-generation.js";
const sectors=Object.freeze({restaurant:["menu","orders","reservations"],hotel:["rooms","reservations","customers"],retail:["products","inventory","orders"],services:["appointments","customers","invoices"],tasks:["tasks","calendar","reports"]});
export function validateApplicationGeneration(){
 const results=[];
 for(const [sector,features] of Object.entries(sectors)){
  const ids=["home",...features];
  const proposal={name:sector,slug:sector,modules:ids.map(id=>({id,kind:"page"})),routes:ids.map(id=>({id,moduleId:id,path:id==="home"?"/":"/"+id})),options:{components:Object.fromEntries(features.map(id=>[id,[{id:"overview",kind:"card",title:id,text:"Section overview"}]]))},qualityRequirements:{requiredPages:ids,requiredComponents:features.map(pageId=>({pageId,componentId:"overview"}))}};
  try{
   const result=generateQualityControlledProject(proposal);
   results.push({sector,features,passed:result.quality.preliminaryQualityPassed,manifest:result.manifest});
  }catch{results.push({sector,features,passed:false,manifest:null});}
 }
 return {results,passed:results.every(r=>r.passed),scope:"static-multi-page-fixtures",naturalLanguageGenerationVerified:false,businessLogicVerified:false,databaseVerified:false,productionReady:false};
}
