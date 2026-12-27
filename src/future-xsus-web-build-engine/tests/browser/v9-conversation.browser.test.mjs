import test from 'node:test';import assert from 'node:assert/strict';import {JSDOM,VirtualConsole} from 'jsdom';import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {randomUUID} from 'node:crypto';
import {generateFromPrompt} from '../../intelligence.mjs';import {createPersistentRuntime} from '../../persistent-runtime.mjs';import {createPersistentGateway} from '../../persistent-gateway.mjs';import {createCoreRegeneration} from '../../core-regeneration.mjs';import {importArchive} from '../../archive-import.mjs';import {programState} from '../../program-source.mjs';import {cases,transport} from '../fixtures/v9-typed-program-fixtures.mjs';import {edits} from '../fixtures/v9-conversation-fixtures.mjs';
for(const [language,c] of Object.entries(cases))test('reviewed conversation, HTTP, exact source and saved history '+language,async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-v94-')),regenerate=input=>createCoreRegeneration({transport,name:'QA Editor',language})({...input,revision:input.expectedRevision});
 const config={directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate},rt=await createPersistentRuntime(config),{server}=createPersistentGateway({runtime:rt});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{recursive:true,force:true})});
 const id=(await rt.generate('owner',{name:'QA Editor',language,prompt:c.prompt+(language==='en'?'\nData collection: Work requests\nFields: Name = text; Email = email\nAccess: private\nRules: unique Email; maximum 25':'')})).job.id,files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
 if(language==='en'){const collection=(await rt.getCollections('owner',id)).collections[0];await rt.mutateCollections('owner',id,{action:'create',collectionId:collection.id,sourceRevision:1,expectedRevision:0,requestId:randomUUID(),payload:{values:{name:'QA private',email:'qa-v94@example.invalid'}}})}
 const req={prompt:edits[language].command,language,expectedRevision:1,files,executionAllowed:false},proposal=await rt.proposeVersion('owner',id,req);
 assert(proposal.qualityVerification.required);assert(proposal.qualityVerification.staticPassed);assert.equal(proposal.functionalImpact.changedCount,1);assert.equal(proposal.functionalImpact.newIssueCount,0);
 assert.deepEqual((await rt.getVersion('owner',id,1)).files,files);
 await assert.rejects(rt.proposeVersion('other',id,req));await assert.rejects(rt.saveVersion('owner',id,proposal.files,1,proposal.proposalId),/Proposal verification required/);
 const quality=await rt.previewProposalQuality('owner',id,{proposalId:proposal.proposalId,sourceRevision:1,paths:proposal.qualityVerification.pages,files:proposal.files});
 assert(quality.qualityReceipt);
 const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},base='http://127.0.0.1:'+server.address().port+'/sites/'+id+'/';
 assert.equal((await fetch(base+'index.html')).status,404);
 function dom(html){const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));const d=new JSDOM(html,{url:base+'index.html',runScripts:'dangerously',virtualConsole:vc});t.after(()=>d.window.close());return {d,errors}}
 function prove({d,errors},max,value,total){
  const doc=d.window.document,fields=c.keys.map(k=>doc.querySelector('[data-xs-program-input="'+k+'"]')),outs=[...doc.querySelectorAll('[data-xs-program-output]')],empty=doc.querySelector('[data-xs-program]').getAttribute('data-xs-program-empty');
  const set=(el,v)=>{el.value=String(v);el.dispatchEvent(new d.window.Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}))};
  const expect=v=>assert.deepEqual(outs.map(o=>o.textContent),v);
  assert.equal(fields[0].max,String(max));set(fields[0],3);set(fields[1],value);set(fields[2],2.5);expect([String(3*value),String(total)]);set(fields[0],max+1);expect([empty,empty]);set(fields[0],max);expect([String(max*value),String(max*value+2.5+(max===45?5:0))]);assert.deepEqual(errors,[]);
 }
 const original=await rt.previewPublication('owner',id,{...opts,path:'index.html'});prove(dom(original.html),30,20,62.5);
 const exported=proposal.files['index.html'].replace('<script src="xs-program.js" defer></script>',()=>'<script>'+proposal.files['xs-program.js']+'</script>');prove(dom(exported),45,25,82.5);
 const saved=await rt.saveVersion('owner',id,proposal.files,1,proposal.proposalId,quality.qualityReceipt);assert.equal(saved.revision,2);assert.equal(saved.memory.analysis.engineeringPlan.sourceMatches,false);assert.equal(saved.memory.analysis.programs.programs[0].inputs[0].domain.max,45);
 if(language==='en'){const records=await rt.getCollections('owner',id);assert.equal(records.revision,1);assert.equal(records.collections[0].records[0].values.email,'qa-v94@example.invalid')}
 await assert.rejects(rt.saveVersion('owner',id,proposal.files,1,proposal.proposalId,quality.qualityReceipt));
 const next=await rt.previewPublication('owner',id,{...opts,sourceRevision:2,path:'index.html'});prove(dom(next.html),45,25,82.5);
 const follow=await rt.proposeVersion('owner',id,{...req,prompt:edits[language].follow,expectedRevision:2,files:proposal.files});assert.equal(follow.operations.length,2);assert.equal(programState(follow.files,'index.html').records[0].graph.inputs[1].domain.options[1].label,'Gold');
 const forged=await createPersistentRuntime({...config,regenerate:async input=>{const r=await regenerate(input);return {...r,files:{...r.files,'index.html':r.files['index.html'].replace('</main>','<p>forged extra change</p></main>')}}}});
 await assert.rejects(forged.proposeVersion('owner',id,{...req,prompt:edits[language].follow,expectedRevision:2,files:proposal.files}),/Invalid program edit proposal/);await forged.flushTraffic();
 const restarted=await createPersistentRuntime(config);const persisted=await restarted.getVersion('owner',id,2);assert.deepEqual(persisted.files,proposal.files);const restored=await restarted.restoreVersion('owner',id,1,2);assert.equal(restored.revision,3);assert.equal(restored.memory.analysis.engineeringPlan.sourceMatches,true);assert.equal(restored.memory.analysis.programs.programs[0].inputs[0].domain.max,30);if(language==='en')assert.equal((await restarted.getCollections('owner',id)).collections[0].records[0].values.email,'qa-v94@example.invalid');await restarted.flushTraffic();
 assert.equal((await fetch(base+'index.html')).status,404);
});
