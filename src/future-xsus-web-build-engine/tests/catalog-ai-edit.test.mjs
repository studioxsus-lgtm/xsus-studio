import test from 'node:test';
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {planBusinessEdit} from '../business-editor.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {createWebsiteOperations} from '../website-operations.mjs';
import {generateUnifiedProject} from '../pipeline.mjs';
import {importArchive} from '../archive-import.mjs';
const features={catalog:true,booking:false,contact:false},id=randomUUID(),product={id,name:'VELO',description:'Original',priceMinor:35000,currency:'EUR',stock:8,category:'Bikes',photoId:null},state={catalog:[product],inventory:{products:[{id,reserved:2}]}};
const creates=[
 'Add product "Helmet", description "Sports helmet", price 45 EUR, stock 20 units, category "Accessories".',
 'Shto produktin "Helmet", përshkrim "Sports helmet", çmim 45 EUR, stok 20 copë, kategori "Accessories".',
 'Ajoute le produit "Helmet", description "Sports helmet", prix 45 EUR, stock 20 unités, catégorie "Accessories".'
];
const edits=[
 'Set price of "VELO" to 320.50 EUR and stock to 6 units.',
 'Ndrysho çmimin e "VELO" në 320,50 EUR dhe stokun në 6 copë.',
 'Modifie le prix de "VELO" à 320,50 EUR et le stock à 6 unités.'
];
for(let i=0;i<3;i++)test('catalog creation and exact price/stock preview, language '+i,()=>{
 const p=planBusinessEdit(creates[i]+'\n'+edits[i],state,features);
 assert.equal(p.status,'review');assert.equal(p.action,'catalog.batch');assert.equal(p.change.after.length,2);
 assert.deepEqual(p.payload.operations[0],{action:'catalog.create',payload:{name:'Helmet',description:'Sports helmet',priceMinor:4500,currency:'EUR',stock:20,category:'Accessories'}});
 assert.deepEqual(p.payload.operations[1],{action:'catalog.update',payload:{...product,priceMinor:32050,stock:6}});
 assert.equal(p.change.after[1].before.stock,8);assert.equal(p.change.after[1].after.stock,6);
 assert.equal(product.stock,8);assert.equal(product.priceMinor,35000);
});
test('refuse ambiguous, duplicate, incomplete, negative, overflow and mixed unsupported commands',()=>{
 for(const prompt of [creates[0]+'\n'+creates[1],creates[0]+'\nDelete product "VELO"',creates[0]+'\nEnable online payments',edits[0].replace('320.50','-1'),edits[0].replace('6 units','1000000 units'),edits[0].replace('"VELO"','"VE"'),edits[0].replace('320.50 EUR','320.500 EUR'),creates[0].replace('Helmet','VELO'),creates[0].replace('45 EUR','45'),Array(11).fill(creates[0]).join('\n')])assert.equal(planBusinessEdit(prompt,state,features).status,'clarification',prompt);
 assert.equal(planBusinessEdit(edits[0],{...state,catalog:[product,{...product,id:randomUUID()}]},features).reason,'product_not_unique');
 assert.equal(planBusinessEdit(edits[0],state,{...features,catalog:false}).reason,'feature_unavailable');
 assert.equal(planBusinessEdit('Set stock of "VELO" to 8 units.',state,features).status,'unchanged');
 assert.equal(planBusinessEdit('Set price of "VELO" to 340 EUR.',state,features).payload.operations[0].payload.stock,8);
 assert.equal(planBusinessEdit('Set stock of "VELO" to 0 units.',state,features).payload.operations[0].payload.priceMinor,35000);
});
test('batch storage rolls back the complete operation if any row fails',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'catalog-atomic-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const ops=createWebsiteOperations({directory}),project=randomUUID(),owner='owner';
 const item={name:'One',description:'Owner content',priceMinor:100,currency:'EUR',stock:1};
 const mutation={action:'catalog.batch',payload:{operations:[{action:'catalog.create',payload:item},{action:'catalog.create',payload:{...item,stock:-1}}]},expectedRevision:0,requestId:randomUUID()};
 await assert.rejects(ops.mutate(owner,project,mutation,features),/Invalid catalog value/);
 assert.equal((await ops.get(owner,project)).revision,0);assert.deepEqual((await ops.get(owner,project)).catalog,[]);
 await assert.rejects(ops.mutate(owner,project,mutation,features,[],{visitor:true}),/Unauthorized/);
});
test('real private gateway: five product creation, approval only, exact price and inventory changes, stale refusal, persistence',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'catalog-ai-http-')),owners={owner:randomUUID(),other:randomUUID()};
 const pages=['index','products'].map(p=>({path:p+'.html',title:p,sections:[{kind:'hero',title:p}]}));
 const config={directory,verifyIdentity:async token=>owners[token]?{id:owners[token]}:null,generate:async()=>({status:'draft',publicationAuthorized:false,result:{project:generateUnifiedProject({name:'QA Catalogue',pages,language:'en'})}})};
 const runtime=await createPersistentRuntime(config),{server}=createPersistentGateway({runtime});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const project=(await runtime.generate('owner',{name:'QA Catalogue',prompt:'Online store product catalogue'})).job.id,files=importArchive((await runtime.download('owner',project)).archive).files;await runtime.saveVersion('owner',project,files,0);
 const base='http://127.0.0.1:'+server.address().port,call=(input,token='owner')=>fetch(base+'/projects/'+project+'/operations',{method:input?'POST':'GET',headers:{...(token?{Authorization:'Bearer '+token}:{}),...(input?{'Content-Type':'application/json'}:{})},body:input?JSON.stringify(input):undefined});
 const good=async r=>{assert.equal(r.status,200,await r.clone().text());return r.json()};
 let s=await good(await call());assert(s.features.catalog);
 const input=(action,payload)=>({action,payload,expectedRevision:s.revision,sourceRevision:1,requestId:randomUUID()});
 const propose=async prompt=>good(await call(input('business.propose',{prompt})));
 const approval=p=>input('business.apply',{proposalId:p.proposalId,approved:true});
 const items=[['City bicycle',350,8],['Mountain bicycle',590,5],['Helmet',45,20],['Pump',18,15],['LED lights',29,12]];
 const prompt=items.map(([name,price,stock])=>'Add product "'+name+'", description "'+name+' by QA", price '+price+' EUR, stock '+stock+' units.').join('\n');
 const p=await propose(prompt);assert.equal(p.status,'review');assert.equal(p.change.after.length,5);assert.equal((await good(await call())).catalog.length,0);
 assert.equal((await call(approval(p),null)).status,401);assert.equal((await call(approval(p),'other')).status,404);
 assert.equal((await call({...approval(p),payload:{proposalId:p.proposalId,approved:false}})).status,400);
 assert.equal((await call(input('catalog.batch',{operations:[]}))).status,400);
 s=await good(await call(approval(p)));assert.equal(s.revision,1);assert.deepEqual(s.catalog.map(p=>[p.name,p.priceMinor/100,p.stock]),items);assert.equal(s.inventory.movements.length,5);
 const stale=await propose('Set stock of "City bicycle" to 6 units.');const edit=await propose('Set price of "City bicycle" to 320 EUR and stock to 6 units.\nSet stock of "Helmet" to 12 units.');
 s=await good(await call(approval(edit)));assert.equal(s.revision,2);assert.equal(s.catalog[0].priceMinor,32000);assert.equal(s.catalog[0].stock,6);assert.equal(s.catalog[2].stock,12);assert.equal(s.catalog[1].priceMinor,59000);assert.equal(s.inventory.movements.length,7);
 assert.equal((await call(approval(stale))).status,409);assert.equal((await call(approval(edit))).status,409);
 assert.deepEqual((await runtime.getVersion('owner',project,1)).files,files);
 const restarted=await createPersistentRuntime(config),fresh=await restarted.getOperations('owner',project);assert.deepEqual(fresh.catalog,s.catalog);assert.deepEqual(fresh.inventory,s.inventory);assert.equal(fresh.payments.onlineEnabled,false);
});
test('existing reservation stays reserved and order keeps original price through catalogue proposal',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'catalog-reserved-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const ops=createWebsiteOperations({directory}),project=randomUUID(),owner='owner';
 const mutate=(action,payload,expectedRevision)=>ops.mutate(owner,project,{action,payload,expectedRevision,requestId:randomUUID()},features);
 let s=await mutate('catalog.create',{name:'VELO',description:'Original',priceMinor:35000,currency:'EUR',stock:8},0);
 const offer=s.catalog[0],release=randomUUID();await ops.placeOrder(owner,project,{requestId:randomUUID(),release,payload:{name:'QA visitor',email:'qa@example.invalid',items:[{id:offer.id,quantity:2}]},offers:[offer]});
 s=await ops.get(owner,project);assert.equal(s.inventory.products[0].reserved,2);const orders=structuredClone(s.orders);
 const p=planBusinessEdit('Set price of "VELO" to 320 EUR and stock to 7 units.',s,features);assert.equal(p.status,'review');assert.equal(p.change.after[0].before.stock,6);
 s=await mutate(p.action,p.payload,s.revision);assert.equal(s.inventory.products[0].reserved,2);assert.equal(s.inventory.products[0].available,7);assert.equal(s.inventory.products[0].onHand,9);assert.deepEqual(s.orders,orders);assert.equal(s.orders[0].items[0].priceMinor,35000);
 assert.equal(planBusinessEdit('Set stock of "VELO" to 1000000 units.',s,features).status,'clarification');
});
