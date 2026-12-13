import {generateQualityControlledProject} from "./quality-controlled-generation.js";
import {analyzeApplicationRequest} from "../adapters/application-intelligence-pipeline.js";
import {validateProjectContext} from "../adapters/project-context.js";
import {assertLanguageAdapter} from "../adapters/contracts.js";
import {verifyApplicationArchitecture} from "../architecture/architecture-verification.js";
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
  const applicationIntelligence=interpreted ? analyzeApplicationRequest(prompt,interpreted.specification) : null;
  const proposal=await planner({ownerId,projectId,prompt,signal,...(projectContext?{projectContext}:{}),...(interpreted?{specification:interpreted.specification,...applicationIntelligence,applicationIntelligence}:{})});
  if(signal?.aborted)throw new Error("Generation cancelled");
  if(proposal?.architectureMode==="quality-controlled-v6")return generateQualityControlledProject(proposal).manifest;
  if(proposal?.architectureMode==="multi-page-v6")return verifyApplicationArchitecture(proposal,proposal.dependencies??[]).manifest;
  const architecture=createProjectArchitecture(proposal);
  const generated=generateStaticApp(architecture);
  return validateBuildManifest(generated);
 };
 return createXsusAppBuildBridge({authorize,generateProject,runtime,recordResult});
}
