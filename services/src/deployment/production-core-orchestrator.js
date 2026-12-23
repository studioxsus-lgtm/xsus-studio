import {savedLinked} from "../../../assets/js/xsus-app/linked-schema.js";
import {randomUUID} from "node:crypto";
import {createCoreTransport} from "../build-worker/android-core-transport.js";
import {createRemoteAndroidOrchestrator} from "../build-worker/android-remote-orchestrator.js";
import {verifyGeneratedPreview} from "../build-worker/preview-verification.js";
import {validateUnifiedAppSpec} from "../build-worker/unified-app-spec.js";
import {compileApplicationSpec} from "../../../assets/js/xsus-app/application-spec-compiler.js";
import {isPersistedBuilderProjectId} from "./project-id-contract.js";

export function readSavedProjectGoal(snapshot){
 const linked=snapshot?.version===1&&savedLinked(snapshot.session?.generatedFiles);
 if(linked)return linked.goal;
 let goal=snapshot?.goal;
 if(snapshot?.version===1&&typeof goal==="string"&&!goal.trim()&&Array.isArray(snapshot.session?.messages)){
  let first,current,generated;
  for(const entry of snapshot.session.messages.slice(0,2000)){
   if(entry?.role==="user"){current=entry;first??=entry;}
   else if(entry?.role==="assistant"&&(entry.text==="Application generated. Open Code or Preview to inspect index.html, styles.css and main.js."||entry.text?.startsWith?.("Parapamja është gati.")))generated=current;
  }
  const text=(generated??first)?.text;
  if(typeof text==="string")goal=text.split(/\r?\n\r?\n/,1)[0].trim();
 }
 return typeof goal==="string"&&goal.trim()&&goal.length<=2000?goal.trim():null;
}

export function productionAllowedOrigins(value, fallback=[]){
 if(value===undefined)return fallback;
 if(typeof value!=="string")throw new TypeError("Invalid origin configuration");
 const origins=value.split(",").map(x=>x.trim()).filter(Boolean);
 for(const origin of origins){
  const u=new URL(origin);
  if(u.protocol!=="https:"||u.origin!==origin)throw new TypeError("Expected exact HTTPS origin");
 }
 return [...new Set(origins)];
}

// Existing independent Core protocols are kept intact; all credentials stay in
// the deployment service. Static review and approved Android compilation are
// deliberately separate: reviewing a Web project never starts an APK build.
export function createProductionCoreOrchestrator({env=process.env,fetchImpl}={}){
 const workerUrl=env.XSUS_BUILD_WORKER_URL;
 const previewEnabled=Boolean(workerUrl&&env.XSUS_BUILD_WORKER_SHARED_SECRET);
 let sendPreview;
 if(previewEnabled){
  const u=new URL(workerUrl);
  if(u.protocol!=="https:"||u.username||u.password||u.search||u.hash||u.pathname!=="/")
   throw new TypeError("Invalid build worker base URL");
  sendPreview=createCoreTransport({endpoint:new URL("/internal/static-preview",u),token:env.XSUS_BUILD_WORKER_SHARED_SECRET,
   fetchImpl,timeoutMs:30000,maxResponseBytes:2*1024*1024});
 }
 async function preview(request){
  if(!sendPreview)throw Error("Build worker not configured");
  const requestId=randomUUID();
  const result=await sendPreview(request,{requestId});
  if(result.kind!=="static-preview"||result.requiresReview!==true)throw Error("Invalid build worker response");
  verifyGeneratedPreview(result.files,{unifiedSpec:request.unifiedSpec,compositeSpec:request.compositeSpec});
  console.info("[xsus-core] preview_verified",requestId);
  return result;
 }
 return Object.freeze({
  preview:previewEnabled?preview:undefined,
  createAndroidRun({authorize}){
   return createRemoteAndroidOrchestrator({env,authorize,fetchImpl});
  },
  createSavedProjectBuilder(client){
   if(typeof client?.from!=="function")throw TypeError("Owner-scoped client required");
   return async ({projectId,ownerId})=>{
    if(!isPersistedBuilderProjectId(projectId)||!isPersistedBuilderProjectId(ownerId))return null;
    const {data,error}=await client.from("xsus_builder_projects").select("id,owner_id,snapshot").eq("id",projectId).eq("owner_id",ownerId).maybeSingle();
    if(error||data?.id!==projectId||data?.owner_id!==ownerId)return null;
    const goal=readSavedProjectGoal(data.snapshot);
    if(!goal||!previewEnabled)return null;
    // Do not guess missing requirements or use client-supplied artifact bytes.
    // The deployed worker receives only a validated, explicitly described spec.
    const language=/^titulli\s*:/im.test(goal)?"sq":/^titre\s*:/im.test(goal)?"fr":"en";
    const declarations=goal.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
    if(declarations.some(x=>!/^(?:title|titulli|titre|page|faqe|module|modul)\s*:/i.test(x))||
       declarations.filter(x=>/^(?:title|titulli|titre)\s*:/i.test(x)).length!==1)return null;
    const spec=compileApplicationSpec(goal,{language});
    if(!spec)return null;
    const unifiedSpec=validateUnifiedAppSpec(spec);
    const artifact=await preview({name:unifiedSpec.title,unifiedSpec});
    return Object.fromEntries(artifact.files.map(f=>[f.path,f.content]));
   };
  }
 });
}
