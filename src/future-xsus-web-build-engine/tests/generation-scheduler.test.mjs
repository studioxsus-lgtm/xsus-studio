import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGenerationScheduler} from '../generation-scheduler.mjs';
import {createResourceGovernor} from '../resource-governor.mjs';
test('fair scheduling rotates between owners, FIFO within each, and never exceeds active capacity',async()=>{
 const log=[];const q=createGenerationScheduler({maxActive:2,maxQueued:4,onSnapshot:x=>log.push(x)});
 const a=await q.acquire('alice'),b=await q.acquire('alice');
 const order=[];const c=q.acquire('alice').then(r=>{order.push('alice first');return r}),d=q.acquire('alice').then(r=>{order.push('alice second');return r});
 const e=q.acquire('bob').then(r=>{order.push('bob');return r});
 await assert.rejects(q.acquire('alice'),/capacity/);
 a();const br=await e;assert.deepEqual(order,['bob']);b();const ar=await c;assert.deepEqual(order,['bob','alice first']);ar();(await d)();br();
 assert.deepEqual(order,['bob','alice first','alice second']);assert.equal(q.snapshot().peakActive,2);assert.equal(q.snapshot().active,0);
 assert.equal(q.snapshot().completed,5);assert.doesNotMatch(JSON.stringify(log),/alice|bob/);
});
test('global capacity, queued cancellation and no lost slot',async()=>{
 const q=createGenerationScheduler({maxActive:1,maxQueued:2});
 const running=await q.acquire('a'),abort=new AbortController();const b=q.acquire('b',{signal:abort.signal}),c=q.acquire('c');
 await assert.rejects(q.acquire('d'),/capacity/);
 abort.abort();await assert.rejects(b,/cancelled/);
 const d=q.acquire('d');running();(await c)();(await d)();assert.equal(q.snapshot().cancelled,1);assert.equal(q.snapshot().waiting,0);
});
test('queue expiry never admits expired request; shutdown rejects waiting jobs',async()=>{
 const q=createGenerationScheduler({maxActive:1,maxQueued:2,waitMs:15});
 const r=await q.acquire('a');await assert.rejects(q.acquire('b'),/queue timeout/);
 const waiting=q.acquire('c');q.stop();await assert.rejects(waiting,/capacity/);r();
 await assert.rejects(q.acquire('d'),/capacity/);assert.equal(q.snapshot().active,0);assert.equal(q.snapshot().expired,1);
});
test('resource gate reduces concurrency, pending work wakes on recovery, critical disk rejects safely',async()=>{
 const MiB=1024*1024;let disk=900*MiB,mem=380*MiB;
 const governor=createResourceGovernor({sample:async()=>({memoryUsedBytes:mem,memoryLimitBytes:512*MiB,memorySource:'process-rss',cpuRatio:0.1,cpuLimitCores:0.5,cpuSource:'process',diskFreeBytes:disk,diskCapacityBytes:1024*MiB}),liveMemory:()=>64*MiB});
 await governor.refresh();
 const q=createGenerationScheduler({maxActive:2,maxQueued:4,pollMs:5,acquireResource:()=>governor.acquireWork({waitForSlot:true})});
 const a=await q.acquire('a'),b=q.acquire('b');assert.equal(q.snapshot().waiting,1);assert.equal(governor.snapshot().activeWork,1);
 mem=64*MiB;await governor.refresh();await governor.refresh();const release=await b;
 assert.equal(governor.snapshot().activeWork,2);a();release();disk=32*MiB;await governor.refresh();await assert.rejects(q.acquire('c'),/Insufficient disk space/);assert.equal(governor.snapshot().activeWork,0);
});
