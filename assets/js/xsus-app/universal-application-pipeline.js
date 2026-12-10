import {compileNaturalApplicationSpec} from "./application-spec-compiler.js";
import {compileCustomRelationshipDraft,compileRelationshipDraft} from "./relationship-compiler.js";
import {compileBusinessWorkflowDraft} from "./business-workflow-compiler.js";
import {compileNavigationDraft} from "./application-navigation-compiler.js";
import {repairApplicationArchitecture} from "./application-architecture-repair.js";
export function compileUniversalApplicationDraft(goal,{language="en",plan}={}){
 const blocked=(reason)=>({status:"review_required",reason,executable:false,sideEffects:false,requiresReview:true});
 if(typeof goal!=="string"||goal.length>2000||plan?.plan?.dependencyGraphValid!==true||plan?.safety?.executable!==false||plan?.safety?.sideEffects!==false)return blocked("invalid_plan");
 let spec=compileNaturalApplicationSpec(goal,{language,plan});
 if(!spec)return blocked("unsupported_application");
 const explicitRelations=/^\s*(?:relation|lidhje)\s*:/imu.test(goal);
 const relations=explicitRelations?compileCustomRelationshipDraft(goal,spec):compileRelationshipDraft(goal,spec);
 if(explicitRelations&&!relations)return blocked("invalid_relationship");
 if(relations)spec=relations;
 const explicitWorkflow=/^\s*(?:workflow|rrjedhë|processus)\s*:/imu.test(goal);
 const workflow=explicitWorkflow?compileBusinessWorkflowDraft(goal,spec):undefined;
 if(explicitWorkflow&&!workflow)return blocked("invalid_workflow");
 const navigation=compileNavigationDraft(goal,spec);
 if(!navigation)return blocked("invalid_navigation");
 const result=repairApplicationArchitecture({spec,navigation,...(workflow?{workflow}:{})});
 if(!result.verification.valid)return {...blocked("invalid_architecture"),verification:result.verification};
 return {status:"draft_ready",executable:false,sideEffects:false,requiresReview:true,draft:result.draft,verification:result.verification,changes:result.changes};
}
