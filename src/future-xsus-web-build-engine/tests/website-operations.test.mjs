import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {generateUnifiedProject} from '../pipeline.mjs';
import {importArchive} from '../archive-import.mjs';
const identity=async token=>['owner','other'].includes(token)?{id:token}:null;
const pages=['index','contact','reservations','menu'].map(p=>({path:p+'.html',title:p,sections:[{kind:'hero',title:p}]}));
const generation=async()=>({status:'draft',publicationAuthorized:false,result:{project:generateUnifiedProject({name:'Restaurant',pages})}});
async function fixture(t){
 const directory=await mkdtemp(join(tmpdir(),'xsus-ops-'));const config={directory,verifyIdentity:identity,generate:generation};
 const runtime=await createPersistentRuntime(config);const {server}=createPersistentGateway({runtime,allowedOrigins:['https://xsusstudio.com']});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true,maxRetries:3})});
 const created=await runtime.generate('owner',{name:'Restaurant',prompt:'Create restaurant'}),id=created.job.id;const base='http://127.0.0.1:'+server.address().port+'/projects/'+id+'/operations';
 async function get(token='owner',origin='https://xsusstudio.com'){return fetch(base,{headers:{Authorization:'Bearer '+token,Origin:origin}})}
 async function post(action,payload,expectedRevision,opts={}){const body={action,payload,expectedRevision,sourceRevision:opts.sourceRevision??0,requestId:opts.requestId??randomUUID()};return fetch(base,{method:'POST',headers:{Authorization:'Bearer '+(opts.token??'owner'),'Content-Type':'application/json',Origin:opts.origin??'https://xsusstudio.com'},body:JSON.stringify(body)})}
 return {runtime,config,id,get,post,created};
}
const contact={name:'Fictional visitor',email:'qa@example.invalid',message:'Test contact message'};
const reservation={name:'Fictional visitor',email:'qa@example.invalid',slot:new Date(Date.now()+86400000).toISOString().slice(0,14).replace(/:\d{2}$/u,':00'),quantity:3};
const futureSlot=()=>new Date(Math.ceil((Date.now()+86400000)/3600000)*3600000).toISOString().slice(0,16);
test('owner-only contact submission is real, idempotent, restart-durable and does not change source revision',async t=>{
 const f=await fixture(t);const initial=await (await f.get()).json();assert.deepEqual(initial.features,{contact:true,booking:true,catalog:true});assert.equal(initial.publicAccess,false);assert.equal(initial.revision,0);
 const requestId=randomUUID();const response=await f.post('contact.create',contact,0,{requestId});assert.equal(response.status,200);const saved=await response.json();assert.equal(saved.revision,1);assert.equal(saved.contacts.length,1);assert.equal(saved.contacts[0].status,'unread');assert.equal(saved.contacts[0].message,contact.message);
 const repeat=await (await f.post('contact.create',contact,0,{requestId})).json();assert.equal(repeat.replayed,true);assert.equal(repeat.contacts.length,1);
 assert.equal((await f.post('contact.create',{...contact,message:'different'},0,{requestId})).status,409);
 const restarted=await createPersistentRuntime(f.config);assert.deepEqual((await restarted.getOperations('owner',f.id)).contacts,saved.contacts);
 const read=await (await f.post('contact.read',{id:saved.contacts[0].id},1)).json();assert.equal(read.contacts[0].status,'read');
 assert.equal((await f.runtime.listVersions('owner',f.id)).revision,0);assert.equal((await f.post('contact.remove',{id:saved.contacts[0].id},2)).status,200);assert.equal((await (await f.get()).json()).contacts.length,0);
});
test('booking capacity is configured explicitly; confirmation is atomic and never overbooks',async t=>{
 const f=await fixture(t),slot=futureSlot();
 const first=await (await f.post('booking.request',{...reservation,slot},0)).json();const a=first.reservations[0].id;assert.equal(first.reservations[0].status,'pending');
 assert.equal((await f.post('booking.status',{id:a,status:'confirmed'},1)).status,409);
 const configured=await (await f.post('booking.configure',{capacity:4},1)).json();assert.equal(configured.capacity,4);
 const second=await (await f.post('booking.request',{...reservation,slot,quantity:2},2)).json();const b=second.reservations[1].id;
 const race=await Promise.all([f.post('booking.status',{id:a,status:'confirmed'},3),f.post('booking.status',{id:b,status:'confirmed'},3)]);assert.deepEqual(race.map(r=>r.status).sort(),[200,409]);
 const saved=await (await f.get()).json(),winner=saved.reservations.find(x=>x.status==='confirmed'),loser=saved.reservations.find(x=>x.status==='pending');
 assert.equal((await f.post('booking.status',{id:loser.id,status:'confirmed'},4)).status,409);
 assert.equal((await f.post('booking.configure',{capacity:1},4)).status,409);
 const cancelled=await (await f.post('booking.status',{id:winner.id,status:'cancelled'},4)).json();assert.equal(cancelled.reservations.find(x=>x.id===winner.id).status,'cancelled');
 const confirmed=await (await f.post('booking.status',{id:loser.id,status:'confirmed'},5)).json();assert.equal(confirmed.reservations.find(x=>x.id===loser.id).status,'confirmed');
 assert.equal((await f.post('booking.request',{...reservation,slot:'2030-01-01T10:30'},6)).status,400);
});
test('real catalog CRUD preserves integer cents and stock',async t=>{
 const f=await fixture(t),p={name:'Confirmed item',description:'Owner-entered product',priceMinor:425,currency:'EUR',stock:10};
 const a=await (await f.post('catalog.create',p,0)).json();assert.equal(a.catalog[0].priceMinor,425);assert.equal(a.catalog[0].stock,10);const id=a.catalog[0].id;
 assert.equal((await f.post('catalog.create',{...p,priceMinor:4.25},1)).status,400);
 const b=await (await f.post('catalog.update',{...p,id,priceMinor:550,stock:8},1)).json();assert.equal(b.catalog[0].priceMinor,550);assert.equal(b.catalog[0].stock,8);
 assert.equal((await f.post('catalog.remove',{id},2)).status,200);assert.equal((await(await f.get()).json()).catalog.length,0);
});
test('rejects unauthorized users, hostile origins, invalid payloads, stale revisions and source mismatches',async t=>{
 const f=await fixture(t);assert.equal((await f.get('other')).status,404);assert.equal((await f.get('bad')).status,401);assert.equal((await f.get('owner','https://evil.example')).status,403);
 assert.equal((await f.post('contact.create',{...contact,owner:'other'},0)).status,400);
 assert.equal((await f.post('contact.create',{...contact,email:'bad'},0)).status,400);
 assert.equal((await f.post('contact.create',contact,0,{sourceRevision:1})).status,409);
 assert.equal((await f.post('contact.create',contact,0,{token:'other'})).status,404);
 assert.equal((await f.post('contact.create',contact,0)).status,200);
 assert.equal((await f.post('contact.create',contact,0)).status,409);
});
test('data survives saved website revisions, capability removal prevents new submissions, same owner projects isolated',async t=>{
 const f=await fixture(t);await f.post('contact.create',contact,0);
 const files=importArchive((await f.runtime.download('owner',f.id)).archive).files;
 await f.runtime.saveVersion('owner',f.id,files,0);
 assert.equal((await f.runtime.getOperations('owner',f.id)).contacts.length,1);
 const noContact={...files};delete noContact['contact.html'];await f.runtime.saveVersion('owner',f.id,noContact,1);
 const result=await f.runtime.getOperations('owner',f.id);assert.equal(result.sourceRevision,2);assert.equal(result.features.contact,false);assert.equal(result.contacts.length,1);
 assert.equal((await f.post('contact.create',contact,1,{sourceRevision:2})).status,422);
 const other=await f.runtime.generate('owner',{name:'Other project',prompt:'Create site'});assert.equal((await f.runtime.getOperations('owner',other.job.id)).contacts.length,0);
});
const first='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAcFBQYFBAcGBgYIBwcICxILCwoKCxYPEA0SGhYbGhkWGRgcICgiHB4mHhgZIzAkJiorLS4tGyIyNTEsNSgsLSz/2wBDAQcICAsJCxULCxUsHRkdLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCz/wAARCAAQABADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDEoop0ssk8zzTSNJLIxZ3c5ZieSST1NeufFn//2Q==';

test('catalog metadata survives legacy writes; media is owner-scoped and unlinking is explicit',async t=>{
 const f=await fixture(t);const image=(await f.runtime.mutateMedia('owner',f.id,{action:'upload',expectedRevision:0,data:first,alt:'QA photo'})).items[0];
 const p={name:'QA',description:'Product',priceMinor:100,currency:'EUR',stock:10};let r=await f.post('catalog.create',{...p,category:'Pije',photoId:image.id},0);assert.equal(r.status,200);let a=await r.json();const id=a.catalog[0].id;
 r=await f.post('catalog.update',{...p,id,stock:8},1);assert.equal(r.status,200);a=await r.json();assert.equal(a.catalog[0].photoId,image.id);assert.equal(a.catalog[0].category,'Pije');
 assert.equal((await f.post('catalog.update',{...p,id,photoId:randomUUID()},2)).status,409);
 assert.equal((await f.post('catalog.update',{...p,id,photo:'https://bad.invalid'},2)).status,400);
 assert.equal((await f.post('catalog.update',{...p,id,photoId:null,category:''},2,{token:'other'})).status,404);
 r=await f.post('catalog.update',{...p,id,photoId:null,category:''},2);assert.equal(r.status,200);a=await r.json();assert.equal(a.catalog[0].photoId,null);assert.equal(a.catalog[0].category,'');
 await f.runtime.mutateMedia('owner',f.id,{action:'remove',expectedRevision:1,id:image.id,approved:true});
 assert.equal((await f.runtime.getMedia('owner',f.id)).items.length,0);
});
test('business booking schedule is durable; local requests become UTC, and active reservations cannot be silently shifted',async t=>{
 const f=await fixture(t),zone='Asia/Kathmandu',date=new Date(Date.now()+3*86400000).toISOString().slice(0,10),day=new Date(date+'T00:00Z').getUTCDay(),schedule={days:[day],startHour:10,endHour:20};
 const configs={capacity:4,timeZone:zone,schedule};
 let response=await f.post('booking.configure',configs,0);assert.equal(response.status,200);let a=await response.json();assert.equal(a.bookingTimeZone,zone);assert.deepEqual(a.bookingSchedule,schedule);
 const req={...reservation,slot:date+'T19:00',timeZone:zone,quantity:3};
 assert.equal((await f.post('booking.request',{...req,slot:date+'T20:00'},1)).status,409);
 assert.equal((await f.post('booking.request',{...req,timeZone:'UTC'},1)).status,409);
 response=await f.post('booking.request',req,1);assert.equal(response.status,200);a=await response.json();const one=a.reservations[0];assert.equal(one.slot,date+'T13:15');
 assert.equal((await f.post('booking.configure',{...configs,timeZone:'Europe/Tirane'},2)).status,409);
 assert.equal((await f.post('booking.configure',{...configs,schedule:{...schedule,endHour:19}},2)).status,409);
 a=await(await f.post('booking.request',{...req,quantity:2},2)).json();const two=a.reservations[1];
 assert.equal((await f.post('booking.status',{id:one.id,status:'confirmed'},3)).status,200);
 assert.equal((await f.post('booking.status',{id:two.id,status:'confirmed'},4)).status,409);
 const restarted=await createPersistentRuntime(f.config);const saved=await restarted.getOperations('owner',f.id);assert.equal(saved.reservations[0].slot,one.slot);assert.equal(saved.bookingTimeZone,zone);assert.deepEqual(saved.bookingSchedule,schedule);
});
