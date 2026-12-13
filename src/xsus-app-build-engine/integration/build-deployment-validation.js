import {createHash} from "node:crypto";
import {validateBuildManifest} from "../build/build-manifest.js";
const hash=value=>createHash("sha256").update(value,"utf8").digest("hex");
export function createBuildFingerprint(input){
 const manifest=validateBuildManifest(input);
 const files=manifest.files.map(f=>({path:f.path,bytes:Buffer.byteLength(f.content,"utf8"),sha256:hash(f.content)})).sort((a,b)=>a.path<b.path?-1:a.path>b.path?1:0);
 return {project:manifest.project,files,sha256:hash(JSON.stringify([manifest.project,files]))};
}
export function validateBuildDeployment(input,receipt){
 const fingerprint=createBuildFingerprint(input);
 const blockers=[];
 if(!receipt||receipt.project!==fingerprint.project)blockers.push("project-mismatch");
 if(receipt?.sha256!==fingerprint.sha256)blockers.push("digest-mismatch");
 if(receipt?.status!=="built")blockers.push("build-status-unconfirmed");
 return {fingerprint,blockers,receiptConsistent:blockers.length===0,buildExecutionVerified:false,deploymentVerified:false,productionReady:false,requiresTrustedRuntimeEvidence:true};
}
