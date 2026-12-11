import {planDynamicArchitecture} from "./dynamic-architecture-planner.js";
import {createMultiPageArchitecture} from "./multi-page-architecture.js";
import {createModuleIntegrationArchitecture} from "./module-integration-architecture.js";
import {generateStaticApp} from "../generator/code-generator.js";
import {validateBuildManifest} from "../build/build-manifest.js";
export function verifyApplicationArchitecture(input,dependencies=[]){
 const pages=createMultiPageArchitecture(input);
 const integration=createModuleIntegrationArchitecture(pages.architecture,dependencies);
 const manifest=validateBuildManifest(generateStaticApp(pages.architecture));
 return Object.freeze({version:"1.0.0",architecture:pages.architecture,navigation:pages.navigation,integrationOrder:integration.integrationOrder,dependencies:integration.dependencies,manifest,structuralValidationPassed:true,requiresApproval:true,verified:false});
}
export function compileDynamicArchitectureDraft(input,dependencies=[]){
 return verifyApplicationArchitecture(planDynamicArchitecture(input).architecture,dependencies);
}
