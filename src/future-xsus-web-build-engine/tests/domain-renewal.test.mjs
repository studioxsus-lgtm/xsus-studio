import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {createHostingRenewals,successfulLease,failedLease,hostingDue} from '../domain-renewal.mjs';
import {createDomainBindings,verifyHostingRoute} from '../domain-binding.mjs';
test('lease retries are bounded, scheduled, and never extend expiry without proof',()=>{
 const time=Date.now(),state={stage:'active',...successfulLease(time)},failure=failedLease(state,time+12*3600000,'timeout','verified',{automatic:true});
 assert.equal(failure.stage,'active');assert.equal(failure.verifiedUntil,state.verifiedUntil);assert.equal(failure.nextCheckAt,time+12*3600000+300000);
 const mismatch=failedLease(state,time+12*3600000,'route_not_verified','verified',{automatic:true});assert.equal(mismatch.stage,'verified');assert.equal(mismatch.verifiedUntil,0);
 assert.equal(failedLease({...state,renewalFailures:100},time,'timeout','verified',{automatic:true}).nextCheckAt,time+3600000);
 assert.equal(hostingDue({...state,...failedLease(state,time,'txt_not_verified','verified',{automatic:true,revoked:true})},time+86400000),false);
});
test('bounded in-flight checks coalesce by binding proof and cannot queue other requests',async()=>{
 const gate=createHostingRenewals();let resolve,calls=0;const row=()=>({project:randomUUID(),proof:randomUUID()}),a=row(),b=row(),c=row();
 const work=()=>{calls++;return new Promise(r=>resolve=r)},first=gate.run(a,work),duplicate=gate.run(a,work);
 assert.equal(first,duplicate);let unblock;const second=gate.run(b,()=>new Promise(r=>unblock=r));assert.equal(await gate.run(c,()=>assert.fail('Capacity exceeded')),null);assert.equal(calls,1);resolve('a');unblock('b');assert.deepEqual(await Promise.all([first,second]),['a','b']);assert.equal(gate.active(),0)
});
test('stale custom renewal cannot attach a released and re-created binding with reused revision',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-renewal-race-'));t.after(()=>rm(directory,{recursive:true,force:true}));let now=Date.now(),block=false,enter,resolve;
 const ready=new Promise(r=>enter=r),pending=new Promise(r=>resolve=r),owner='owner',id=randomUUID(),domain='qa.example.com';
 const store=createDomainBindings({directory,clock:()=>now,verify:async()=>({status:'verified'}),probe:async()=>{if(block){enter();await pending}return {status:'verified'}}});
 const begin=await store.mutate(owner,id,{action:'begin',domain,expectedRevision:0}),verified=await store.mutate(owner,id,{action:'verify',expectedRevision:begin.revision});
 const active=await store.mutate(owner,id,{action:'activate',approved:true,expectedRevision:verified.revision});now+=86400001;block=true;
 const run=store.renewDue(async()=>true);await ready;
 await store.mutate(owner,id,{action:'disconnect',approved:true,expectedRevision:active.revision});const newBinding=await store.mutate(owner,id,{action:'begin',domain,expectedRevision:0});
 const newVerified=await store.mutate(owner,id,{action:'verify',expectedRevision:newBinding.revision});block=false;const newActive=await store.mutate(owner,id,{action:'activate',approved:true,expectedRevision:newVerified.revision});assert.equal(newActive.revision,active.revision);
 resolve();assert.equal((await run).failed,1);assert.deepEqual(await store.get(owner,id),newActive);assert.notEqual(newActive.token,active.token);
});
test('hosting verification rejects unsafe or mismatched DNS targets before HTTPS',async()=>{
 for(const target of [{domain:'qa.example.com',address:'127.0.0.1'},{domain:'other.example.com',address:'8.8.8.8'}]){
  assert.deepEqual(await verifyHostingRoute('qa.example.com','a'.repeat(48),{resolve:async()=>target,httpsRequest:()=>assert.fail('Unsafe request')}),{status:'not_ready',reason:'dns_unresolved'})
 }
});
