import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM,VirtualConsole} from 'jsdom';
import {createPersistentRuntime} from '../../persistent-runtime.mjs';
import {createPersistentGateway} from '../../persistent-gateway.mjs';
import {importArchive} from '../../archive-import.mjs';
import {programAnalysis} from '../../program-source.mjs';
import {createHash} from 'node:crypto';
import {transferScript} from '../../program-transfer.mjs';
import {samples,generate} from '../fixtures/program-transfer-fixtures.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
for(const [language,prompt] of Object.entries(samples))test('real HTTP release and export cross-page transfer '+language,async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-transfer-')),runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generate(input.prompt,input.language)}),{server}=createPersistentGateway({runtime});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',{prompt,name:'QA Transfer',language}),id=created.job.id,files=importArchive((await runtime.download('owner',id)).archive).files;
 const rows=programAnalysis(files).programs,a=rows.find(p=>p.link.direction==='send'),b=rows.find(p=>p.link.direction==='receive');
 const origin='http://127.0.0.1:'+server.address().port,base=origin+'/sites/'+id+'/',options={sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
 function dom(html,url){const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e));const d=new JSDOM(html,{url,runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc});t.after(()=>d.window.close());return {d,errors}}
 function set(d,el,v){el.value=String(v);el.dispatchEvent(new d.window.Event('input',{bubbles:true}))}
 function produce(doc){const {d,errors}=doc,root=d.window.document,fields=[...root.querySelectorAll('section[data-xs-program] input')],go=root.querySelector('.xs-program-transfer-go');
  assert(go.hidden);set(d,fields[0],3);assert(go.hidden);set(d,fields[1],20);assert(!go.hidden);
  let u=new URL(go.href);assert.equal(u.search,'');const params=new URLSearchParams(u.hash.slice(1));assert.equal(params.get(a.link.mapping[0].to),'72');assert.equal(params.get(a.link.mapping[1].to),'3');assert.equal(params.size,3);
  set(d,fields[1],'');assert(go.hidden);assert(!go.getAttribute('href').includes('#xsus-transfer'));set(d,fields[1],20);assert(!go.hidden);
  assert.deepEqual(errors,[]);return new URL(go.href);
 }
 function consume(doc){const {d,errors}=doc,root=d.window.document,fields=[...root.querySelectorAll('section[data-xs-program] input')],outputs=[...root.querySelectorAll('section[data-xs-program] output')];
  assert.equal(fields[0].value,'72');assert.equal(fields[2].value,'3');set(d,fields[1],8);assert.deepEqual(outputs.map(x=>x.textContent),['80','91']);assert.deepEqual(errors,[]);
 }
 const inline=p=>files[p].replace(/<script src="[^"]*xs-program.js" defer><\/script>/,()=>'<script>'+files['xs-program.js']+'</script>');
 const exported=produce(dom(inline(a.path),'https://example.invalid/'+a.path));assert.equal(exported.pathname,'/'+b.path);consume(dom(inline(b.path),exported.href));
 assert((await runtime.checkPublication('owner',id,options)).ready);
 const privatePage=await runtime.previewPublication('owner',id,{...options,path:a.path}),privateDom=dom(privatePage.html,base+a.path);assert.equal(privatePage.submissionsEnabled,false);assert(privateDom.d.window.document.querySelector('.xs-program-transfer-go').hidden);
 assert.equal((await fetch(base+a.path)).status,404);
 await runtime.mutatePublication('owner',id,{...options,action:'publish',approved:true});
 const source=await fetch(base+a.path);assert.equal(source.status,200);assert(source.headers.get('content-security-policy').includes(createHash('sha256').update(transferScript).digest('base64')));
 const link=produce(dom(await source.text(),base+a.path));assert.equal(link.pathname,'/sites/'+id+'/'+b.path);
 const response=await fetch(link);assert.equal(response.status,200);const html=await response.text();consume(dom(html,link.href));
 // Reload retains exactly the explicitly transferred inputs; malformed,
 // duplicate, missing, unmatched or out-of-range values are all rejected.
 consume(dom(html,link.href));
 for(const bad of [link.href.replace(a.link.binding,'12345678-1234-1234-1234-123456789abc'),link.href+'&'+a.link.mapping[0].to+'=99',link.href.replace('=72','=1e99'),link.href.replace('=72','=oops'),link.href.replace('&'+a.link.mapping[1].to+'=3',''),link.href+'&unknown=3']){
  const {d}=dom(html,bad);assert([...d.window.document.querySelectorAll('section[data-xs-program] input')].every(i=>i.value===''));
 }
 assert.equal((await runtime.getOperations('owner',id)).contacts.length,0);
});
