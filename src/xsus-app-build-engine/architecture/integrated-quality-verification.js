import {reviewFunctionalQuality} from "./functional-quality-intelligence.js";
import {testGeneratedApplication} from "./automated-application-testing.js";
import {reviewGeneratedSecurity} from "./generated-security-review.js";
import {reviewApplicationPerformance} from "./performance-quality-review.js";
export function verifyIntegratedQuality(input,{requirements={},budgets={},artifact}={}){
 const reports={},stages=[],blockers=[];
 function stage(name,run,accept){
  try{
   const report=run();reports[name]=report;
   const passed=accept(report)===true;
   stages.push({name,status:passed?"passed":"failed"});
   if(!passed)blockers.push({stage:name,code:"quality-gate-failed"});
   return passed;
  }catch{
   stages.push({name,status:"failed"});blockers.push({stage:name,code:"quality-check-error"});return false;
  }
 }
 const functional=stage("functional",()=>reviewFunctionalQuality(input,requirements),r=>r.structuralValidationPassed&&r.unsupportedModules.length===0);
 const security=stage("integrity",()=>reviewGeneratedSecurity(input,artifact),r=>r.artifactIntegrityPassed);
 stage("performance",()=>reviewApplicationPerformance(input,budgets),r=>r.budgetPassed);
 if(functional&&security)stage("runtime",()=>testGeneratedApplication(input),r=>r.passed);
 else stages.push({name:"runtime",status:"skipped"});
 return {reports,stages,blockers,preliminaryQualityPassed:blockers.length===0&&stages.every(s=>s.status==="passed"),browserVerified:false,securityVerified:false,productionReady:false,requiresReview:true};
}
