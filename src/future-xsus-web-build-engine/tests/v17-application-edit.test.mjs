import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
import {generateFromPrompt} from '../intelligence.mjs';import {createCoreRegeneration} from '../core-regeneration.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {importArchive} from '../archive-import.mjs';import {componentState} from '../component-synthesis.mjs';
import {programState} from '../program-source.mjs';import {isApplicationEditRequest,prepareApplicationEdit} from '../application-edit.mjs';import {cases,prompt,command,configProof,transport} from './fixtures/v17-application-edit-fixtures.mjs';
const gen=l=>generateFromPrompt({name:'QA V17.8',language:l,prompt:prompt(l)},transport);
const propose=(files,prompt,language)=>createCoreRegeneration({transport,name:'QA V17.8',language})({files,prompt,executionAllowed:false,revision:1});
for(const [l,c] of Object.entries(cases)){
 test('multilingual atomic program and named page edits retain protected source '+l,async()=>{
  const base=await gen(l);assert.equal(base.status,'draft',JSON.stringify(base.questions));const files=base.result.project.files,before=structuredClone(files),r=await propose(files,command(l),l);
  assert.deepEqual(r.operations.map(o=>o.kind),['program-formula','program-range','add-section','page-style','component-configurator-base']);assert.deepEqual(r.applicationEdit.changedPages,['index.html',c.path].sort());assert.deepEqual(r.applicationEdit.preservedPages,[c.recordPath]);assert.deepEqual(r.applicationEdit.sharedPaths,['design.css','xs-program.js']);
  const old=programState(files,'index.html').records[0],next=programState(r.files,'index.html').records[0];
  assert.equal(next.id,old.id);assert.equal(next.graph.inputs[0].domain.max,50);assert.equal(old.graph.inputs[0].domain.max,100);assert.deepEqual(next.graph.outputs[1].program,['$'+old.graph.outputs[0].key,12,'+']);
  assert.deepEqual(programState(r.files,c.path).records.map(x=>x.graph),programState(files,c.path).records.map(x=>x.graph));assert(r.files[c.path].includes(c.copy));assert(r.files[c.path].includes('xs-assistant-page-elegant'));assert.equal(r.files[c.recordPath],files[c.recordPath]);const oldConfig=componentState(files,c.path).blocks.find(b=>b.kind==='configurator'),nextConfig=componentState(r.files,c.path).blocks.find(b=>b.kind==='configurator');assert.equal(nextConfig.configuration.base,configProof[l].newBase);assert.deepEqual(nextConfig.configuration.options,oldConfig.configuration.options);assert.equal(r.files['xs-configurator.js'],files['xs-configurator.js']);assert.deepEqual(files,before);assert.equal(r.focus,undefined);
  const reverse=await propose(files,command(l,{pageFirst:true}),l);assert.deepEqual(reverse.files,r.files);assert.deepEqual(reverse.applicationEdit,r.applicationEdit);
 });
}
test('missing target, unsafe program, unscoped page, ambiguous instructions and oversized batch reject all',async()=>{
 const base=await gen('en');assert.equal(base.status,'draft');const f=base.result.project.files,before=structuredClone(f),c=cases.en;
 for(const p of [c.programChange+'; On page "Missing", add a section "Notice": "No"',c.programChange.replace('Base + 12','Missing + 12')+'; '+c.pageChange,c.programChange+'; '+c.pageChange+'; Make it more elegant',c.programChange+'; '+Array(7).fill(c.pageChange).join('; ')]){
  await assert.rejects(propose(f,p,'en'),/Clarification required|Unsupported contextual edit/,p);assert.deepEqual(f,before);
 }
 const escaped=await propose(f,c.programChange+'; '+c.pageChange.replace('Quote notice','<script>'),'en');assert(escaped.files['prices.html'].includes('&lt;script&gt;'));
 assert.equal(isApplicationEditRequest(c.programChange,'en'),false);assert.equal(isApplicationEditRequest(c.pageChange,'en'),false);
});
test('independent replay and required browser receipt, stale/forged rejection, private record and history persist',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v178-'));let forged='';
 const config={directory,verifyIdentity:async token=>({id:token}),generate:i=>generateFromPrompt(i,transport),regenerate:async r=>{const result=await createCoreRegeneration({transport,name:'QA V17.8',language:r.language})({...r,revision:r.expectedRevision});if(forged==='extra')result.files['requests.html']=result.files['requests.html'].replace('</main>','<p>Not authorized</p></main>');if(forged==='missing')delete result.applicationEdit;if(forged==='count')result.applicationEdit.programOperationCount=7;return result}};
 const rt=await createPersistentRuntime(config);t.after(async()=>{await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const id=(await rt.generate('owner',{name:'QA V17.8',language:'en',prompt:prompt('en')})).job.id,files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
 const col=(await rt.getCollections('owner',id)).collections[0];await rt.mutateCollections('owner',id,{action:'create',collectionId:col.id,sourceRevision:1,expectedRevision:0,requestId:randomUUID(),payload:{values:cases.en.record}});const initial=await rt.getCollections('owner',id);
 const req={prompt:command('en'),language:'en',expectedRevision:1,files,executionAllowed:false};
 for(const value of ['extra','missing','count']){forged=value;await assert.rejects(rt.proposeVersion('owner',id,req),/Invalid application edit proposal/);assert.equal((await rt.listVersions('owner',id)).revision,1)}
 forged='';const p=await rt.proposeVersion('owner',id,req);assert(p.qualityVerification.required&&p.qualityVerification.staticPassed&&p.developmentCycle.readyForBrowser);
 await assert.rejects(rt.saveVersion('owner',id,p.files,1,p.proposalId),/Proposal verification required/);const q=await rt.previewProposalQuality('owner',id,{proposalId:p.proposalId,sourceRevision:1,files:p.files,paths:p.qualityVerification.pages});assert(q.qualityReceipt);
 await rt.saveVersion('owner',id,p.files,1,p.proposalId,q.qualityReceipt);assert.equal((await rt.listVersions('owner',id)).revision,2);await assert.rejects(rt.proposeVersion('owner',id,req),/Revision conflict/);assert.deepEqual((await rt.getCollections('owner',id)).collections,initial.collections);
 const resumed=await createPersistentRuntime(config);try{const v=await resumed.getVersion('owner',id,2);assert.deepEqual(v.files,p.files);assert.equal(v.memory.focus,null);assert.equal(v.memory.lastChange.operations.length,5);assert.deepEqual((await resumed.getVersion('owner',id,1)).files,files)}finally{await resumed.flushTraffic()}
});
test('program and copy on the same page still preserve exact tool definition and other pages',async()=>{
 const base=await gen('en');assert.equal(base.status,'draft');const files=base.result.project.files;
 const r=await propose(files,cases.en.programChange+'; On page "Home", add a section "Info": "Updated estimate."', 'en');
 assert.deepEqual(r.applicationEdit.changedPages,['index.html']);assert.deepEqual(r.applicationEdit.preservedPages,['prices.html','requests.html']);
 assert(r.files['index.html'].includes('Updated estimate.'));assert.equal(programState(r.files,'index.html').records[0].graph.inputs[0].domain.max,50);
 assert.equal(r.files['prices.html'],files['prices.html']);assert.equal(r.files['requests.html'],files['requests.html']);
});
