import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
import {generateFromPrompt} from '../intelligence.mjs';import {repairWebsite,diagnoseWebsite} from '../automatic-repair.mjs';import {createCoreRegeneration} from '../core-regeneration.mjs';import {componentState} from '../component-synthesis.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {importArchive} from '../archive-import.mjs';import {compareFunctionalImpact} from '../functional-impact.mjs';import {cases,brief,command,configProof,damaged,repairs,transport} from './fixtures/v17-control-repair-fixtures.mjs';
const gen=l=>generateFromPrompt({name:'QA V17.9',language:l,prompt:brief(l)},transport);
const propose=(files,prompt,language,revision=1)=>createCoreRegeneration({transport,name:'QA V17.9',language})({files,prompt,executionAllowed:false,revision});
const codes=['repair-configurator-controls','repair-wizard-controls'];
for(const [l,c] of Object.entries(cases))test('derived controls repaired, never revert a newer legitimate contract '+l,async()=>{
 const base=await gen(l);assert.equal(base.status,'draft',JSON.stringify(base.questions));const original=base.result.project.files;
 const updated=await propose(original,command(l),l),good=updated.files,bad=damaged(good,l),before=structuredClone(bad);assert(!diagnoseWebsite(bad).valid);
 const r=repairWebsite(bad,{language:l,history:{revision:1,files:original}});assert.equal(r.status,'ready',JSON.stringify(r.after));assert.deepEqual(r.files,good);assert.deepEqual(bad,before);assert.equal(r.historyRevision,undefined);assert.deepEqual(r.changes.map(x=>x.code).sort(),codes);assert(r.changes.every(x=>/^xs-component-[1-9][0-9]?$/.test(x.componentId)));assert.equal(compareFunctionalImpact(bad,r.files).newIssueCount,0);
 const config=componentState(r.files,c.path).blocks.find(x=>x.kind==='configurator');assert.equal(config.configuration.base,configProof[l].newBase);
 const p=await propose(bad,repairs[l],l,2);assert(p.repairReport.generatedRecovery);assert.equal(p.repairReport.afterCount,0);assert.deepEqual(p.files,good);
});
test('tampered prices, limits, arbitrary attributes, executable and deleted labels never guessed or removed',async()=>{
 const base=await gen('en');assert.equal(base.status,'draft');const f=base.result.project.files,path=cases.en.path,bad=damaged(f,'en');
 const variants=[{...bad,[path]:bad[path].replace('data-xs-config-base="1500"','data-xs-config-base="1700"')},{...bad,[path]:bad[path].replace('value="225"','value="999"')},{...bad,[path]:bad[path].replace('data-xs-config-max="3"','data-xs-config-max="2"')},{...bad,[path]:bad[path].replace('<input type="text"','<input type="text" onclick="alert(1)"')},{...bad,'xs-configurator.js':f['xs-configurator.js']+'\n// unreviewed'}, {...bad,'xs-wizard.js':f['xs-wizard.js']+'\n// unreviewed'},{...bad,'index.html':bad['index.html'].replace('<span class="xs-wizard-option-label">Family</span>','')}];
 for(const input of variants){const r=repairWebsite(input,{language:'en',history:{revision:1,files:f}});assert.equal(r.status,'unresolved');assert.deepEqual(r.files,input);assert.deepEqual(r.changes,[])}
});
test('independent source replay, mandatory retest, exact restored revision and preserved private records',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v179-'));let forged='';
 const config={directory,verifyIdentity:async token=>({id:token}),generate:i=>generateFromPrompt(i,transport),regenerate:async r=>{const result=await createCoreRegeneration({transport,name:'QA V17.9',language:r.language})({...r,revision:r.expectedRevision});if(forged==='price')result.files['prices.html']=result.files['prices.html'].replace('data-xs-config-base="1500"','data-xs-config-base="1"');if(forged==='receipt')result.repairReport.fixes[0].componentId='xs-component-99';if(forged==='scope')result.files['requests.html']=result.files['requests.html'].replace('</main>','<p>Not authorized</p></main>');return result}};
 const rt=await createPersistentRuntime(config);t.after(async()=>{await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const id=(await rt.generate('owner',{name:'QA V17.9',language:'en',prompt:brief('en')})).job.id,good=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,good,0);
 const col=(await rt.getCollections('owner',id)).collections[0];await rt.mutateCollections('owner',id,{action:'create',collectionId:col.id,sourceRevision:1,expectedRevision:0,requestId:randomUUID(),payload:{values:cases.en.record}});const initial=await rt.getCollections('owner',id);
 const bad=damaged(good,'en');await rt.saveVersion('owner',id,bad,1);
 const req={prompt:repairs.en,language:'en',expectedRevision:2,files:bad,executionAllowed:false};
 await assert.rejects(rt.proposeVersion('other',id,req),/Not found/);
 for(const value of ['price','scope','receipt']){forged=value;await assert.rejects(rt.proposeVersion('owner',id,req),/Invalid repair proposal/);assert.equal((await rt.listVersions('owner',id)).revision,2)}
 forged='';const p=await rt.proposeVersion('owner',id,req);assert.deepEqual(p.files,good);assert(p.qualityVerification.required&&p.developmentCycle.readyForBrowser);assert.equal(p.repairCycle.after.findingCount,0);
 await assert.rejects(rt.saveVersion('owner',id,p.files,2,p.proposalId),/Proposal verification required/);const q=await rt.previewProposalQuality('owner',id,{proposalId:p.proposalId,sourceRevision:2,files:p.files,paths:p.qualityVerification.pages});assert(q.qualityReceipt);
 await rt.saveVersion('owner',id,p.files,2,p.proposalId,q.qualityReceipt);assert.deepEqual((await rt.getCollections('owner',id)).collections,initial.collections);
 const resumed=await createPersistentRuntime(config);try{assert.deepEqual((await resumed.getVersion('owner',id,1)).files,good);assert.deepEqual((await resumed.getVersion('owner',id,2)).files,bad);assert.deepEqual((await resumed.getVersion('owner',id,3)).files,good)}finally{await resumed.flushTraffic()}
});
test('repair derived controls and missing trusted interactive assets in the same transaction',async()=>{
 const base=await gen('en');assert.equal(base.status,'draft');const good=base.result.project.files;
 const {damaged:removeResources}=await import('./fixtures/v15-component-repair-fixtures.mjs');
 const bad=removeResources(damaged(good,'en'),'en'),r=repairWebsite(bad,{language:'en'});
 assert.equal(r.status,'ready',JSON.stringify(r.after));assert.equal(r.changes.length,8);assert.equal(r.after.findings.length,0);
 // Resource recovery may restore independent deferred runtimes in a different order.
 const normalizeScripts=html=>{const tags=html.match(/<script src="xs-(?:program|configurator|wizard)\.js" defer><\/script>/g)||[];return html.replace(/<script src="xs-(?:program|configurator|wizard)\.js" defer><\/script>/g,'').replace('</body>',tags.sort().join('')+'</body>')};
 for(const p of ['index.html','prices.html','requests.html'])assert.equal(normalizeScripts(r.files[p]),normalizeScripts(good[p]));
 for(const p of ['xs-program.js','xs-configurator.js','xs-wizard.js'])assert.equal(r.files[p],good[p]);
 assert.deepEqual(componentState(r.files,'index.html').blocks,componentState(good,'index.html').blocks);assert.deepEqual(componentState(r.files,'prices.html').blocks,componentState(good,'prices.html').blocks);
 const proposal=await propose(bad,repairs.en,'en');assert.equal(proposal.repairReport.fixes.length,8);assert.deepEqual(proposal.files,r.files);
});
