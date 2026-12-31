import {test} from 'node:test';import assert from 'node:assert/strict';
import {JSDOM,VirtualConsole} from 'jsdom';
import {generateFromPrompt} from '../../intelligence.mjs';import {importArchive} from '../../archive-import.mjs';import {createPersistentRuntime} from '../../persistent-runtime.mjs';import {createPersistentGateway} from '../../persistent-gateway.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
const transport={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
const fixtures={
 sq:{prompt:'Krijo website për aktivitet kulturor. Pa pagesa online.\nKoleksion të dhënash: Regjistrimet\nFushat: Emri = tekst; Email = email; Persona = numër i plotë 1-8; Seanca = zgjedhje(Mëngjes|Pasdite)\nAksesi: kërkesa publike\nRregullat: unik Email; maksimum 2',values:{emri:'Test XSUS',email:'qa@example.invalid',persona:'4',seanca:'Mëngjes'},invalid:{persona:'9'}},
 en:{prompt:'Create a website for a repair shop. No online payments.\nData collection: Work requests\nFields: Customer = text; Email = email; Budget = decimal 0-1000; Date? = date\nAccess: public requests\nRules: unique Email; maximum 2',values:{customer:'Test XSUS',email:'qa@example.invalid',budget:'120.5',date:'2030-01-02'},invalid:{budget:'1001'}},
 fr:{prompt:'Créez un site professionnel pour un atelier. Sans paiement en ligne.\nCollection de données: Demandes de devis\nChamps: Nom = texte; Email = email; Quantité = entier 1-10; Service = choix(Réparation|Visite)\nAccès: demandes publiques\nRègles: unique Email; maximum 2',values:{nom:'Test XSUS',email:'qa@example.invalid',quantite:'5',service:'Réparation'},invalid:{service:'Autre'}}
};
for(const [language,f] of Object.entries(fixtures))test('real generated public form, owner-only records, validation and durable lifecycle '+language,async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-collection-browser-')),config={directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt(input,transport)};
 let runtime=await createPersistentRuntime(config);const {server}=createPersistentGateway({runtime});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const base='http://127.0.0.1:'+server.address().port,{job}=await runtime.generate('owner',{prompt:f.prompt,name:'QA',language}),id=job.id,endpoint=base+'/projects/'+id+'/collections',page=base+'/sites/'+id+'/index.html';
 const call=(token,body)=>fetch(endpoint,{headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{method:'POST',body:JSON.stringify(body)}:{})});
 assert.equal((await call(null)).status,401);assert.equal((await call('other')).status,404);
 let data=await(await call('owner')).json(),collection=data.collections[0];assert.equal(collection.records.length,0);assert.equal(data.publicAccess,false);
 const opts={sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
 assert((await runtime.checkPublication('owner',id,opts)).ready);
 const qa=(await runtime.previewPublication('owner',id,{...opts,paths:['index.html']})).pages[0];assert.equal(qa.behavior.collectionCases,4);
 let resolve;const receipt=new Promise(r=>resolve=r),privateDom=new JSDOM(qa.html,{url:page,runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:new VirtualConsole(),beforeParse(w){w.postMessage=d=>{if(d?.type==='xsus-behavior-v1')resolve(d)}}});t.after(()=>privateDom.window.close());
 let timer;const result=await Promise.race([receipt,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Missing QA receipt')),3000)})]).finally(()=>clearTimeout(timer));assert.equal(result.passed,4,JSON.stringify(result));assert.equal(privateDom.window.document.querySelector('form button').disabled,true);assert.equal(privateDom.window.document.querySelector('form input[name="release"]'),null);
 const route=base+'/sites/'+id+'/collect/'+collection.id;assert.equal((await fetch(route,{method:'POST',body:new URLSearchParams({release:randomUUID(),requestId:randomUUID(),consent:'on'})})).status,404);
 const published=await runtime.mutatePublication('owner',id,{...opts,action:'publish',approved:true});
 const source=await(await fetch(page)).text(),dom=new JSDOM(source,{url:page});t.after(()=>dom.window.close());const form=dom.window.document.querySelector('form[action$="/collect/'+collection.id+'"]');assert(form);assert.equal(form.querySelector('button').disabled,false);
 assert.equal((await fetch(route)).status,405);
 const post=(params)=>fetch(route,{method:'POST',body:params});
 function payload(values,requestId=randomUUID(),release=published.release){return new URLSearchParams({release,requestId,consent:'on',...Object.fromEntries(Object.entries(values).map(([k,v])=>['f_'+k,v]))})}
 const requestId=form.querySelector('input[name="requestId"]').value,params=payload(f.values,requestId,form.querySelector('input[name="release"]').value);
 assert.equal((await post(payload({...f.values,...f.invalid}))).status,400);
 assert.equal((await post(payload({...f.values,role:'admin'}))).status,400);
 assert.equal((await post(payload(f.values,randomUUID(),randomUUID()))).status,409);
 const saved=await post(params);assert.equal(saved.status,200);assert.doesNotMatch(await saved.text(),/qa@example.invalid|Test XSUS/);
 assert.equal((await post(params)).status,200);assert.equal((await post(payload(f.values))).status,409);
 data=await(await call('owner')).json();assert.equal(data.revision,1);assert.equal(data.collections[0].records.length,1);assert.equal(data.collections[0].records[0].origin,'visitor');assert.equal(data.collections[0].records[0].status,'pending');
 const row=data.collections[0].records[0],update={action:'update',collectionId:collection.id,expectedRevision:1,sourceRevision:0,requestId:randomUUID(),payload:{id:row.id,values:{...f.values,email:'updated@example.invalid'}}};
 assert.equal((await call('other',update)).status,404);assert.equal((await call('owner',update)).status,200);assert.equal((await call('owner',{...update,requestId:randomUUID()})).status,409);
 const review=await call('owner',{action:'review',collectionId:collection.id,expectedRevision:2,sourceRevision:0,requestId:randomUUID(),payload:{id:row.id,status:'approved'}});assert.equal(review.status,200);
 const newSource=await(await fetch(page)).text();assert.doesNotMatch(newSource,/updated@example.invalid|Test XSUS/);
 const second=await post(payload({...f.values,email:'second@example.invalid'}));assert.equal(second.status,200);assert.equal((await post(payload({...f.values,email:'third@example.invalid'}))).status,409);
 await runtime.mutatePublication('owner',id,{...opts,action:'unpublish',expectedRelease:published.release});assert.equal((await post(payload({...f.values,email:'other@example.invalid'}))).status,404);
 await runtime.flushTraffic();const restarted=await createPersistentRuntime(config);const persisted=await restarted.getCollections('owner',id);assert.equal(persisted.collections[0].records.length,2);assert.equal(persisted.collections[0].records[0].status,'approved');assert.equal(persisted.collections[0].records[0].values.email,'updated@example.invalid');await restarted.flushTraffic();
});
test('private collection schema and records are not rendered in public site',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-private-collection-'));const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport)});t.after(async()=>{await runtime.flushTraffic();await rm(directory,{recursive:true,force:true})});
 const {job}=await runtime.generate('owner',{name:'QA',language:'en',prompt:'Create a professional business website.\nData collection: Internal inventory\nFields: Secret inventory label = text; Count = integer 0-10\nAccess: private\nRules: maximum 5'}),id=job.id,c=(await runtime.getCollections('owner',id)).collections[0];
 await runtime.mutateCollections('owner',id,{action:'create',collectionId:c.id,sourceRevision:0,expectedRevision:0,requestId:randomUUID(),payload:{values:{secret_inventory_label:'private item',count:3}}});
 const files=importArchive((await runtime.download('owner',id)).archive).files,block=files['index.html'].match(/<section class="xs-data-collection"[\s\S]*?<\/section>/)[0];
 // A copy in a raw script must never cause the sanitizer to remove the wrong
 // instance and accidentally leave the private schema visible.
 const altered={...files,'index.html':files['index.html'].replace(block,()=>'<script>const hidden='+'`'+block+'`'+'</script>'+block)};
 await runtime.saveVersion('owner',id,altered,0);
 const input={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
 // V15.8 fails closed instead of silently stripping unreviewed script bytes.
 const check=await runtime.checkPublication('owner',id,input);assert.equal(check.ready,false);assert.equal(check.pages.find(p=>p.path==='index.html').reason,'unsafe_script');
 await assert.rejects(runtime.mutatePublication('owner',id,{...input,action:'publish',approved:true}),/Unsupported public source/);
 assert.equal((await runtime.getPublication('owner',id)).published,false);
 await runtime.saveVersion('owner',id,files,1);
 const published=await runtime.mutatePublication('owner',id,{...input,sourceRevision:2,action:'publish',approved:true});
 const html=await runtime.publicPage(id,'index.html');assert.doesNotMatch(html,/Secret inventory label|Internal inventory|private item|data-xs-collection/);await assert.rejects(runtime.publicCollect(id,c.id,{release:published.release,requestId:randomUUID(),values:{secret_inventory_label:'attack',count:2}}),/Not found/);
});
