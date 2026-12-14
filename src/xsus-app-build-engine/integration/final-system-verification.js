import {validateApplicationGeneration} from "./application-generation-validation.js";
import {createBuildFingerprint} from "./build-deployment-validation.js";
export function verifyFinalSystem(){
 const generation=validateApplicationGeneration();
 const scenarios=generation.results.map(({sector,passed,manifest})=>{
  if(!passed||!manifest)return {sector,passed:false,fingerprint:null};
  try{return {sector,passed:true,fingerprint:createBuildFingerprint(manifest)};}
  catch{return {sector,passed:false,fingerprint:null};}
 });
 const preliminaryPassed=generation.passed===true&&scenarios.length===5&&scenarios.every(s=>s.passed);
 const productionBlockers=["live-core-contracts","natural-language-end-to-end","persistent-database-and-business-logic","browser-functional-security-tests","trusted-build-and-deployment-evidence","distributed-authorization-and-reliability","public-interface-integration","full-regression-confirmation"];
 return {phase:"V",scenarios,preliminaryPassed,productionBlockers,productionReady:false,releaseAuthorized:false,scope:"static-generation-and-manifest-verification"};
}
