import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID,createHash} from 'node:crypto';
import {JSDOM,VirtualConsole} from 'jsdom';
import {generateFromPrompt} from '../../intelligence.mjs';
import {createPersistentRuntime} from '../../persistent-runtime.mjs';
import {createPersistentGateway} from '../../persistent-gateway.mjs';
import {createCoreRegeneration} from '../../core-regeneration.mjs';
import {importArchive} from '../../archive-import.mjs';
const frozen=await readFile(new URL('../fixtures/v4-independent-evaluation.json',import.meta.url));
assert.equal(createHash('sha256').update(frozen).digest('hex'),'a2a37919843d0ceb459a146351a3e7ad6bb8569b4b970a21d563d1d4f7ed8491');
const fixtures=JSON.parse(frozen);
const expectedPaths={sq:'porosite.html',en:'projects.html',fr:'materiel.html'};
for(const [language,f] of Object.entries(fixtures))test('Independent V4 business lifecycle '+language,async t=>{
 // Deliberately narrow transport stub: evaluates the engine, not remote cores.
 const transport={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:{sq:'Kreu',en:'Home',fr:'Accueil'}[language],sections:[{kind:'hero',title:f.name}]}]}})};
 const directory=await mkdtemp(join(tmpdir(),'xsus-v46-'));
 const config={directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:input=>createCoreRegeneration({transport,name:f.name,language})({...input,revision:input.expectedRevision})};
 const runtime=await createPersistentRuntime(config),{server}=createPersistentGateway({runtime});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));
 t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const rejected=await generateFromPrompt({name:f.name,prompt:f.negative,language},transport);assert.equal(rejected.status,'clarification_required');
 const {job}=await runtime.generate('owner',{name:f.name,prompt:f.prompt,language}),id=job.id,files=importArchive((await runtime.download('owner',id)).archive).files;
 assert.deepEqual(Object.keys(files).filter(p=>p.endsWith('.html')).sort(),['index.html',expectedPaths[language]].sort());
 const root='http://127.0.0.1:'+server.address().port,base=root+'/projects/'+id;
 const call=(path,body,token='owner')=>fetch(base+path,{headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})});
 const c=(await runtime.getCollections('owner',id)).collections[0];assert.equal(c.schema.access,'private');assert.equal(c.schema.limit,5);
 const record=(values,revision=0)=>({action:'create',collectionId:c.id,sourceRevision:0,expectedRevision:revision,requestId:randomUUID(),payload:{values}});
 assert.equal((await call('/collections',record({...f.values,...f.invalid}))).status,400);
 assert.equal((await call('/collections',record(f.values),'other')).status,404);
 assert.equal((await call('/collections',record(f.values))).status,200);
 assert.equal((await call('/collections',record(f.values,1))).status,409);
 const privateRecord=(await runtime.getCollections('owner',id)).collections[0].records[0];assert(privateRecord);
 const opts={sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
 function prove(html,vectors){
  const faults=[],vc=new VirtualConsole();vc.on('jsdomError',e=>faults.push(e));
  const d=new JSDOM(html,{url:root+'/sites/'+id+'/index.html',runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc});t.after(()=>d.window.close());
  const box=d.window.document.querySelector('[data-xs-program]');assert(box);const inputs=[...box.querySelectorAll('input[data-xs-program-input]')],outputs=[...box.querySelectorAll('output[data-xs-program-output]')];assert.equal(inputs.length,f.inputs.length);assert.equal(outputs.length,3);
  for(const [values,expected] of vectors){values.forEach((v,i)=>{inputs[i].value=String(v);inputs[i].dispatchEvent(new d.window.Event('input',{bubbles:true}))});assert.deepEqual(outputs.map(x=>x.textContent),expected)}
  inputs[0].value='';inputs[0].dispatchEvent(new d.window.Event('input',{bubbles:true}));assert(outputs.every(o=>o.textContent===box.getAttribute('data-xs-program-empty')));
  assert.deepEqual(faults,[]);
 }
 const original=(await runtime.previewPublication('owner',id,{...opts,path:'index.html'})).html;
 assert.doesNotMatch(original,new RegExp(f.values.email.replaceAll('.','\\.')));
 prove(original,f.vectors);prove(files['index.html'].replace('<script src="xs-program.js" defer></script>',()=>'<script>'+files['xs-program.js']+'</script>'),f.vectors);
 const result=await call('/regenerate',{prompt:f.edit,language,expectedRevision:0,files,executionAllowed:false});assert.equal(result.status,200,await result.clone().text());const proposal=await result.json();
 assert(proposal.qualityVerification.required);assert(proposal.qualityVerification.staticPassed);assert.equal(proposal.files[expectedPaths[language]],files[expectedPaths[language]]);assert.notEqual(proposal.files['xs-program.js'],files['xs-program.js']);
 assert.equal((await call('/versions',{expectedRevision:0,files:proposal.files,proposalId:proposal.proposalId})).status,409);
 const q=await call('/regenerate/quality',{proposalId:proposal.proposalId,sourceRevision:0,paths:proposal.qualityVerification.pages,files:proposal.files});assert.equal(q.status,200);const candidate=await q.json();
 assert(candidate.qualityReceipt);prove(candidate.pages.find(p=>p.path==='index.html').html,[f.edited]);
 // The previously inactive conditional branch must be unchanged in both SQ and FR.
 if(language!=='en')prove(candidate.pages.find(p=>p.path==='index.html').html,[f.vectors[0]]);
 const saved=await call('/versions',{expectedRevision:0,files:proposal.files,proposalId:proposal.proposalId,qualityReceipt:candidate.qualityReceipt});assert.equal(saved.status,201,await saved.clone().text());
 const persisted=(await runtime.getCollections('owner',id)).collections[0].records;assert.deepEqual(persisted,[privateRecord]);assert.equal((await runtime.getPublication('owner',id)).published,false);
 const restarted=await createPersistentRuntime(config);const after=(await restarted.previewPublication('owner',id,{...opts,sourceRevision:1,path:'index.html'})).html;prove(after,[f.edited]);assert.deepEqual((await restarted.getCollections('owner',id)).collections[0].records,[privateRecord]);await restarted.flushTraffic();
 assert.equal((await fetch(root+'/sites/'+id+'/index.html')).status,404);
});
