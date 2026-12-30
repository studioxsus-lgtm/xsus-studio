import {test} from 'node:test';import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {prepareProgramEdit} from '../program-edits.mjs';
import {programState} from '../program-source.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
import {cases,prompt,transport} from './fixtures/v14-natural-business-edit-fixtures.mjs';
import {cases as handoffs,prompt as linkPrompt} from './fixtures/v14-natural-handoff-fixtures.mjs';
async function generate(c,l,text=prompt(c)){const r=await generateFromPrompt({name:'QA V14.7',language:l,prompt:text},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));return r.result.project.files}
const contract=files=>collectionSourceState(files).records.map(({id,schema,block,path})=>({id,schema,block,path}));
for(const [l,c] of Object.entries(cases))test('multilingual revision changes only requested outputs and keeps data contract '+l,async()=>{
 const files=await generate(c,l),before=structuredClone(files),original=programState(files,c.path).records[0],r=prepareProgramEdit(files,c.command,l),after=programState(r.files,c.path).records[0];
 assert.deepEqual(files,before);assert.equal(after.id,original.id);assert.deepEqual(after.graph.inputs,original.graph.inputs);
 assert.notDeepEqual(after.graph.outputs[c.oldIndex],original.graph.outputs[c.oldIndex]);
 for(const [i,out] of original.graph.outputs.entries())if(i!==c.oldIndex&&!(l==='en'&&i===0))assert.deepEqual(after.graph.outputs[i],out);
 assert.deepEqual(contract(r.files),contract(files));assert.equal(contract(files).length,1);assert.equal(r.files['index.html'],files['index.html']);
 assert.equal(r.operations[0].kind,'program-natural-decision');
 const follow=prepareProgramEdit(r.files,c.follow,l,{focus:r.focus});assert.equal(follow.operations[0].kind,'program-natural-decision');
});
test('ambiguous, incomplete, unbounded, cyclic, unsafe or unchanged natural rules are rejected atomically',async()=>{
 const files=await generate(cases.en,'en'),before=structuredClone(files);
 for(const rule of [
 'If Quantity is at least ten, set Discount to 15 percent of Base',
 'If Unknown is at least ten, set Discount to 15 percent of Base, otherwise set it to zero',
 'If Quantity is at least 200, set Discount to 15 percent of Base, otherwise set it to zero',
 'If Quantity is at least ten, set Discount to Base divided by Fee, otherwise set it to zero',
 'If Quantity is at least ten, set Discount to Discounted, otherwise set it to zero',
 'If Quantity is at least ten, set Fee to 10, otherwise set it to 0',
 'If Quantity is at least ten, set Discount to zero, otherwise set it to zero',
 'If Quantity is at least ten, set Discount to fetch(1), otherwise set it to zero',
 'Change threshold of Quantity in Discount to 1000',
 'Change threshold of Rate in Discount to 10',
 'Change threshold of Quantity in Discount to ten',
 'Calculate Total by dividing Base by Fee',
 'Calculate Discounted by adding Discounted to Base',
 'Calculate Total by adding Discounted to Surcharge',
 'Calculate Total by adding Base to 2; Delete all records',
 'Calculate Total by adding Base to 2; Calculate Total by adding Base to 3',
 'Calculate Total by adding Base to 2; Change formula of "Discount" to "Base times 0.1"'
 ]){assert.throws(()=>prepareProgramEdit(files,'In tool "Repair estimate", '+rule,'en'),/Clarification required/,rule);assert.deepEqual(files,before)}
 assert.throws(()=>prepareProgramEdit(files,'In tool "Unknown", '+cases.en.follow,'en'),/Clarification required/);
});
test('natural edits preserve existing handoff and block a new out-of-range or fractional receiver value',async()=>{
 const files=await generate(handoffs.en,'en',linkPrompt(handoffs.en)),before=structuredClone(files);
 const success=prepareProgramEdit(files,'In tool "Repair estimate", if Quantity is at least twenty, set Surcharge to Fee, otherwise set it to zero.','en');
 assert.deepEqual(programState(success.files,'index.html').records[0].graph.link,programState(files,'index.html').records[0].graph.link);
 assert.equal(success.files['prices.html'],files['prices.html']);
 assert.throws(()=>prepareProgramEdit(files,'In tool "Repair estimate", calculate Total by adding Base to 100.','en'),/Clarification required/);
 assert.deepEqual(files,before);
 const fr=await generate(handoffs.fr,'fr',linkPrompt(handoffs.fr));
 assert.throws(()=>prepareProgramEdit(fr,'Dans l’outil "Devis", si Heures est plus de cinq, fixez Préparation à 2.5, sinon fixez-la à deux.','fr'),/Clarification required/);
});
test('server review, stale revision, linked record identity and old source remain intact after save',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v147-')),setup={directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:input=>createCoreRegeneration({transport,name:'QA V14.7',language:'en'})({...input,revision:input.expectedRevision})},rt=await createPersistentRuntime(setup);
 t.after(async()=>{await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const c=cases.en,id=(await rt.generate('owner',{name:'QA V14.7',language:'en',prompt:prompt(c)})).job.id,files=importArchive((await rt.download('owner',id)).archive).files;
 await rt.saveVersion('owner',id,files,0);
 const collection=(await rt.getCollections('owner',id)).collections[0];
 await rt.mutateCollections('owner',id,{action:'create',collectionId:collection.id,sourceRevision:1,expectedRevision:0,requestId:randomUUID(),payload:{values:c.values}});
 const old=await rt.getCollections('owner',id),req={prompt:c.command,language:'en',expectedRevision:1,files,executionAllowed:false};
 const p=await rt.proposeVersion('owner',id,req);assert(p.qualityVerification.staticPassed);
 assert.deepEqual(await rt.getCollections('owner',id),old);
 await assert.rejects(rt.saveVersion('owner',id,p.files,1,p.proposalId),/Proposal verification required/);
 const quality=await rt.previewProposalQuality('owner',id,{proposalId:p.proposalId,sourceRevision:1,paths:p.qualityVerification.pages,files:p.files});assert(quality.qualityReceipt);
 const saved=await rt.saveVersion('owner',id,p.files,1,p.proposalId,quality.qualityReceipt);assert.equal(saved.revision,2);
 const now=await rt.getCollections('owner',id);assert.deepEqual(now,{...old,sourceRevision:2});
 assert.deepEqual((await rt.getVersion('owner',id,1)).files,files);
 await assert.rejects(rt.proposeVersion('owner',id,req),/Revision conflict/);
 const reopened=await createPersistentRuntime(setup);assert.deepEqual(await reopened.getCollections('owner',id),now);
 assert.deepEqual((await reopened.getVersion('owner',id,2)).files,p.files);
 assert.equal((await reopened.getPublication('owner',id)).published,false);
});

test('existing linked records, allocated stock and generated dispatch stay byte-identical across natural edit',async t=>{
 const {cases:{en:c}}=await import('./fixtures/v6-workflow-fixtures.mjs');
 const directory=await mkdtemp(join(tmpdir(),'xs-v147-linked-')),rt=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:input=>createCoreRegeneration({transport,name:'QA linked',language:'en'})({...input,revision:input.expectedRevision})});
 t.after(async()=>{await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const d=cases.en,brief=[c.prompt,d.intro,...d.inputs,...d.results,'Show the calculator on the Orders page.'].join('\n');
 const id=(await rt.generate('owner',{name:'QA linked',language:'en',prompt:brief})).job.id,files=importArchive((await rt.download('owner',id)).archive).files;
 await rt.saveVersion('owner',id,files,0);
 let state=await rt.getCollections('owner',id);
 const collection=title=>state.collections.find(x=>x.schema.title===title);
 const mutate=async(title,action,payload)=>{state=await rt.mutateCollections('owner',id,{action,collectionId:collection(title).id,sourceRevision:state.sourceRevision,expectedRevision:state.revision,requestId:randomUUID(),payload});return collection(title).records.at(-1)?.id};
 const product=await mutate(c.product,'create',{values:{[c.code]:'QA-Stock',[c.stock]:5,[c.price]:12.5}});await mutate(c.product,'review',{id:product,status:'approved'});
 const request=await mutate(c.request,'create',{values:{[c.code]:'QA-Request',[c.p]:product,[c.q]:3}});await mutate(c.request,'review',{id:request,status:'approved'});
 const order=collection(c.order).records[0];await mutate(c.order,'review',{id:order.id,status:'approved'});
 assert.equal(collection(c.product).records[0].availability[c.stock].available,2);assert.equal(collection(c.dispatch).records[0].values[c.amount],37.5);
 const before=await rt.getCollections('owner',id),proposal=await rt.proposeVersion('owner',id,{prompt:d.command,language:'en',expectedRevision:1,files,executionAllowed:false});
 assert.deepEqual(contract(proposal.files),contract(files));
 const quality=await rt.previewProposalQuality('owner',id,{proposalId:proposal.proposalId,sourceRevision:1,paths:proposal.qualityVerification.pages,files:proposal.files});
 await rt.saveVersion('owner',id,proposal.files,1,proposal.proposalId,quality.qualityReceipt);
 state=await rt.getCollections('owner',id);assert.deepEqual(state,{...before,sourceRevision:2});
 const product2=await mutate(c.product,'create',{values:{[c.code]:'QA-Stock2',[c.stock]:2,[c.price]:10}});await mutate(c.product,'review',{id:product2,status:'approved'});
 const request2=await mutate(c.request,'create',{values:{[c.code]:'QA-Request2',[c.p]:product2,[c.q]:2}});await mutate(c.request,'review',{id:request2,status:'approved'});
 const order2=collection(c.order).records.find(r=>r.values[c.code]==='QA-Request2');assert.equal(order2.values[c.total],20);
 await mutate(c.order,'review',{id:order2.id,status:'approved'});assert.equal(collection(c.dispatch).records.length,2);
});

test('precise threshold follow-up leaves branches, other predicates and dependencies intact in three languages',async()=>{
 for(const [l,c,field,command,value] of [
  ['en',cases.en,'quantity','In tool "Repair estimate", change threshold of Quantity in Discount to 15, without changing anything else.',15],
  ['sq',cases.sq,'sasia','Në mjetin "Oferta e mobiljeve", ndrysho pragun e Sasia te Zbritja në pesëmbëdhjetë, pa ndryshuar asgjë tjetër.',15],
  ['fr',cases.fr,'heures','Dans l’outil "Devis couture", modifiez le seuil de Heures dans Travail à sept, sans modifier le reste.',7]
 ]){
  const files=await generate(c,l),before=programState(files,c.path).records[0].graph,r=prepareProgramEdit(files,command,l);
  const old=before.outputs[c.oldIndex].program,after=programState(r.files,c.path).records[0].graph;
  const expected=structuredClone(old);expected.conditions.find(p=>p.field===field).threshold=value;
  assert.deepEqual(after.outputs[c.oldIndex].program,expected);assert.deepEqual(after.outputs.filter((_,i)=>i!==c.oldIndex),before.outputs.filter((_,i)=>i!==c.oldIndex));
  assert.equal(r.operations[0].kind,'program-natural-threshold');
  assert.deepEqual(contract(r.files),contract(files));
 }
});
