import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseCollectionRequests,collectionSourceState,schemaFingerprint} from '../collection-source.mjs';
import {createCollectionStore} from '../collection-store.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';import {randomUUID} from 'node:crypto';
import {sq,en,fr} from './fixtures/relational-collection-fixtures.mjs';
const transport={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
for(const [language,prompt] of Object.entries({sq,en,fr}))test('multilingual reference compilation and exact source '+language,async()=>{
 const p=parseCollectionRequests(prompt,language);assert.equal(p.plans.length,language==='sq'?4:2,JSON.stringify(p));
 const ref=p.plans.find(x=>x.schema.version===2).schema.fields.find(x=>x.type==='reference');
 const target=p.plans.find(x=>schemaFingerprint(x.schema)===ref.target);assert(target);assert(target.schema.unique.includes(ref.display));
 const r=await generateFromPrompt({name:'QA Relations',prompt,language},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));const {files}=r.result.project,state=collectionSourceState(files);assert(state.ok);assert.equal(state.records.length,p.plans.length);for(const path of new Set(state.records.map(r=>r.path)))assert(inspectPublicationSource(files,path).ok);
 const changed={...files};const rec=state.records.find(r=>r.schema.version===2);changed[rec.path]=changed[rec.path].replace(ref.target,'000000000000000000000000');assert.equal(collectionSourceState(changed).ok,false);
});
test('reject missing targets, duplicate names, nonunique display fields, cycles and public references',()=>{
 for(const bad of [
 en.replace('Reference(Customers|Email)','Reference(Missing|Email)'),
 en.replace('Reference(Customers|Email)','Reference(Customers|Name)'),
 en.replace('unique Email; maximum 30','maximum 30'),
 en.replace('Access: private\nRules: maximum 20','Access: public requests\nRules: maximum 20'),
 en.replace('Name = text; Email = email','Name = Reference(Orders|Customer); Email = email'),
 en.replace('Reference(Customers|Email)','Reference(Orders|Customer)'),
 en+'\nData collection: Customers\nFields: Email = email; Code = text\nAccess: private\nRules: unique Email; maximum 5'
 ])assert(parseCollectionRequests(bad,'en').questions,bad);
});
test('same-owner same-project approved references, revision, archive, restart and deletion restriction',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-relations-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const active=parseCollectionRequests(sq,'sq').plans.map(p=>({schema:p.schema,id:schemaFingerprint(p.schema),path:'index.html'})),project=randomUUID();let store=createCollectionStore({directory});
 const orders=active[0],customers=active[1],products=active[2],bookings=active[3];let data=await store.get('owner',project,active);
 const action=(c,action,payload,expectedRevision=data.revision)=>({collectionId:c.id,action,payload,expectedRevision,requestId:randomUUID()});
 const change=async(c,a,p)=>data=await store.mutate('owner',project,active,action(c,a,p));
 const row=c=>data.collections.find(x=>x.id===c.id).records.at(-1);
 await change(customers,'create',{values:{emri:'QA Person',email:'qa@example.invalid'}});const customer=row(customers).id;
 await change(products,'create',{values:{kodi:'QA-1',emri:'QA Product',cmimi:12.5}});const product=row(products).id;
 const values={klienti:customer,produkti:product,sasia:3};
 await assert.rejects(store.mutate('owner',project,active,action(orders,'create',{values})),/Related record unavailable/);
 await change(customers,'review',{id:customer,status:'approved'});await change(products,'review',{id:product,status:'approved'});
 await assert.rejects(store.mutate('owner',project,active,action(orders,'create',{values:{...values,klienti:product}})),/Related record unavailable/);
 await assert.rejects(store.mutate('owner',project,active,action(orders,'create',{values:{...values,produkti:randomUUID()}})),/Related record unavailable/);
 const req=action(orders,'create',{values});
 data=await store.mutate('owner',project,active,req);const order=row(orders).id;
 assert.equal((await store.mutate('owner',project,active,req)).replayed,true);
 await change(bookings,'create',{values:{klienti:customer,data:'2030-01-02',persona:4}});const booking=row(bookings).id;
 const revision=data.revision;
 await assert.rejects(store.mutate('owner',project,active,action(customers,'delete',{id:customer,approved:true})),/Related record in use/);
 await assert.rejects(store.mutate('owner',project,active,action(products,'delete',{id:product,approved:true})),/Related record in use/);
 assert.equal((await store.get('owner',project,active)).revision,revision);
 await assert.rejects(store.mutate('other',project,active,action(orders,'create',{values},0)),/Related record unavailable/);
 await assert.rejects(store.mutate('owner',randomUUID(),active,action(orders,'create',{values},0)),/Related record unavailable/);
 store=createCollectionStore({directory});data=await store.get('owner',project,active);assert.deepEqual(row(orders).values,values);assert.equal(row(bookings).values.klienti,customer);
 const archived=await store.get('owner',project,[]);assert.equal(archived.collections.length,4);assert(archived.collections.every(c=>!c.active));
 await assert.rejects(store.mutate('owner',project,[],action(customers,'delete',{id:customer,approved:true})),/Related record in use/);
 await change(orders,'delete',{id:order,approved:true});await change(bookings,'delete',{id:booking,approved:true});await change(customers,'delete',{id:customer,approved:true});await change(products,'delete',{id:product,approved:true});
 assert(data.collections.every(c=>c.records.length===0));
});
test('natural field references resolve in all three languages',()=>{
 for(const [language,prompt] of [
 ['sq',sq.replace('Lidhje(Klientët|Email)','lidhje me Klientët sipas Email')],
 ['en',en.replace('Reference(Customers|Email)','reference to Customers by Email')],
 ['fr',fr.replace('Référence(Clients|Email)','référence vers Clients par Email')]
 ])assert(parseCollectionRequests(prompt,language).plans?.some(p=>p.schema.version===2));
});
