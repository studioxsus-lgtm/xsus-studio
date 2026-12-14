import {reviewIndustry} from "./industry-intelligence.js";
import {reviewRequestEvidence} from "./request-semantic-review.js";
import {reviewApplicationIntent} from "./application-intent-evidence.js";
import {reviewModuleFeatures} from "./module-feature-review.js";
import {reviewWorkflowEvidence} from "./workflow-evidence.js";
import {reviewBusinessRules} from "./business-rule-evidence.js";
import {reviewIntentContext} from "./intent-context-review.js";
import {resolveRequirements} from "./requirement-resolution.js";
import {reviewFeatureDependencies} from "./feature-dependencies.js";
import {assessSpecificationQuality} from "./specification-quality.js";
export function analyzeApplicationRequest(prompt,specification){
 const requestEvidence=reviewRequestEvidence(prompt,specification.language??"en");
 const applicationIntent=reviewApplicationIntent(requestEvidence);
 const moduleReview=reviewModuleFeatures(specification,requestEvidence);
 const industryReview=reviewIndustry(requestEvidence,moduleReview);
 const workflowReview=reviewWorkflowEvidence(requestEvidence,applicationIntent,moduleReview);
 const businessRuleReview=reviewBusinessRules(requestEvidence,moduleReview);
 const intentReview=reviewIntentContext(specification,requestEvidence);
 const requirementResolution=resolveRequirements(specification,requestEvidence,intentReview);
 const dependencyReview=reviewFeatureDependencies(specification.features,specification.dependencies);
 const specificationQuality=assessSpecificationQuality(specification,{intentReview,requirementResolution,dependencyReview});
 const reviewReasons=Object.freeze(Object.entries({industry:industryReview.reviewRequired,quality:specificationQuality.status==="review-required",intent:intentReview.reviewRequired,requirements:requirementResolution.reviewRequired,dependencies:dependencyReview.reviewRequired,businessRules:businessRuleReview.reviewRequired,relationships:moduleReview.suggestedRelationships.length>0,workflows:workflowReview.steps.length>0}).filter(([,required])=>required).map(([reason])=>reason));
 return Object.freeze({version:"1.0.0",advisory:true,verified:false,reviewRequired:reviewReasons.length>0,reviewReasons,industryReview,requestEvidence,applicationIntent,moduleReview,workflowReview,businessRuleReview,intentReview,requirementResolution,dependencyReview,specificationQuality});
}
