import test from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
import {createPersistentRuntime} from '../../persistent-runtime.mjs';import {createPersistentGateway} from '../../persistent-gateway.mjs';import {createCoreRegeneration} from '../../core-regeneration.mjs';import {importArchive} from '../../archive-import.mjs';import {collectionSourceState} from '../../collection-source.mjs';import {sourceDigest} from '../../project-memory.mjs';import {combinedPrompt,generate,database} from '../fixtures/v9-typed-transfer-fixtures.mjs';import {transport} from '../fixtures/v9-typed-program-fixtures.mjs';
async function fixture(t,prompt,language='en'){
 const directory=await mkdtemp(join(tmpdir(),'xsus-v911-')),config={directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generate(input.prompt,input.language),regenerate:input=>createCoreRegeneration({transport,name:'QA development',language:input.language})({...input,revision:input.expectedRevision})},rt=await createPersistentRuntime(config),{server}=createPersistentGateway({runtime:rt,maxBodyBytes:1048576});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const id=(await rt.generate('owner',{name:'QA development',language,prompt})).job.id,files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
 const origin='http://127.0.0.1:'+server.address().port,base=origin+'/projects/'+id+'/',send=(path,input,token='owner')=>fetch(base+path,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(input)});
 return {rt,config,id,files,origin,send,language};
}
test('real candidate backend tests precede browser receipt; durable evidence and rollback preserve private records',async t=>{
 const {rt,config,id,files,origin,send}=await fixture(t,combinedPrompt('en'));
 const c=collectionSourceState(files).records.find(c=>c.schema.title===database.en.client);
 await rt.mutateCollections('owner',id,{action:'create',collectionId:c.id,sourceRevision:1,expectedRevision:0,requestId:randomUUID(),payload:{values:database.en.clientInput}});
 const before=await rt.getCollections('owner',id),req={prompt:'In tool "Quote", set range of "Hours" to 1..25.',language:'en',expectedRevision:1,files,executionAllowed:false,verifyProposal:true};
 assert.equal((await send('regenerate',req,'other')).status,404);
 const response=await send('regenerate',req);assert.equal(response.status,200,await response.clone().text());const candidate=await response.json(),cycle=candidate.developmentCycle;
 assert.equal(cycle.sourceDigest,sourceDigest(files));assert.equal(cycle.candidateDigest,sourceDigest(candidate.files));assert.equal(cycle.backend.mode,'isolated-development-candidate');assert.equal(cycle.backend.status,'passed');assert.equal(cycle.backend.collections,3);assert(cycle.backend.counts.passed>=20);assert(cycle.readyForBrowser);assert(cycle.optimization.savedBytes>=0);assert(!JSON.stringify(cycle).includes(database.en.clientInput.email));assert.deepEqual(await rt.getCollections('owner',id),before);
 const save={expectedRevision:1,proposalId:candidate.proposalId,files:candidate.files};assert.equal((await send('versions',save)).status,409);
 const paths=candidate.qualityVerification.pages,q={proposalId:candidate.proposalId,sourceRevision:1,files:candidate.files,paths:[paths[0]]};
 const partial=await(await send('regenerate/quality',q)).json();assert(!partial.qualityReceipt);assert.equal((await send('versions',save)).status,409);
 const last=await(await send('regenerate/quality',{...q,paths:paths.slice(1)})).json();assert(last.qualityReceipt);assert.equal((await send('versions',{...save,qualityReceipt:last.qualityReceipt})).status,201);
 const saved=await rt.getVersion('owner',id,2),evidence=saved.memory.lastChange.development;
 assert.equal(evidence.candidateDigest,cycle.candidateDigest);assert.equal(evidence.backendChecks,cycle.backend.counts.passed);assert.equal(evidence.proof,'server-preflight-and-preview');assert.equal(evidence.renderedPages,paths.length);assert.deepEqual(saved.files,candidate.files);
 const restarted=await createPersistentRuntime(config);assert.deepEqual((await restarted.getVersion('owner',id,2)).memory.lastChange.development,evidence);assert.deepEqual((await restarted.getCollections('owner',id)).collections,before.collections);await restarted.flushTraffic();
 await rt.restoreVersion('owner',id,1,2);const restored=await rt.getVersion('owner',id,3);assert.deepEqual(restored.files,files);assert.equal(restored.memory.lastChange.development,undefined);assert.deepEqual((await rt.getCollections('owner',id)).collections,before.collections);assert.equal((await fetch(origin+'/sites/'+id+'/index.html')).status,404);
});
test('statically valid candidate with impossible backend rule cannot receive preview or save receipt',async t=>{
 const prompt='Create a website with 2 pages: Home, Visits. No online payments.\nData collection: Impossible\nFields: Quantity = integer 1-10\nAccess: private\nRules: maximum 30\nBusiness rules: Accept only if Quantity > 100';
 const {rt,id,files,send}=await fixture(t,prompt),before=await rt.getCollections('owner',id);
 const r=await send('regenerate',{prompt:'Change the heading on page Home to "Visitor information"',language:'en',expectedRevision:1,files,executionAllowed:false,verifyProposal:true});assert.equal(r.status,200,await r.clone().text());const p=await r.json();assert.equal(p.developmentCycle.sourcePassed,true);assert.equal(p.developmentCycle.backend.status,'inconclusive');assert(p.developmentCycle.backend.counts.inconclusive);assert.equal(p.developmentCycle.readyForBrowser,false);assert.equal(p.qualityVerification.staticPassed,false);
 assert.equal((await send('regenerate/quality',{proposalId:p.proposalId,sourceRevision:1,files:p.files,paths:p.qualityVerification.pages})).status,422);assert.equal((await send('versions',{files:p.files,expectedRevision:1,proposalId:p.proposalId})).status,409);
 assert.equal((await rt.listVersions('owner',id)).revision,1);assert.deepEqual((await rt.getVersion('owner',id,1)).files,files);assert.deepEqual(await rt.getCollections('owner',id),before);
});
