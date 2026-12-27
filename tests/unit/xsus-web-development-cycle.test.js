import {it,expect} from 'vitest';import {webcrypto} from 'node:crypto';
import {checkedDevelopmentCycle,checkedSavedDevelopment} from '../../assets/js/xsus-web/workspace/development-cycle-view.mjs';
import {sourceDigest} from '../../assets/js/xsus-web/workspace/self-repair-cycle-view.mjs';
const id='11111111-1111-4111-8111-111111111111',before={'index.html':'<main>Before</main>'},after={'index.html':'<main>After</main>'};
const opt={version:1,mode:'target-aware-runtime-delivery',sourceRevision:1,sourceChanged:false,beforeBytes:1100,afterBytes:1000,savedBytes:100,removedScripts:1,pages:[{path:'index.html',beforeBytes:1100,afterBytes:1000,savedBytes:100,removed:['search']}]};
const backend={version:1,projectId:id,sourceRevision:1,mode:'isolated-development-candidate',productionDataChanged:false,externalRequests:false,collections:0,status:'not_applicable',counts:{passed:0,failed:0,inconclusive:0,notApplicable:1},tests:[{code:'source-contract',status:'not_applicable',reason:'not_applicable'}]};
it('binds every development stage to exact saved and candidate bytes; rejects forged, stale or failed backend evidence',async()=>{
 const plan={sourceRevision:1,staticPassed:true,pages:['index.html'],issues:[]},raw={version:1,projectId:id,sourceRevision:1,mode:'verified-development',sourceDigest:await sourceDigest(before,webcrypto),candidateDigest:await sourceDigest(after,webcrypto),sourcePassed:true,repairAttempts:0,backend,optimization:opt,readyForBrowser:true,browserRequired:true,saved:false,publicationAuthorized:false};
 expect(await checkedDevelopmentCycle(raw,before,after,plan,null,webcrypto)).toEqual(raw);
 for(const bad of [{...raw,saved:true},{...raw,candidateDigest:raw.sourceDigest},{...raw,backend:{...backend,productionDataChanged:true}},{...raw,optimization:{...opt,savedBytes:999}},{...raw,readyForBrowser:false},{...raw,repairAttempts:1}])await expect(checkedDevelopmentCycle(bad,before,after,plan,null,webcrypto)).rejects.toThrow();
 const failed={...raw,sourcePassed:false,backend:null,optimization:null,readyForBrowser:false};expect(await checkedDevelopmentCycle(failed,before,after,{...plan,staticPassed:false},null,webcrypto)).toEqual(failed)
});
it('saved server proof is revision-scoped and does not claim independent browser attestation',async()=>{
 const proof={version:1,baseRevision:1,candidateDigest:await sourceDigest(after,webcrypto),backendStatus:'not_applicable',backendChecks:0,optimizedBytesSaved:100,renderedPages:1,proof:'server-preflight-and-preview'};
 expect(checkedSavedDevelopment(proof,2,after)).toEqual(proof);expect(()=>checkedSavedDevelopment(proof,3,after)).toThrow();expect(()=>checkedSavedDevelopment({...proof,proof:'browser-certified'},2,after)).toThrow();
});
