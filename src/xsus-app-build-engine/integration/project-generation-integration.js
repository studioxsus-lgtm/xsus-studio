import {reviewBusinessRules} from "../adapters/business-rule-evidence.js";
import {reviewWorkflowEvidence} from "../adapters/workflow-evidence.js";
import {reviewApplicationIntent} from "../adapters/application-intent-evidence.js";
import {reviewModuleFeatures} from "../adapters/module-feature-review.js";
import {assessSpecificationQuality} from "../adapters/specification-quality.js";
import {validateProjectContext} from "../adapters/project-context.js";
import {reviewFeatureDependencies} from "../adapters/feature-dependencies.js";
import {resolveRequirements} from "../adapters/requirement-resolution.js";
import {reviewIntentContext} from "../adapters/intent-context-review.js";
import {reviewRequestEvidence} from "../adapters/request-semantic-review.js";
import {assertLanguageAdapter} from "../adapters/contracts.js";
import {createProjectArchitecture} from "../architecture/project-architect.js";
import {generateStaticApp} from "../generator/code-generator.js";
import {validateBuildManifest} from "../build/build-manifest.js";
import {createXsusAppBuildBridge} from "./xsus-app-build-bridge.js";
export const PROJECT_GENERATION_INTEGRATION_VERSION="0.1.0";
/**
 * The planner is a trusted injected architecture producer, not a remote AI call.
 * Future and Hyper XSUS cores remain separate and are accessed only through adapters.
 */
export function createProjectGenerationIntegration({planner,authorize,runtime,recordResult,languageAdapter,loadProjectContext}={}){
 if(typeof planner!=="function")throw new TypeError("Trusted architecture planner required");
 if(languageAdapter!==undefined)assertLanguageAdapter(languageAdapter);
 if(loadProjectContext!==undefined&&typeof loadProjectContext!=="function")throw new TypeError("Invalid project context provider");
 const generateProject=async({ownerId,projectId,prompt,signal})=>{
  if(signal?.aborted)throw new Error("Generation cancelled");
  const snapshot=loadProjectContext ? await loadProjectContext({ownerId,projectId,signal}) : null;
  if(signal?.aborted)throw new Error("Generation cancelled");
  const projectContext=snapshot==null?null:validateProjectContext(snapshot,projectId);
  const interpreted=languageAdapter ? await languageAdapter.normalize({projectId,prompt,...(projectContext?{projectContext}:{})},{signal}) : null;
  if(signal?.aborted)throw new Error("Generation cancelled");
  if(languageAdapter && (!interpreted?.specification || typeof interpreted.specification.intent!=="string" || !Array.isArray(interpreted.specification.features)))throw new TypeError("Invalid interpreted project specification");
  const requestEvidence=interpreted ? reviewRequestEvidence(prompt,interpreted.specification.language??"en") : null;
  const applicationIntent=interpreted ? reviewApplicationIntent(requestEvidence) : null;
  const moduleReview=interpreted ? reviewModuleFeatures(interpreted.specification,requestEvidence) : null;
  const workflowReview=interpreted ? reviewWorkflowEvidence(requestEvidence,applicationIntent,moduleReview) : null;
  const businessRuleReview=interpreted ? reviewBusinessRules(requestEvidence,moduleReview) : null;
  const intentReview=interpreted ? reviewIntentContext(interpreted.specification,requestEvidence) : null;
  const requirementResolution=interpreted ? resolveRequirements(interpreted.specification,requestEvidence,intentReview) : null;
  const dependencyReview=interpreted ? reviewFeatureDependencies(interpreted.specification.features,interpreted.specification.dependencies) : null;
  const specificationQuality=interpreted ? assessSpecificationQuality(interpreted.specification,{intentReview,requirementResolution,dependencyReview}) : null;
  const proposal=await planner({ownerId,projectId,prompt,signal,...(projectContext?{projectContext}:{}),...(interpreted?{specification:interpreted.specification,requestEvidence,intentReview,requirementResolution,dependencyReview,specificationQuality,moduleReview,applicationIntent,workflowReview,businessRuleReview}:{})});
  if(signal?.aborted)throw new Error("Generation cancelled");
  const architecture=createProjectArchitecture(proposal);
  const generated=generateStaticApp(architecture);
  return validateBuildManifest(generated);
 };
 return createXsusAppBuildBridge({authorize,generateProject,runtime,recordResult});
}
