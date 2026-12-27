import test from 'node:test';import assert from 'node:assert/strict';import {JSDOM,VirtualConsole} from 'jsdom';import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {generateFromPrompt} from '../../intelligence.mjs';import {createPersistentRuntime} from '../../persistent-runtime.mjs';import {createPersistentGateway} from '../../persistent-gateway.mjs';import {importArchive} from '../../archive-import.mjs';import {cases,transport} from '../fixtures/v9-typed-program-fixtures.mjs';
import {browserCalculationProbe,createCalculationBehaviorPlan} from '../../calculation-behavior.mjs';
for(const [language,c] of Object.entries(cases))test('real HTTP, private QA and exported typed dynamic code '+language,async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-typed-v9-')),config={directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport)},rt=await createPersistentRuntime(config),{server}=createPersistentGateway({runtime:rt});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{recursive:true,force:true})});
 const id=(await rt.generate('owner',{name:'QA typed',language,prompt:c.prompt})).job.id,files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
 const plan=(await rt.getVersion('owner',id,1)).memory;assert(plan.analysis.engineeringPlan.sourceMatches);assert.equal(plan.analysis.programs.programs[0].inputs[1].domain.kind,'choice');
 const base='http://127.0.0.1:'+server.address().port+'/sites/'+id+'/',options={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};assert((await rt.checkPublication('owner',id,options)).ready);
 function dom(html,url=base+'index.html'){const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));const d=new JSDOM(html,{url,runScripts:'dangerously',virtualConsole:vc});t.after(()=>d.window.close());return {d,errors}}
 function exercise({d,errors}){
  const doc=d.window.document,fields=c.keys.map(k=>doc.querySelector('[data-xs-program-input="'+k+'"]')),outs=[...doc.querySelectorAll('[data-xs-program-output]')],empty=doc.querySelector('[data-xs-program]').getAttribute('data-xs-program-empty');
  const set=(el,v)=>{el.value=String(v);el.dispatchEvent(new d.window.Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}))};
  const expect=v=>assert.deepEqual(outs.map(o=>o.textContent),v);
  expect([empty,empty]);set(fields[0],3);set(fields[1],20);set(fields[2],2.5);expect(['60','62.5']);set(fields[1],10);expect(['30','32.5']);
  set(fields[0],1.5);expect([empty,empty]);set(fields[0],31);expect([empty,empty]);set(fields[0],30);expect(['300','302.5']);
  set(fields[2],51);expect([empty,empty]);set(fields[2],50);expect(['300','350']);
  const injected=doc.createElement('option');injected.value='999';injected.textContent='forged';fields[1].append(injected);set(fields[1],999);expect([empty,empty]);injected.remove();set(fields[1],20);expect(['600','650']);
  assert.deepEqual(errors,[]);
 }
 const exported=files['index.html'].replace(/<script src="[^"]*xs-program.js" defer><\/script>/,()=>'<script>'+files['xs-program.js']+'</script>');exercise(dom(exported));
 const preview=await rt.previewPublication('owner',id,{...options,path:'index.html'});assert(!preview.submissionsEnabled);const p=dom(preview.html);exercise(p);
 const probe=createCalculationBehaviorPlan(files,'index.html');const measured=p.d.window.eval('('+browserCalculationProbe.toString()+')('+JSON.stringify(probe.records)+')');assert.deepEqual(JSON.parse(JSON.stringify(measured)),{passed:8,failed:0,measured:8});
 assert.equal((await fetch(base+'index.html')).status,404);const release=await rt.mutatePublication('owner',id,{...options,action:'publish',approved:true});const response=await fetch(base+'index.html');assert.equal(response.status,200);exercise(dom(await response.text()));
 await rt.mutatePublication('owner',id,{...options,expectedRelease:release.release,action:'unpublish'});assert.equal((await fetch(base+'index.html')).status,404);
 const restarted=await createPersistentRuntime(config);const after=(await restarted.getVersion('owner',id,1)).memory;assert.deepEqual(after.analysis.programs.programs[0].inputs,plan.analysis.programs.programs[0].inputs);await restarted.flushTraffic();
});
