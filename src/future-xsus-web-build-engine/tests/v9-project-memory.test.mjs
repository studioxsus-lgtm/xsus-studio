import test from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm,readdir,readFile,writeFile} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {generateFromPrompt} from '../intelligence.mjs';import {createVersionStore} from '../version-store.mjs';import {createCoreRegeneration} from '../core-regeneration.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {importArchive} from '../archive-import.mjs';import {prepareProgramEdit} from '../program-edits.mjs';import {prepareProgramMemoryRestore,parseProgramMemoryRequest} from '../program-memory-restore.mjs';import {programState} from '../program-source.mjs';import {cases,transport} from './fixtures/v9-typed-program-fixtures.mjs';import {edits} from './fixtures/v9-conversation-fixtures.mjs';
const gen=async(lang)=>{const r=await generateFromPrompt({name:'QA Memory',language:lang,prompt:cases[lang].prompt},transport);assert.equal(r.status,'draft');return r.result.project.files};
const commands={en:'Restore input settings of tool "Rental estimate" from version 1',sq:'Rikthe parametrat e mjetit "Oferta" nga versioni 1',fr:'Restaurez les paramètres de l’outil « Estimation » de la version 1'};
const single={en:'Restore field "Days" in tool "Rental estimate" from version 1',sq:'Rikthe fushën "Ditët" në mjetin "Oferta" nga versioni 1',fr:'Restaurez le champ "Jours" dans l’outil "Estimation" de la version 1'};
async function setup(t,overrides={}){const directory=await mkdtemp(join(tmpdir(),'xsus-v95-'));t.after(()=>rm(directory,{recursive:true,force:true}));const config={directory,verifyIdentity:async token=>token?{id:token}:null,...overrides};return {directory,config,store:createVersionStore(config)}}
for(const lang of Object.keys(cases))test('recall verified input history beyond source retention '+lang,async t=>{
 const {config,store}=await setup(t,{maxVersions:2});
 const original=await gen(lang),edited=prepareProgramEdit(original,edits[lang].command,lang);await store.save('owner','qa',original,0);await store.save('owner','qa',edited.files,1,{kind:'targeted-edit',focus:edited.focus,operations:edited.operations,changedPaths:['index.html','xs-program.js'],restoredFrom:null});
 await store.save('owner','qa',edited.files,2);const reopened=createVersionStore(config);
 await assert.rejects(reopened.get('owner','qa',1),/Version not found/);
 const memory=await reopened.decisionMemory('owner','qa',3);assert.equal(memory.entries[0].sourceRetained,false);assert(memory.entries[0].recallable);assert.equal(memory.entries[0].programs[0].inputs[0].domain.max,30);assert.equal(memory.entries[1].programs[0].inputs[0].domain.max,45);
 assert.equal(memory.entries[1].operations.length,3);assert.equal(memory.entries[2].kind,'manual');assert.equal(memory.truncated,false);
 const checkpoint=await reopened.decisionCheckpoint('owner','qa',1,3);
 const request=parseProgramMemoryRequest(commands[lang],lang),r=prepareProgramMemoryRestore({request,current:edited.files,checkpoint,language:lang,revision:3});
 const graph=programState(r.files,'index.html').records[0].graph,changed=programState(edited.files,'index.html').records[0].graph;
 assert.deepEqual(graph.outputs,changed.outputs);assert.deepEqual(graph.inputs[0].domain,{kind:'integer',min:1,max:30});assert.deepEqual(graph.inputs[1].domain.options.map(o=>o.value),[10,20]);assert.deepEqual(r.programRestore.fieldKeys,cases[lang].keys.slice(0,2));assert.equal(r.restoredFrom,1);assert.equal(r.operations[0].kind,'program-memory-restore');assert.equal(r.files['design.css'],edited.files['design.css']);
 const only=prepareProgramMemoryRestore({request:parseProgramMemoryRequest(single[lang],lang),current:edited.files,checkpoint,language:lang,revision:3});const partial=programState(only.files,'index.html').records[0].graph;assert.equal(partial.inputs[0].domain.max,30);assert.equal(partial.inputs[1].domain.options[1].value,25);
 await assert.rejects(reopened.decisionCheckpoint('other','qa',1,3),/Revision conflict/);await assert.rejects(reopened.decisionCheckpoint('owner','qa',1,2),/Revision conflict/);
 await store.save('owner','qa',r.files,3,{kind:'targeted-edit',focus:r.focus,operations:r.operations,changedPaths:['index.html','xs-program.js'],restoredFrom:1});const m=await reopened.decisionMemory('owner','qa',4);assert.equal(m.entries.at(-1).restoredFrom,1);assert.equal(m.entries.at(-1).programs[0].inputs[0].domain.max,30);
});
test('bounded journal, sealed integrity, historical view and legacy migration',async t=>{
 const {directory,config,store}=await setup(t,{maxVersions:2}),files={'index.html':'home'};
 for(let r=0;r<102;r++)await store.save('owner','p',files,r);
 const journal=await store.decisionMemory('owner','p',102);assert.equal(journal.entries.length,100);assert.equal(journal.oldestRevision,3);assert.equal(journal.truncated,true);assert.equal((await store.decisionMemory('owner','p',101)).entries.at(-1).revision,101);assert.equal(await store.decisionCheckpoint('owner','p',2,102),null);
 const [owner]=await readdir(directory);const path=join(directory,owner,'p.json'),d=JSON.parse(await readFile(path,'utf8'));const original=structuredClone(d);
 d.journal[0].changedPaths=['tampered.html'];await writeFile(path,JSON.stringify(d));await assert.rejects(store.decisionMemory('owner','p',102),/Integrity failure/);
 delete original.tenantSeal;delete original.journal;delete original.journalSha256;delete original.versions[0].context;delete original.versions[0].contextSha256;await writeFile(path,JSON.stringify(original));
 const legacy=createVersionStore(config),m=await legacy.decisionMemory('owner','p',102);assert.equal(m.entries.length,2);assert.equal(m.entries[0].kind,null);assert.deepEqual(m.entries[0].operations,[]);
 await legacy.save('owner','p',files,102);assert.equal((await legacy.decisionMemory('owner','p',103)).entries.length,3);
});
test('memory refuses incompatible identity, future or replacement boundary, no-op and ambiguous requests',async t=>{
 const {store}=await setup(t),original=await gen('en'),edit=prepareProgramEdit(original,edits.en.command,'en');await store.save('a','p',original,0);await store.save('a','p',edit.files,1);
 const checkpoint=await store.decisionCheckpoint('a','p',1,2),request=parseProgramMemoryRequest(commands.en,'en');
 const args={request,current:edit.files,checkpoint,language:'en',revision:2};
 for(const changes of [{checkpoint:null},{checkpoint:{...checkpoint,programs:[{...checkpoint.programs[0],id:'xs-program-9'}]}},{current:original},{request:{...request,field:'Unknown'}},{request:{...request,title:'Wrong'}},{request:{...request,revision:2}}])assert.throws(()=>prepareProgramMemoryRestore({...args,...changes}),/Clarification required/);
 await store.save('a','p',edit.files,2,{kind:'replacement-draft',focus:null,operations:[],changedPaths:[],restoredFrom:null});assert.equal(await store.decisionCheckpoint('a','p',1,3),null);assert.equal((await store.decisionMemory('a','p',3)).entries[0].recallable,false);
 assert.throws(()=>parseProgramMemoryRequest('Restore input settings of tool "Rental estimate" from version unknown','en'),/Clarification required/);
});
test('real persistent runtime independently replays recalled checkpoint, requires QA receipt and preserves current formulas',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-v95-runtime-'));const config={directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:input=>createCoreRegeneration({transport,name:'QA Memory',language:'en'})({...input,revision:input.expectedRevision})},rt=await createPersistentRuntime(config);t.after(async()=>{await rt.flushTraffic();await rm(directory,{recursive:true,force:true})});
 const id=(await rt.generate('owner',{name:'QA Memory',language:'en',prompt:cases.en.prompt})).job.id,original=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,original,0);
 const propose=(prompt,files,expectedRevision)=>rt.proposeVersion('owner',id,{prompt,files,expectedRevision,language:'en',executionAllowed:false});
 const apply=async p=>{const q=await rt.previewProposalQuality('owner',id,{proposalId:p.proposalId,sourceRevision:p.baseRevision,paths:p.qualityVerification.pages,files:p.files});return rt.saveVersion('owner',id,p.files,p.baseRevision,p.proposalId,q.qualityReceipt)};
 const e=await propose(edits.en.command,original,1);await apply(e);
 // 20 subsequent saved revisions age out source 1; compact checkpoint remains.
 for(let revision=2;revision<21;revision++)await rt.saveVersion('owner',id,e.files,revision);
 await assert.rejects(rt.getVersion('owner',id,1),/Version not found/);
 const before=await rt.getVersion('owner',id,21);assert.equal(before.memory.decisionMemory.entries[0].sourceRetained,false);assert.equal(before.memory.decisionMemory.entries[0].recallable,true);
 const p=await propose(commands.en,e.files,21);assert(p.qualityVerification.staticPassed);assert.equal(p.programRestore.revision,1);assert.equal(p.functionalImpact.newIssueCount,0);assert.equal((await rt.getVersion('owner',id,21)).memory.decisionMemory.entries.length,21);
 await assert.rejects(rt.saveVersion('owner',id,p.files,21,p.proposalId),/Proposal verification required/);
 const save=await apply(p);assert.equal(save.revision,22);assert.equal(save.memory.lastChange.restoredFrom,1);assert.equal(save.memory.decisionMemory.entries.at(-1).restoredFrom,1);
 const restarted=await createPersistentRuntime(config),after=await restarted.getVersion('owner',id,22);assert.equal(after.memory.decisionMemory.entries.length,22);const a=programState(after.files,'index.html').records[0].graph;assert.equal(a.inputs[0].domain.max,30);assert.deepEqual(a.outputs,programState(e.files,'index.html').records[0].graph.outputs);assert.equal((await restarted.getPublication('owner',id)).published,false);await restarted.flushTraffic();
});
