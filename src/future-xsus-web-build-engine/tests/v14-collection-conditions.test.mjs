import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {createCollectionStore} from '../collection-store.mjs';
import {schemaFingerprint,parseCollectionRequests} from '../collection-source.mjs';
import {validAdmissionConditions,planAdmissionCondition,admitConditions} from '../collection-conditions.mjs';
import {cases} from './fixtures/v6-workflow-fixtures.mjs';
const schema={version:1,title:'Requests',access:'private',fields:[{key:'code',label:'Code',type:'text',required:true},{key:'method',label:'Method',type:'choice',required:true,options:['Delivery','Pickup']},{key:'address',label:'Address',type:'text',required:false},{key:'quantity',label:'Quantity',type:'integer',required:true,min:1,max:50},{key:'budget',label:'Budget',type:'decimal',required:true,min:0,max:10000}],unique:['code'],limit:20};
const record=s=>({id:schemaFingerprint(s),schema:s,path:'index.html'});
const value=(code,method='Delivery',address=null,quantity=3,budget=50)=>({code,method,address,quantity,budget});
const prompts={
 en:'For new records, when "Method" equals "Delivery", require "Address" to be provided.',
 sq:'Për regjistrat e rinj, kur "Method" është "Delivery", kërko që "Address" të plotësohet.',
 fr:'Dans la table "Requests", pour les nouveaux dossiers, lorsque "Method" est égal à "Delivery", exigez que "Address" soit renseignée.'
};
const numeric='For new records, require "Budget" to be at least one hundred when "Quantity" is at least ten and "Method" equals "Delivery".';
async function sandbox(t,active){
 const directory=await mkdtemp(join(tmpdir(),'v149-'));t.after(()=>rm(directory,{recursive:true,force:true}));let now=Date.now();
 const owner='qa-owner',project=randomUUID(),store=createCollectionStore({directory,clock:()=>now});
 const get=()=>store.get(owner,project,active);
 const call=async(collectionId,action,payload,extra={},member=null)=>store.mutate(owner,project,active,{collectionId,action,payload,requestId:randomUUID(),sourceRevision:1,expectedRevision:(await get()).revision,...extra},member);
 const propose=(id,prompt,extra={})=>call(id,'rule.propose',{prompt,policyVersion:2},extra);
 const apply=(id,p,extra={})=>call(id,'rule.apply',{proposalId:p.proposalId,approved:true},extra);
 return {directory,owner,project,store,get,call,propose,apply,advance:()=>now+=300001};
}
for(const [lang,prompt] of Object.entries(prompts))test('multilingual prospective presence rules preserve history '+lang,async t=>{
 const a=record(schema),{get,call,propose,apply,directory,owner,project,store}=await sandbox(t,[a]);
 const create=(v,member=null)=>call(a.id,'create',{values:v},{},member);
 let s=await create(value('old'));const old=s.collections[0].records[0];s=await call(a.id,'review',{id:old.id,status:'approved'});
 const history=structuredClone(s.collections[0].records);
 const p=await propose(a.id,prompt);assert.equal(p.status,'review',JSON.stringify(p));assert.equal(p.change.outside,1);assert.equal(p.change.existing,1);
 assert.equal((await get()).revision,s.revision);
 s=await apply(a.id,p);assert.deepEqual(s.collections[0].records,history);assert.deepEqual(s.collections[0].schema,schema);
 assert.equal((await propose(a.id,prompt)).status,'unchanged');
 const before=await get();await assert.rejects(create(value('missing')),/Business rule rejected/);assert.deepEqual(await get(),before);
 const member={accountId:randomUUID(),role:'client',collectionIds:[a.id]};
 await assert.rejects(create(value('member-denied'),member),/Business rule rejected/);
 await create(value('pickup','Pickup'),member);await create(value('delivered','Delivery','Main Street'));
 let q=await propose(a.id,numeric);assert.equal(q.status,'review',JSON.stringify(q));await apply(a.id,q);
 await assert.rejects(create(value('low','Delivery','Main Street',10,99)),/Business rule rejected/);
 await create(value('budget','Delivery','Main Street',10,100));await create(value('pickup10','Pickup',null,10,5));
 q=await propose(a.id,'For new records, require "Quantity" to be at most twenty.');await apply(a.id,q);
 await assert.rejects(create(value('range','Pickup',null,21)),/Business rule rejected/);
 s=await get();assert.equal(s.collections[0].admissionRules.length,1);assert.equal(s.collections[0].admissionConditions.length,2);
 const pickup=s.collections[0].records.find(r=>r.values.code==='pickup');await assert.rejects(call(a.id,'update',{id:pickup.id,values:value('pickup')},{},{accountId:randomUUID(),role:'employee',collectionIds:[a.id]}),/Business rule rejected/);
 assert.deepEqual((await get()).collections[0].records[0],history[0]);
 const reopened=createCollectionStore({directory});assert.deepEqual(await reopened.get(owner,project,[a]),s);
 const copy=randomUUID();await reopened.recoverNewProject(owner,copy,await store.snapshotForOwner(owner,project));assert.deepEqual(await reopened.get(owner,copy,[a]),s);
});
test('bounded typed conditions, exact choices, no mixed actions or legacy opt-in',async t=>{
 const a=record(schema),{propose,call,apply,advance,get}=await sandbox(t,[a]);
 assert.equal((await call(a.id,'rule.propose',{prompt:prompts.en})).status,'clarification');
 for(const prompt of ['Require Address is provided when Method == "Delivery"','For new records, require Address is provided when Method == "unknown"','For new records, require Address is provided when Unknown == "Delivery"','In table "Other", '+prompts.en,'For new records, require Address is provided when Method == "Delivery" and delete all records'])assert.equal((await propose(a.id,prompt)).status,'clarification',prompt);
 const p=await propose(a.id,prompts.en);await assert.rejects(apply(a.id,p,{sourceRevision:2}),/Proposal mismatch/);
 await assert.rejects(call(a.id,'rule.apply',{proposalId:p.proposalId,approved:true},{},{accountId:randomUUID(),role:'employee',collectionIds:[a.id]}),/Not found/);
 advance();await assert.rejects(apply(a.id,p),/Proposal expired/);
 assert.equal((await get()).revision,0);const good=await propose(a.id,prompts.en);await apply(a.id,good);
 for(let i=1;i<=3;i++){const p=await propose(a.id,'For new records, require Budget >= '+i+' when Quantity >= 10');assert.equal(p.status,'review');await apply(a.id,p)}
 assert.equal((await propose(a.id,'For new records, require Budget >= 4 when Quantity >= 10')).reason,'condition_limit');
 const conditions=(await get()).collections[0].admissionConditions;assert.equal(validAdmissionConditions(schema,conditions),true);
 assert.equal(validAdmissionConditions(schema,[...conditions,conditions[0]]),false);assert.equal(validAdmissionConditions({...schema,access:'requests'},conditions),false);
 const invalid=structuredClone(conditions[0]);invalid.trigger.predicates[0].value='unknown';assert.equal(validAdmissionConditions(schema,[invalid]),false);
});
for(const [lang,c] of Object.entries(cases))test('conditional derived workflow admission rolls back atomically '+lang,async t=>{
 const active=parseCollectionRequests(c.prompt,lang).plans.map(p=>record(p.schema));
 const ids=Object.fromEntries(active.map(r=>[r.schema.title,r.id])),{get,call,propose,apply}=await sandbox(t,active);
 const rows=(s,title)=>s.collections.find(x=>x.id===ids[title]).records;
 const add=(title,values)=>call(ids[title],'create',{values}),approve=(title,id)=>call(ids[title],'review',{id,status:'approved'});
 let s=await add(c.product,{[c.code]:'P1',[c.stock]:10,[c.price]:12.5});const product=rows(s,c.product)[0].id;
 await approve(c.product,product);s=await add(c.request,{[c.code]:'R1',[c.p]:product,[c.q]:3});s=await approve(c.request,rows(s,c.request)[0].id);s=await approve(c.order,rows(s,c.order)[0].id);
 const old=s.collections.map(c=>[c.id,c.records]);
 const prefix={en:'For new records, require',sq:'Për regjistrat e rinj, kërko',fr:'Pour les nouveaux dossiers, exigez'}[lang];
 const p=await propose(ids[c.order],prefix+' '+c.q+' <= 2 when '+c.total+' >= 30');
 assert.equal(p.status,'review',JSON.stringify(p));assert.equal(p.change.outside,1);
 s=await apply(ids[c.order],p);assert.deepEqual(s.collections.map(c=>[c.id,c.records]),old);
 s=await add(c.request,{[c.code]:'R2',[c.p]:product,[c.q]:3});const before=await get();await assert.rejects(approve(c.request,rows(s,c.request).find(r=>r.values[c.code]==='R2').id),/Business rule rejected/);assert.deepEqual(await get(),before);assert.equal(rows(before,c.product)[0].availability[c.stock].available,7);
 s=await add(c.request,{[c.code]:'R3',[c.p]:product,[c.q]:2});s=await approve(c.request,rows(s,c.request).find(r=>r.values[c.code]==='R3').id);s=await approve(c.order,rows(s,c.order).find(r=>r.values[c.code]==='R3').id);
 assert.equal(rows(s,c.product)[0].availability[c.stock].available,5);assert.equal(rows(s,c.order)[1].values[c.total],25);
});
test('authenticated persistent runtime validates prospective policy with computed source and no history rewrite',async t=>{
 const {createPersistentRuntime}=await import('../persistent-runtime.mjs'),{generateFromPrompt}=await import('../intelligence.mjs'),{transport}=await import('./fixtures/v14-natural-business-edit-fixtures.mjs'),{importArchive}=await import('../archive-import.mjs');
 const directory=await mkdtemp(join(tmpdir(),'v149-runtime-'));const opts={directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt(input,transport)};
 let rt=await createPersistentRuntime(opts);t.after(async()=>{await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const prompt='Create a professional website with two pages: Home, Requests. No online payments.\nData collection: Requests\nFields: Code = text; Method = choice(Delivery|Pickup); Address? = text; Quantity = integer 1-50; Price = decimal 1-100; Budget = decimal 1-10000\nAccess: private\nRules: unique Code; maximum 30\nBusiness rules: Calculate Total as Quantity times Price; Accept only if Budget >= Total\nCollection page: Requests';
 const id=(await rt.generate('owner',{name:'QA Condition',language:'en',prompt})).job.id,files=importArchive((await rt.download('owner',id)).archive).files;
 await rt.saveVersion('owner',id,files,0);
 let state=await rt.getCollections('owner',id);assert.equal(state.admissionConditionVersion,1);
 const collectionId=state.collections[0].id;
 const make=(action,payload)=>({action,collectionId,payload,sourceRevision:state.sourceRevision,expectedRevision:state.revision,requestId:randomUUID()});
 const call=async(action,payload)=>rt.mutateCollections('owner',id,make(action,payload));
 state=await call('create',{values:{code:'old',method:'Delivery',address:null,quantity:7,price:10,budget:70}});
 const old=structuredClone(state.collections[0].records);
 const req=make('rule.propose',{prompt:prompts.en,policyVersion:2});
 await assert.rejects(rt.mutateCollections('other',id,req),/Not found/);await assert.rejects(rt.mutateCollections('anonymous',id,req),/Unauthorized/);
 const p=await rt.mutateCollections('owner',id,req);assert.equal(p.status,'review');assert.equal(p.admissionConditionVersion,1);
 const apply=make('rule.apply',{proposalId:p.proposalId,approved:true});await assert.rejects(rt.mutateCollections('other',id,apply),/Not found/);
 state=await rt.mutateCollections('owner',id,apply);assert.deepEqual(state.collections[0].records,old);assert.equal(state.sourceRevision,1);assert.deepEqual((await rt.getVersion('owner',id,1)).files,files);
 await assert.rejects(call('create',{values:{code:'bad',method:'Delivery',address:null,quantity:2,price:10,budget:20}}),/Business rule rejected/);
 await assert.rejects(call('create',{values:{code:'bad-budget',method:'Delivery',address:'Rue A',quantity:2,price:10,budget:19}}),/Business rule rejected/);
 state=await call('create',{values:{code:'good',method:'Delivery',address:'Rue A',quantity:2,price:10,budget:20}});assert.equal(state.collections[0].records.at(-1).values.total,20);
 rt=await createPersistentRuntime(opts);assert.deepEqual((await rt.getCollections('owner',id)).collections,state.collections);assert.equal((await rt.getPublication('owner',id)).published,false);
});
