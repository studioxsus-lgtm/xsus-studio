import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
import {generateFromPrompt} from '../intelligence.mjs';import {createCoreRegeneration} from '../core-regeneration.mjs';import {repairWebsite,diagnoseWebsite} from '../automatic-repair.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {importArchive} from '../archive-import.mjs';import {componentState} from '../component-synthesis.mjs';
import {cases,prompt,command,damaged,repairs,transport} from './fixtures/v18-autonomous-repair-fixtures.mjs';
const gen=l=>generateFromPrompt({name:'QA V18.7',language:l,prompt:prompt(l)},transport);
const propose=(files,prompt,language,revision=1)=>createCoreRegeneration({transport,name:'QA V18.7',language})({files,prompt,executionAllowed:false,revision});
const codes=['repair-faq-controls','repair-table-controls'];
for(const [l,c] of Object.entries(cases))test('repair derived rich component controls without reverting V18.6 edits '+l,async()=>{
 const base=await gen(l);assert.equal(base.status,'draft');const original=base.result.project.files;
 const update=await propose(original,command(l),l),good=update.files,bad=damaged(good,l);assert.notEqual(bad[c.path],good[c.path]);const snapshot=structuredClone(bad);assert(!diagnoseWebsite(bad).valid);
 const r=repairWebsite(bad,{language:l,history:{revision:1,files:original}});assert.equal(r.status,'ready',JSON.stringify(r.after));assert.deepEqual(r.files,good);assert.deepEqual(bad,snapshot);assert.equal(r.historyRevision,undefined);assert.deepEqual(r.changes.map(x=>x.code).sort(),codes);assert.equal(r.after.findings.length,0);
 const comp=componentState(r.files,c.path);assert(comp.ok);assert.equal(comp.blocks.find(x=>x.kind==='table').rows[0][2],'20 EUR');assert.equal(comp.blocks.find(x=>x.kind==='faq').items[0][1],c.newAnswer);
 const p=await propose(bad,repairs[l],l,3);assert(p.repairReport.generatedRecovery);assert.deepEqual(p.files,good);
});
test('refuse unknown markup, script tampering, or ambiguous FAQ groups instead of guessing',async()=>{
 const {result}=await gen('en');const good=result.project.files,path=cases.en.path,bad=damaged(good,'en');
 const changes=[{...bad,[path]:bad[path].replace('<button type="submit">Workshop','<button type="submit" onclick="alert(1)">Workshop')},{...bad,[path]:bad[path].replace('<button type="submit">Service','<button type="submit" onclick="alert(1)">Service')},{...bad,'xs-table-sort.js':good['xs-table-sort.js']+'\n// untrusted'},{...bad,[path]:bad[path].replace(/<details name="xs-component-[1-9][0-9]?">/g,'<details name="xs-component-99">')},{...bad,[path]:bad[path].replace('<td>100 EUR</td>','<td><b>100 EUR</b></td>')}];
 for(const input of changes.filter(x=>x[path]!==bad[path]||x['xs-table-sort.js']!==bad['xs-table-sort.js'])){const r=repairWebsite(input,{language:'en'});assert.equal(r.status,'unresolved');assert.deepEqual(r.files,input);assert.equal(r.changes.length,0)}
 const clean=repairWebsite(good,{language:'en'});assert.equal(clean.status,'clean');assert.deepEqual(clean.files,good);
});
test('repair can restore missing sorter runtime and exact link in the same transaction',async()=>{
 const {result}=await gen('en');const good=result.project.files,bad=damaged(good,'en');delete bad['xs-table-sort.js'];bad['prices.html']=bad['prices.html'].replace('<script src="xs-table-sort.js" defer></script>','');const r=repairWebsite(bad,{language:'en'});assert.equal(r.status,'ready',JSON.stringify(r.after));assert.equal(r.files['xs-table-sort.js'],good['xs-table-sort.js']);assert.deepEqual(componentState(r.files,'prices.html').blocks,componentState(good,'prices.html').blocks);assert.equal(r.after.findings.length,0);
});
test('authoritative regeneration rejects forgery and requires quality receipt; preserves records and revisions',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v187-'));let forged='';
 const config={directory,verifyIdentity:async token=>({id:token}),generate:i=>generateFromPrompt(i,transport),regenerate:async r=>{const p=await createCoreRegeneration({transport,name:'QA V18.7',language:r.language})({...r,revision:r.expectedRevision});if(forged==='price')p.files['prices.html']=p.files['prices.html'].replace('<td>100 EUR</td>','<td>1 EUR</td>');if(forged==='receipt')p.repairReport.fixes[0].componentId='xs-component-99';if(forged==='scope')p.files['requests.html']=p.files['requests.html'].replace('</main>','<p>Not authorized</p></main>');return p}};
 const rt=await createPersistentRuntime(config);t.after(async()=>{await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const id=(await rt.generate('owner',{name:'QA V18.7',language:'en',prompt:prompt('en')})).job.id,good=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,good,0);
 const col=(await rt.getCollections('owner',id)).collections[0];await rt.mutateCollections('owner',id,{action:'create',collectionId:col.id,sourceRevision:1,expectedRevision:0,requestId:randomUUID(),payload:{values:cases.en.record}});const initial=await rt.getCollections('owner',id);
 const bad=damaged(good,'en');await rt.saveVersion('owner',id,bad,1);
 const req={prompt:repairs.en,language:'en',expectedRevision:2,files:bad,executionAllowed:false};
 await assert.rejects(rt.proposeVersion('other',id,req),/Not found/);
 for(const value of ['price','scope','receipt']){forged=value;await assert.rejects(rt.proposeVersion('owner',id,req),/Invalid repair proposal/);assert.equal((await rt.listVersions('owner',id)).revision,2)}
 forged='';const p=await rt.proposeVersion('owner',id,req);assert.deepEqual(p.files,good);assert(p.qualityVerification.required&&p.developmentCycle.readyForBrowser);assert.equal(p.repairCycle.after.findingCount,0);
 await assert.rejects(rt.saveVersion('owner',id,p.files,2,p.proposalId),/Proposal verification required/);const q=await rt.previewProposalQuality('owner',id,{proposalId:p.proposalId,sourceRevision:2,files:p.files,paths:p.qualityVerification.pages});assert(q.qualityReceipt);
 await rt.saveVersion('owner',id,p.files,2,p.proposalId,q.qualityReceipt);assert.deepEqual((await rt.getCollections('owner',id)).collections,initial.collections);assert.deepEqual((await rt.getVersion('owner',id,1)).files,good);assert.deepEqual((await rt.getVersion('owner',id,2)).files,bad);assert.deepEqual((await rt.getVersion('owner',id,3)).files,good);
});
