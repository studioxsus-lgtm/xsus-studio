import test from 'node:test';import assert from 'node:assert/strict';import {JSDOM,VirtualConsole} from 'jsdom';import {createHash,randomUUID} from 'node:crypto';import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {createPersistentRuntime} from '../../persistent-runtime.mjs';import {createPersistentGateway} from '../../persistent-gateway.mjs';import {importArchive} from '../../archive-import.mjs';import {programAnalysis} from '../../program-source.mjs';import {transferScriptV2} from '../../typed-transfer-runtime.mjs';import {cases,combinedPrompt,generate,database} from '../fixtures/v9-typed-transfer-fixtures.mjs';
for(const [language,c] of Object.entries(cases))test('linked typed program, real HTTP private relationships and no trusted client prices '+language,async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-v96-')),config={directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generate(input.prompt,input.language)},rt=await createPersistentRuntime(config),{server}=createPersistentGateway({runtime:rt});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{recursive:true,force:true})});
 const id=(await rt.generate('owner',{name:'QA integration',language,prompt:combinedPrompt(language)})).job.id,files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
 const memory=(await rt.getVersion('owner',id,1)).memory;assert(memory.analysis.integrations.complete);assert.equal(memory.analysis.integrations.edges.length,4);assert(!JSON.stringify(memory.analysis.integrations).includes('qa-v62@example.invalid'));
 const rows=programAnalysis(files).programs,a=rows.find(p=>p.link.direction==='send'),b=rows.find(p=>p.link.direction==='receive'),origin='http://127.0.0.1:'+server.address().port,base=origin+'/sites/'+id+'/',endpoint=origin+'/projects/'+id+'/collections';
 const request=(body,token='owner')=>fetch(endpoint,{method:body===undefined?'GET':'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
 let data=await(await request()).json();const db=database[language],get=title=>data.collections.find(r=>r.schema.title===title);
 const payload=(title,action,payload)=>({action,collectionId:get(title).id,payload,sourceRevision:1,expectedRevision:data.revision,requestId:randomUUID()});
 async function mutate(title,action,body){const r=await request(payload(title,action,body));assert.equal(r.status,200,await r.clone().text());data=await r.json();return get(title).records.at(-1)?.id}
 const customer=await mutate(db.client,'create',{values:db.clientInput}),product=await mutate(db.product,'create',{values:db.productInput});await mutate(db.client,'review',{id:customer,status:'approved'});await mutate(db.product,'review',{id:product,status:'approved'});
 const order={[db.clientKey]:customer,[db.productKey]:product,[db.quantityKey]:3,[db.budgetKey]:db.rate*3};
 const forged=await request(payload(db.order,'create',{values:{...order,[db.lookupKey]:20,[db.totalKey]:72}}));assert.equal(forged.status,400);assert.equal((await(await request()).json()).revision,data.revision);
 await mutate(db.order,'create',{values:order});assert.equal(get(db.order).records[0].values[db.lookupKey],db.rate);assert.equal(get(db.order).records[0].values[db.totalKey],3*db.rate);assert.equal((await request(undefined,'other')).status,404);
 const savedRecords=structuredClone(data.collections),opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};assert((await rt.checkPublication('owner',id,opts)).ready);
 function dom(html,url){const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e.message));const d=new JSDOM(html,{url,runScripts:'dangerously',virtualConsole:vc});t.after(()=>d.window.close());return {d,errors}}
 function set(d,el,v){el.value=String(v);el.dispatchEvent(new d.window.Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}))}
 function produce(doc){const {d,errors}=doc,root=d.window.document,fields=c.keys.map(k=>root.querySelector('[data-xs-program-input="'+k+'"]')),go=root.querySelector('.xs-program-transfer-go');
  assert(go.hidden);set(d,fields[0],3);assert(go.hidden);set(d,fields[1],20);assert(!go.hidden);
  let u=new URL(go.href),params=new URLSearchParams(u.hash.slice(1));assert.equal(params.get(c.dest[0]),'72');assert.equal(params.get(c.dest[2]),'3');assert.equal(params.get(c.dest[3]),'20');assert.equal(params.size,4);assert.equal(u.search,'');
  set(d,fields[0],31);assert(go.hidden);set(d,fields[0],3);assert(!go.hidden);
  const fake=root.createElement('option');fake.value='99';fields[1].append(fake);set(d,fields[1],99);assert(go.hidden);fake.remove();set(d,fields[1],20);assert(!go.hidden);
  set(d,fields[0],21);assert(!go.hidden);const incompatible=new URL(go.href);set(d,fields[0],3);assert.deepEqual(errors,[]);return {good:new URL(go.href),incompatible};
 }
 function consume(doc){const {d,errors}=doc,root=d.window.document,fields=c.dest.map(k=>root.querySelector('[data-xs-program-input="'+k+'"]')),outputs=[...root.querySelectorAll('section[data-xs-program] output')];
  assert.equal(fields[0].value,'72');assert.equal(fields[2].value,'3');assert.equal(fields[3].value,'20');set(d,fields[1],8);assert.deepEqual(outputs.map(x=>x.textContent),['80','103']);assert.deepEqual(errors,[]);
 }
 const inline=p=>files[p].replace(/<script src="[^"]*xs-program.js" defer><\/script>/,()=>'<script>'+files['xs-program.js']+'</script>');
 const exported=produce(dom(inline(a.path),'https://example.invalid/'+a.path));consume(dom(inline(b.path),exported.good.href));assert([...dom(inline(b.path),exported.incompatible.href).d.window.document.querySelectorAll('[data-xs-program-input]')].every(i=>i.value===''));
 const privatePage=await rt.previewPublication('owner',id,{...opts,path:a.path});assert(!privatePage.submissionsEnabled);assert(dom(privatePage.html,base+a.path).d.window.document.querySelector('.xs-program-transfer-go').hidden);
 assert.equal((await fetch(base+a.path)).status,404);
 const release=await rt.mutatePublication('owner',id,{...opts,action:'publish',approved:true}),source=await fetch(base+a.path);assert.equal(source.status,200);assert(source.headers.get('content-security-policy').includes(createHash('sha256').update(transferScriptV2).digest('base64')));
 const links=produce(dom(await source.text(),base+a.path));assert.equal(links.good.pathname,'/sites/'+id+'/'+b.path);
 const response=await fetch(links.good);assert.equal(response.status,200);const html=await response.text();consume(dom(html,links.good.href));consume(dom(html,links.good.href));
 for(const bad of [links.incompatible.href,links.good.href.replace(c.dest[3]+'=20',c.dest[3]+'=99'),links.good.href.replace(c.dest[2]+'=3',c.dest[2]+'=1.5'),links.good.href+'&'+c.dest[0]+'=5',links.good.href.replace(a.link.binding,'12345678-1234-1234-1234-123456789abc')])assert([...dom(html,bad).d.window.document.querySelectorAll('[data-xs-program-input]')].every(i=>i.value===''),bad);
 const publicText=await(await fetch(base+a.path)).text();for(const secret of [db.clientInput.email,customer,product]){assert(!html.includes(secret));assert(!publicText.includes(secret))}
 assert.deepEqual((await(await request()).json()).collections,savedRecords);await rt.mutatePublication('owner',id,{...opts,expectedRelease:release.release,action:'unpublish'});assert.equal((await fetch(base+a.path)).status,404);assert.equal((await fetch(base+b.path)).status,404);
 const reopened=await createPersistentRuntime(config);assert.deepEqual((await reopened.getCollections('owner',id)).collections,savedRecords);assert.deepEqual((await reopened.getVersion('owner',id,1)).memory.analysis.integrations,memory.analysis.integrations);await reopened.flushTraffic();
});
