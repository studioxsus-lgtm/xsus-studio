import test from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import {once} from "node:events";
import {createHash} from "node:crypto";
import {createBuildWorkerServer} from "../../build-worker/standalone-worker.js";
import {startStandaloneDeploymentServer} from "../standalone-server.js";
import {productionAllowedOrigins} from "../production-core-orchestrator.js";

const env={PORT:"0",XSUS_APP_ALLOWED_ORIGINS:"https://www.xsusstudio.com,https://xsusstudio.com",
 XSUS_APP_SUPABASE_URL:"https://test-fixture.supabase.co",XSUS_APP_SUPABASE_PUBLISHABLE_KEY:"sb_publishable_fixture",
 XSUS_BUILD_WORKER_URL:"https://worker-fixture.onrender.com",XSUS_BUILD_WORKER_SHARED_SECRET:"s".repeat(40),
 XSUS_ANDROID_PLANNING_URL:"https://future-fixture.onrender.com/internal/android/plan",XSUS_ANDROID_PLANNING_TOKEN:"p".repeat(40),
 XSUS_ANDROID_REVIEW_URL:"https://hyper-fixture.onrender.com/internal/android/review",XSUS_ANDROID_REVIEW_TOKEN:"r".repeat(40),
 XSUS_ANDROID_BUILD_URL:"https://android-fixture.onrender.com/internal/android/build",XSUS_ANDROID_BUILD_TOKEN:"b".repeat(40),
 XSUS_ANDROID_ORCHESTRATION_ENABLED:"true",XSUS_ANDROID_ARTIFACT_DELIVERY_ENABLED:"true"};
const origin="https://www.xsusstudio.com",access="a".repeat(40),owner="22222222-2222-4222-8222-222222222222",project="11111111-1111-4111-8111-111111111111";
const sha=bytes=>createHash("sha256").update(bytes).digest("hex");
const apk=Buffer.from("504b030400000000","hex"); // Wire-format fixture, not an installed or compiled APK.
const nativeFetch=globalThis.fetch;
async function listen(server){
 server.listen(0,"127.0.0.1");await once(server,"listening");
 return "http://127.0.0.1:"+server.address().port;
}
async function fixture(use,{stale=false,wrongTarget=false,reject=false}={}){
 const stages=[],trace=[];
 let snapshot={goal:"Titulli: Logjistika\nFaqe: Klientë: Emri(tekst)!\nFaqe: Dërgesa: Referenca(tekst)!"};
 let savedReads=0;
 const readOwned=()=>({id:project,owner_id:owner,snapshot:{...snapshot,...(stale&&savedReads>1?{revision:2}:{})}});
 const worker=createBuildWorkerServer({sharedSecret:env.XSUS_BUILD_WORKER_SHARED_SECRET,previewEnabled:true});
 const workerUrl=await listen(worker);
 const peer=http.createServer(async(req,res)=>{
  const reply=(status,x)=>{res.writeHead(status,{"content-type":"application/json"});res.end(JSON.stringify(x));};
  if(req.url==="/auth/v1/user")return reply(200,{id:owner});
  if(req.url.startsWith("/rest/v1/xsus_builder_projects?")){
   const p=new URL(req.url,"http://local").searchParams;
   if(p.get("id")!=="eq."+project||p.get("owner_id")!=="eq."+owner)return reply(406,{});
   if(p.get("select").endsWith(",snapshot"))savedReads++;
   return reply(200,readOwned());
  }
  const route=Object.fromEntries(["PLANNING","REVIEW","BUILD"].map(k=>[new URL(env["XSUS_ANDROID_"+k+"_URL"]).pathname,k]))[req.url];
  if(!route||req.headers.authorization!=="Bearer "+env["XSUS_ANDROID_"+route+"_TOKEN"])return reply(401,{});
  const body=JSON.parse(Buffer.concat(await Array.fromAsync(req)).toString());
  stages.push(route);trace.push(req.headers["x-request-id"]);
  const binding={schema_version:"1.0",project_id:project,revision:1,snapshot_digest:"a".repeat(64)};
  if(route==="PLANNING"){
   if(body.project_id!==project||!body.prompts[0].includes("Logjistika"))return reply(400,{});
   const plan={functional:{ui:{android:{...binding,application_id:wrongTarget?"com.xsus.other":body.application_id,display_name:body.display_name,min_sdk:body.min_sdk,features:["task_management"]},
      navigation:"bottom_bar",style:"modern",motion:"system",adaptive_layout:false,typography:"material_default",design_system:"material3",toolkit:"jetpack_compose",theme:"system",primary_seed:"#2563eb"}},storage:["atomic_json"],database:[],requested_controls:[],suggested_controls:[],permissions:[],unresolved:[],execution_authorized:false};
   return reply(200,{status:"draft_ready",execution_authorized:false,plan,reviewRequest:{...binding,operation:"project.review",source:"future-xsus-core",destination:"hyper-xsus-core",execution_authorized:false,specification:{project_id:project,revision:1,application:{platform:"android",features:["task_management"]},design:{options:["bottom_navigation"]}}}});
  }
  if(route==="REVIEW")return reply(200,{...binding,status:reject?"rejected":"accepted",findings:[]});
  if(body.navigation!=="bottom_bar"||body.applicationId!=="com.xsus.tasks")return reply(400,{});
  res.writeHead(200,{"content-type":"application/octet-stream","x-xsus-sha256":sha(apk),"x-xsus-artifact-status":"compiled_pending_verification","x-xsus-worker-verification":"signature-package-launcher"});
  res.end(apk);
 });
 const peerUrl=await listen(peer);
 const known=new Set([env.XSUS_APP_SUPABASE_URL,...["PLANNING","REVIEW","BUILD"].map(k=>new URL(env["XSUS_ANDROID_"+k+"_URL"]).origin)]);
 globalThis.fetch=(input,init)=>{
  const url=new URL(String(input)), target=url.origin===env.XSUS_BUILD_WORKER_URL?workerUrl:known.has(url.origin)?peerUrl:null;
  if(!target)throw Error("Unexpected origin in isolated test");
  return nativeFetch(target+url.pathname+url.search,init);
 };
 const api=startStandaloneDeploymentServer({env,fetchImpl:globalThis.fetch});
 await once(api,"listening");
 const request=(path,{method="POST",body,auth=access,override=origin}={})=>nativeFetch("http://127.0.0.1:"+api.address().port+path,{method,headers:{origin:override,"content-type":"application/json",...(auth?{authorization:"Bearer "+auth}:{}),...(method==="OPTIONS"?{"access-control-request-method":"POST","access-control-request-headers":"authorization,content-type"}:{})},body:body===undefined?undefined:JSON.stringify(body)});
 try{await use({request,stages,trace});}
 finally{globalThis.fetch=nativeFetch;await Promise.all([api,worker,peer].map(s=>new Promise(resolve=>{s.close(resolve);s.closeAllConnections();})));}
}
const submit=(request)=>request("/api/android/jobs",{body:{projectId:project,applicationId:"com.xsus.tasks",displayName:"Tasks",approved:true}});
async function complete(request){
 const response=await submit(request);assert.equal(response.status,202);
 const job=await response.json();
 for(let i=0;i<80;i++){
  const poll=await request("/api/android/jobs/"+job.id,{method:"GET"});
  assert.equal(poll.status,200);
  const x=await poll.json();
  if(!["queued","building","verifying"].includes(x.status))return x;
  await new Promise(resolve=>setTimeout(resolve,20));
 }
 throw Error("Job did not reach a terminal state");
}
test("exact public and staging origins; reject wildcard, path and HTTP",()=>{
 assert.deepEqual(productionAllowedOrigins(env.XSUS_APP_ALLOWED_ORIGINS),[origin,"https://xsusstudio.com"]);
 for(const invalid of ["*","https://www.xsusstudio.com/path","http://www.xsusstudio.com"])assert.throws(()=>productionAllowedOrigins(invalid));
});
test("real worker generates the owner-scoped Web artifacts for review; does not compile Android",()=>fixture(async({request,stages})=>{
 const r=await request("/api/projects/review",{body:{projectId:project}});
 assert.equal(r.status,200);
 assert.deepEqual(await r.json(),{status:"ready-for-review",reason:"STATIC_REVIEW_ONLY",deployed:false});
 assert.deepEqual(stages,[]);
}));
test("public entry coordinates all three configured peers and binds request trace, approval and digest",()=>fixture(async({request,stages,trace})=>{
 assert.equal((await request("/api/android/jobs",{method:"OPTIONS"})).status,204);
 assert.equal((await request("/api/android/jobs",{method:"OPTIONS",override:"https://untrusted.example"})).status,403);
 assert.equal((await request("/api/android/jobs",{body:{},auth:null})).status,401);
 const job=await complete(request);
 assert.equal(job.status,"verified_debug_apk");assert.equal(job.sha256,sha(apk));assert.equal(job.installationVerified,false);
 assert.deepEqual(stages,["PLANNING","REVIEW","BUILD"]);assert.deepEqual(trace,[job.id,job.id,job.id]);
 const bytes=await request("/api/android/artifacts/"+job.artifactId+"/download",{method:"GET"});
 assert.equal(bytes.status,200);assert.equal(sha(Buffer.from(await bytes.arrayBuffer())),job.sha256);
}));
test("does not start compilation after the saved project changes",()=>fixture(async({request,stages})=>{
 assert.equal((await complete(request)).status,"authorization_required");
 assert.deepEqual(stages,["PLANNING","REVIEW"]);
},{stale:true}));
test("rejects a changed package identity before Hyper or the compiler",()=>fixture(async({request,stages})=>{
 assert.equal((await complete(request)).status,"failed");
 assert.deepEqual(stages,["PLANNING"]);
},{wrongTarget:true}));
test("blocks a rejected Hyper review before compiling",()=>fixture(async({request,stages})=>{
 assert.equal((await complete(request)).status,"review_required");
 assert.deepEqual(stages,["PLANNING","REVIEW"]);
},{reject:true}));
