import test from 'node:test';import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {prepareProgramEdit} from '../program-edits.mjs';
import {programState,recompileProgramSource} from '../program-source.mjs';
import {identifyTieredGraph} from '../generative-code.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
import {cases,transport,sample} from './fixtures/v13-tier-conversation-fixtures.mjs';
const gen=async(c,language,mode=c.progressive)=>{const r=await generateFromPrompt({name:'QA V13.6',prompt:c.base+'\n'+c.tier.replace(c.progressive,mode)+'\n'+c.constants+'\n'+c.collection,language},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));return r.result.project.files};
function calculate(graph,n){
 const values=new Map([[graph.inputs[0].key,n]]),calc=tokens=>{const s=[];for(const t of tokens){if(typeof t==='number')s.push(t);else if(t.startsWith('$'))s.push(values.get(t.slice(1)));else{const b=s.pop(),a=s.pop();s.push(t==='+'?a+b:t==='-'?a-b:t==='*'?a*b:a/b)}}return s[0]};
 const match=p=>p.compare==='>'?values.get(p.field)>p.threshold:values.get(p.field)<=p.threshold;
 for(const o of graph.outputs){const p=o.program;values.set(o.key,calc(Array.isArray(p)?p:(p.version===2?p.conditions.every(match):match(p))?p.yes:p.no))}return values.get('total')
}
for(const [language,c] of Object.entries(cases))for(const [mode,kind] of [[c.progressive,'progressive'],[c.flat,'flat']]){
 test('V13.6 atomic conversational tier rates and thresholds '+language+' '+kind,async()=>{
  const files=await gen(c,language,mode),original=structuredClone(files),r=prepareProgramEdit(files,c.command,language);
  assert.deepEqual(files,original);assert.deepEqual(r.operations.map(o=>o.kind),['program-tier-rate','program-tier-threshold']);assert.deepEqual(Object.keys(files).filter(p=>files[p]!==r.files[p]).sort(),[c.path,'xs-program.js'].sort());assert.deepEqual(collectionSourceState(r.files),collectionSourceState(files));
  const before=programState(files,c.path).records[0],after=programState(r.files,c.path).records[0],old=identifyTieredGraph(before.graph),next=identifyTieredGraph(after.graph);
  assert.deepEqual(next,{...old,bands:[{threshold:12,rate:3},{threshold:30,rate:4},{threshold:null,rate:1}]});assert.equal(before.id,after.id);assert.deepEqual(before.graph.inputs,after.graph.inputs);
  for(let n=0;n<=100;n++)assert.equal(calculate(after.graph,n),sample(kind,n,next.bands));
  const followed=prepareProgramEdit(r.files,c.follow,language,{focus:r.focus});const g=programState(followed.files,c.path).records[0].graph;
  assert.equal(identifyTieredGraph(g).bands[2].rate,2);assert.equal(followed.files['index.html'],files['index.html']);
  for(let n=0;n<=100;n++)assert.equal(calculate(g,n),sample(kind,n,identifyTieredGraph(g).bands));
 });
}
test('reject noncanonical custom calculator, missing target, contradictory/unsafe tier edits, no-op, negative and ambiguous numbers',async()=>{
 const c=cases.en,files=await gen(c,'en'),before=structuredClone(files);
 for(const cmd of [
  'Change rate of tier 2 to 4','In tool "Materials estimate", change rate of tier 2 to 4','In tool "Missing", change rate of tier 2 to 4','In tool "Workshop estimate", change rate of tier 2 to 2','In tool "Workshop estimate", change rate of tier 2 to -4','In tool "Workshop estimate", change rate of tier 2 to 1,000','In tool "Workshop estimate", change threshold of tier 1 to 30','In tool "Workshop estimate", change threshold of tier 3 to 90','In tool "Workshop estimate", change threshold of tier 2 to 101','In tool "Workshop estimate", change threshold of tier 1 to 12.5','In tool "Workshop estimate", change rate of tier 2 to 4 and change rate of tier 2 to 5','In tool "Workshop estimate", change rate of tier 2 to 4 and remove result "total"','In tool "Workshop estimate", change rate of tier 2 to 4 and send private records','In tool "Workshop estimate", change rate of tier 4 to 4'
 ]){assert.throws(()=>prepareProgramEdit(files,cmd,'en'),/Clarification required/,cmd);assert.deepEqual(files,before)}
 const record=programState(files,c.path).records[0],fake=structuredClone(record.graph);fake.outputs.at(-1).program=['$band1','$band2','+','$band3','+',1,'+'];
 assert.equal(identifyTieredGraph(fake),null);
 const tampered=recompileProgramSource(files,[{id:record.id,graph:fake}]);assert.throws(()=>prepareProgramEdit(tampered,c.command,'en'),/Clarification required/);
});
test('final schedule validates together rather than rejecting temporary overlap',async()=>{
 const c=cases.en,files=await gen(c,'en'),r=prepareProgramEdit(files,'In tool "Workshop estimate", change threshold of tier 1 to 40 and change threshold of tier 2 to 50','en');assert.deepEqual(identifyTieredGraph(programState(r.files,c.path).records[0].graph).bands.map(b=>b.threshold),[40,50,null]);
});
test('real persistent runtime replay, quality receipt, scoped follow-up and private collection data',async t=>{
 const c=cases.sq,directory=await mkdtemp(join(tmpdir(),'xs-v136-')),regenerate=async input=>createCoreRegeneration({transport,name:'QA V13.6',language:input.language??'sq'})({...input,revision:input.expectedRevision});
 const cfg={directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate},rt=await createPersistentRuntime(cfg);
 t.after(async()=>{await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const {job}=await rt.generate('owner',{name:'QA V13.6',language:'sq',prompt:c.base+'\n'+c.tier+'\n'+c.constants+'\n'+c.collection}),id=job.id,files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
 const collection=(await rt.getCollections('owner',id)).collections[0];await rt.mutateCollections('owner',id,{action:'create',collectionId:collection.id,sourceRevision:1,expectedRevision:0,requestId:randomUUID(),payload:{values:c.record}});const original=await rt.getCollections('owner',id);
 const req={prompt:c.command,language:'sq',expectedRevision:1,files,executionAllowed:false},p=await rt.proposeVersion('owner',id,req);assert(p.qualityVerification.required&&p.qualityVerification.staticPassed);
 assert.deepEqual((await rt.getVersion('owner',id,1)).files,files);await assert.rejects(rt.saveVersion('owner',id,p.files,1,p.proposalId),/Proposal verification required/);
 const quality=await rt.previewProposalQuality('owner',id,{proposalId:p.proposalId,sourceRevision:1,paths:p.qualityVerification.pages,files:p.files});assert(quality.qualityReceipt);
 const saved=await rt.saveVersion('owner',id,p.files,1,p.proposalId,quality.qualityReceipt);assert.equal(saved.revision,2);
 const after=await rt.getCollections('owner',id);assert.deepEqual(after.collections,original.collections);assert.equal(after.revision,original.revision);assert.equal(after.sourceRevision,2);
 const follow=await rt.proposeVersion('owner',id,{prompt:c.follow,language:'sq',expectedRevision:2,files:p.files,executionAllowed:false});assert.equal(follow.operations[0].kind,'program-tier-rate');
 assert.deepEqual((await rt.getVersion('owner',id,1)).files,files);await assert.rejects(rt.getVersion('other',id,2),/Not found/);assert.equal((await rt.getPublication('owner',id)).published,false);
 await rt.flushTraffic();const restarted=await createPersistentRuntime(cfg);assert.deepEqual((await restarted.getVersion('owner',id,2)).files,p.files);await restarted.flushTraffic();
});
