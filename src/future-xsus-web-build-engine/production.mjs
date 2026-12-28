import {createCoreRegeneration} from './core-regeneration.mjs';
import {createMaintenance} from './maintenance.mjs';
import {readRuntimeConfig} from './bootstrap.mjs';
import {createCoreTransport} from './core-transport.mjs';
import {createResilientTransport} from './resilience.mjs';
import {generateFromPrompt} from './intelligence.mjs';
import {createPersistentRuntime} from './persistent-runtime.mjs';
import {checkedPublicOrigin} from './publication.mjs';
import {createPersistentGateway} from './persistent-gateway.mjs';
import {createResourceGovernor,createResourceSampler} from './resource-governor.mjs';
import {createAbuseProtection,createAbuseReporter} from './abuse-protection.mjs';
import {createGenerationScheduler} from './generation-scheduler.mjs';
export function createIdentityVerifier({authUrl,publicKey,fetchImpl=globalThis.fetch}={}){
 const url=new URL(authUrl);
 if(url.protocol!=='https:'||url.username||url.password||url.search||url.hash||url.pathname!=='/'||typeof publicKey!=='string'||!publicKey.trim())throw TypeError('Invalid identity configuration');
 return async token=>{
 if(typeof token!=='string'||!token||token.length>8192||/\s/.test(token))return null;
 const response=await fetchImpl(new URL('/auth/v1/user',url),{headers:{apikey:publicKey,Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(5000)});
 if(response.status===401||response.status===403)return null;
 if(!response.ok)throw Error('Identity service unavailable');
 const user=await response.json();
 if(typeof user.id!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(user.id))return null;
 return {id:user.id};
 };
}
export async function createPersistentProduction({env,fetchImpl=globalThis.fetch,logDiagnostic=()=>{},logResource=()=>{},resourceSampler}={}){
 const config=readRuntimeConfig(env);
 for(const key of ['XSUS_DATA_DIRECTORY','XSUS_FUTURE_TOKEN','XSUS_HYPER_TOKEN'])if(typeof env[key]!=='string'||!env[key].trim())throw TypeError('Missing '+key);
 const verifyIdentity=createIdentityVerifier({authUrl:env.XSUS_AUTH_URL,publicKey:env.XSUS_AUTH_PUBLIC_KEY,fetchImpl});
 const transport=createResilientTransport(createCoreTransport({...config,getToken:async core=>core==='future'?env.XSUS_FUTURE_TOKEN:env.XSUS_HYPER_TOKEN,fetchImpl}));
 const resources=createResourceGovernor({sample:resourceSampler??createResourceSampler({directory:env.XSUS_DATA_DIRECTORY}),onSnapshot:logResource});
 await resources.refresh();
 const scheduler=createGenerationScheduler({maxActive:Math.min(2,config.maxConcurrent),maxQueued:4,maxOwnerQueued:2,acquireResource:()=>resources.acquireWork({waitForSlot:true}),onSnapshot:entry=>logDiagnostic({queue:entry})});
 const runtime=await createPersistentRuntime({directory:env.XSUS_DATA_DIRECTORY,publicOrigin:env.XSUS_PUBLIC_ORIGIN,verifyIdentity,generate:input=>generateFromPrompt(input,transport),regenerate:input=>createCoreRegeneration({transport,name:input.name,language:input.language})({...input,revision:input.expectedRevision}),maxJobs:config.maxJobs,maxConcurrent:Math.min(2,config.maxConcurrent),generationScheduler:scheduler});
 const abuse=createAbuseProtection();
 const gateway=createPersistentGateway({runtime,resources,abuse,onAbuse:createAbuseReporter({log:logDiagnostic}),managedGeneration:true,onIsolationDenial:denial=>logDiagnostic({event:'tenant_access_denied',...denial}),onGenerationFailure:failure=>logDiagnostic({event:'generation_rejected',...failure,registry:runtime.diagnostics().registry}),primaryHost:new URL(checkedPublicOrigin(env.XSUS_PUBLIC_ORIGIN)).hostname,maxBodyBytes:1048576,allowedOrigins:(env.XSUS_ALLOWED_ORIGINS||'').split(',').map(x=>x.trim()).filter(Boolean)});
 const maintenance=createMaintenance({work:async()=>{await runtime.cleanupTemporary();await resources.maintenance(()=>runtime.runBackupMaintenance())}});
 const hosting=createMaintenance({intervalMs:180000,work:()=>resources.maintenance(async()=>{const result=await runtime.runHostingMaintenance();if(result.custom.attempted+result.managed.attempted)logDiagnostic({event:'hosting_renewal',...result})})});
 const monitoring=createMaintenance({intervalMs:180000,work:()=>resources.maintenance(()=>runtime.runMonitorMaintenance())});
 return {server:gateway.server,port:config.port,stopAccepting:()=>{gateway.stopAccepting();scheduler.stop()},startMaintenance:()=>{resources.start();maintenance.start();monitoring.start();hosting.start();void hosting.run()},stopMaintenance:()=>Promise.all([maintenance.stop(),monitoring.stop(),hosting.stop(),resources.stop()]),diagnostics:()=>({ready:gateway.isReady(),...runtime.diagnostics(),http:gateway.metrics(),abuse:abuse.diagnostics(),cores:transport.diagnostics(),resources:resources.snapshot(),maintenance:maintenance.diagnostics(),monitoring:monitoring.diagnostics(),hosting:hosting.diagnostics()})};
}

