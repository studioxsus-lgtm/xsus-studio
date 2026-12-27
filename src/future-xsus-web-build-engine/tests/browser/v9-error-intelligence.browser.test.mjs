import test from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {JSDOM,VirtualConsole} from 'jsdom';
import {createPersistentRuntime} from '../../persistent-runtime.mjs';import {createPersistentGateway} from '../../persistent-gateway.mjs';import {importArchive} from '../../archive-import.mjs';import {programScriptV2} from '../../program-source.mjs';import {cases,generate} from '../fixtures/v9-typed-transfer-fixtures.mjs';
test('authenticated error diagnosis is revision-bound, private, and actual program failures are localized',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-v98-test-')),rt=await createPersistentRuntime({directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generate(input.prompt,input.language)}),{server}=createPersistentGateway({runtime:rt});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{recursive:true,force:true})});
 const prompt=cases.en.prompt.replace('Base times 1.2','Base plus 1000'),id=(await rt.generate('owner',{name:'QA Diagnosis',language:'en',prompt})).job.id,files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
 const origin='http://127.0.0.1:'+server.address().port,base=origin+'/projects/'+id+'/publication/',opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},send=(endpoint,input,token='owner')=>fetch(base+endpoint,{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(input)});
 const raw=await send('check',opts);assert.equal(raw.status,200);const report=await raw.json();assert(report.ready);assert(report.errorIntelligence.complete);assert.equal(report.errorIntelligence.findings[0].search.example.value,1010);
 assert.equal((await send('check',opts,'other')).status,404);assert.notEqual((await send('check',{...opts,sourceRevision:0})).status,200);
 const batch=await(await send('preview',{...opts,paths:['index.html']})).json(),qa=batch.pages[0];assert(qa.transfer.edges[0].search);
 const broken=qa.html.replace('<script>'+programScriptV2+'</script>',''),posts=[],vc=new VirtualConsole();
 const d=new JSDOM(broken,{url:origin,runScripts:'dangerously',virtualConsole:vc,beforeParse(w){const old=w.postMessage;w.postMessage=(m,...rest)=>{posts.push(m);return old.call(w,m,...rest)}}});t.after(()=>d.window.close());
 await new Promise(r=>d.window.addEventListener('load',r,{once:true}));const behavior=posts.find(p=>p.type==='xsus-behavior-v1');
 assert(behavior?.failed>0);assert(behavior.diagnosticCases.some(p=>p.id==='xs-program-1'&&p.code==='program_output_mismatch'&&p.field));assert(!JSON.stringify(behavior.diagnosticCases).includes('1010'));
 assert.equal((await fetch(origin+'/sites/'+id+'/index.html')).status,404);assert.deepEqual((await rt.getVersion('owner',id,1)).files,files);
});
