import {verifyIntegratedQuality} from "../architecture/integrated-quality-verification.js";
import {createModuleIntegrationArchitecture} from "../architecture/module-integration-architecture.js";
import {validateBuildManifest} from "../build/build-manifest.js";
export function generateQualityControlledProject(proposal){
 const graph=createModuleIntegrationArchitecture(proposal,proposal.dependencies??[]);
 const input={architecture:graph.architecture,options:proposal.options??{}};
 const quality=verifyIntegratedQuality(input,{requirements:proposal.qualityRequirements??{},budgets:proposal.performanceBudgets??{}});
 if(!quality.preliminaryQualityPassed)throw new Error("Preliminary application quality gate failed");
 const manifest=validateBuildManifest(quality.reports.functional.artifact);
 return {manifest,quality,integrationOrder:graph.integrationOrder,productionReady:false};
}
