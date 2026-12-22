import {isWorkerProfile} from "./android-business-modules.js";
import {createHash,randomUUID} from "node:crypto";
import {requestAndroidWorkerHttps} from "./android-worker-https.js";
import {createCoreTransport} from "./android-core-transport.js";
import {orchestrateAndroidBuild} from "./android-triple-core-orchestrator.js";
export function createRemoteAndroidCompiler({endpoint,token,fetchImpl=requestAndroidWorkerHttps,timeoutMs=660000}={}){
 const url=new URL(endpoint);
 if(url.protocol!=="https:"||url.username||url.password||url.search||url.hash||typeof token!=="string"||!/^[A-Za-z0-9._~-]{32,256}$/.test(token)||!Number.isInteger(timeoutMs)||timeoutMs<1000||timeoutMs>900000)throw Error("Invalid worker configuration");
 return async (input,options,context)=>{
  if(!["single_screen","bottom_bar"].includes(options.navigation))throw Error("Unsupported navigation");
  if(options.profile!==undefined&&!isWorkerProfile(options.profile))throw Error("Invalid Android profile");
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),timeoutMs);
  try{
   const response=await fetchImpl(url.href,{method:"POST",redirect:"error",signal:controller.signal,headers:{"Content-Type":"application/json","Authorization":"Bearer "+token,...(typeof context?.requestId==="string"&&/^[a-f0-9-]{36}$/.test(context.requestId)?{"X-Request-ID":context.requestId}:{})},body:JSON.stringify({...input,...(options.design?{design:options.design}:{}),...(isWorkerProfile(options.profile)?{profile:options.profile}:{}),minSdk:options.minSdk,theme:options.theme,primarySeed:options.primarySeed,...(options.navigation==="bottom_bar"?{navigation:"bottom_bar"}:{})})});
   console.info("[android-remote] worker_http",response.status);
   const digest=response.headers.get("x-xsus-sha256");
   if(!response.ok||response.headers.get("content-type")!=="application/octet-stream"||response.headers.get("x-xsus-artifact-status")!=="compiled_pending_verification"||!/^[a-f0-9]{64}$/.test(digest??"")||!response.body){await response.body?.cancel();throw Error("Invalid worker response");}
   const reader=response.body.getReader(),chunks=[];let size=0;
   try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>128*1024*1024){await reader.cancel();throw Error("Artifact too large");}chunks.push(Buffer.from(value));}}finally{reader.releaseLock();}
   const bytes=Buffer.concat(chunks);
   if(size<4||bytes.subarray(0,4).toString("hex")!=="504b0304"||createHash("sha256").update(bytes).digest("hex")!==digest)throw Error("Artifact integrity failure");
   return {kind:"apk",variant:"debug",bytes,size,sha256:digest,signatureVerified:false,installationVerified:false,...(response.headers.get('x-xsus-worker-verification')==='signature-package-launcher'?{workerVerification:{applicationId:input.applicationId,sha256:digest,signatureVerified:true,applicationIdVerified:true,launcherVerified:true}}:{})};
  }finally{clearTimeout(timer);}
 };
}
export function createRemoteAndroidOrchestrator({env=process.env,authorize,fetchImpl,compilerFetchImpl=fetchImpl??requestAndroidWorkerHttps}={}){
 if(env.XSUS_ANDROID_ORCHESTRATION_ENABLED!=="true")return null;
 if(typeof authorize!=="function")throw Error("Trusted authorization required");
 const planning=createCoreTransport({endpoint:env.XSUS_ANDROID_PLANNING_URL,token:env.XSUS_ANDROID_PLANNING_TOKEN,fetchImpl});
 const reviewTransport=createCoreTransport({endpoint:env.XSUS_ANDROID_REVIEW_URL,token:env.XSUS_ANDROID_REVIEW_TOKEN,fetchImpl});
 const compiler=createRemoteAndroidCompiler({endpoint:env.XSUS_ANDROID_BUILD_URL,token:env.XSUS_ANDROID_BUILD_TOKEN,fetchImpl:compilerFetchImpl});
 return async (input,{requestId=randomUUID(),design}={})=>{
  const context={requestId:typeof requestId==="string"&&/^[a-f0-9-]{36}$/.test(requestId)?requestId:randomUUID()};
  const trace=(stage,operation)=>async (...args)=>{
   const start=Date.now();
   try{
    const result=await operation(...args);
    console.info("[xsus-core] completed",context.requestId,stage,Date.now()-start);
    return result;
   }catch(error){
    console.warn("[xsus-core] failed",context.requestId,stage,Date.now()-start);
    throw error;
   }
  };
  const draft=await trace("future_plan",v=>planning(v,context))(input);
  if(draft.execution_authorized!==false)throw Error("Invalid planning authorization");
  if(draft.status!=="draft_ready")return {status:"review_required",issues:["planning_not_ready"]};
  const proposed=draft.plan?.functional?.ui?.android;
  if(proposed?.project_id!==input.project_id||proposed?.application_id!==input.application_id||
     proposed?.display_name!==input.display_name.trim()||proposed?.min_sdk!==input.min_sdk)
   throw Error("Plan does not match the approved Android target");
  const reviewedSpec=draft.reviewRequest?.specification;
  const reviewedFeatures=reviewedSpec?.application?.features;
  const plannedFeatures=proposed?.features;
  if(!Array.isArray(reviewedFeatures)||!Array.isArray(plannedFeatures)||
     (plannedFeatures.length>1 && plannedFeatures.includes("task_management")===false && JSON.stringify(reviewedFeatures)!==JSON.stringify(plannedFeatures))||
     JSON.stringify([...reviewedFeatures].sort())!==JSON.stringify([...plannedFeatures].sort())||
     (draft.plan.functional.ui.navigation==="bottom_bar")!==(reviewedSpec.design?.options?.includes("bottom_navigation")===true))
   throw Error("Build options do not match the Hyper review snapshot");
  return orchestrateAndroidBuild(input,{
   design,
   planProject:async()=>draft,
   reviewTransport:trace("hyper_review",request=>reviewTransport(request,context)),
   authorize,
   compiler:trace("android_build",(target,options)=>compiler(target,options,context))
  });
 };
}
