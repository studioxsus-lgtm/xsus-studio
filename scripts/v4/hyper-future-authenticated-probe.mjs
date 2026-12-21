// Manual, non-persisting authenticated production contract probe.
// Uses only a disposable test-user JWT; never log tokens or response bodies.
import assert from 'node:assert/strict';
const token=process.env.XSUS_PROBE_TOKEN;
if(!token||token.length>8192){
  console.error('BLOCKED: configure a disposable Supabase test-user JWT as XSUS_PROBE_TOKEN.');
  process.exit(2);
}
const url='https://hyper-xsus-core-api.onrender.com/api/xsus-app/hyper-future/plan';
const res=await fetch(url,{
  method:'POST',redirect:'error',signal:AbortSignal.timeout(25000),
  headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',Accept:'application/json'},
  body:JSON.stringify({goal:'Build a task management application.',steps:[
    {id:'tasks',task:'Create task management functionality.',dependsOn:[]},
    {id:'review',task:'Review task management functionality.',dependsOn:['tasks']}
  ]})
});
const data=await res.json().catch(()=>({}));
assert.equal(res.status,200,'Authenticated Hyper-Future request failed: HTTP '+res.status+' (body withheld)');
assert.equal(data.bridgeVersion,'1.0.0');
assert.equal(data.language?.core,'future-xsus-core');
assert.equal(data.safety?.executable,false);
assert.equal(data.safety?.sideEffects,false);
assert.ok(typeof data.requestId==='string'&&data.requestId.length>0);
assert.ok(['review_required','completed'].includes(data.status),'Unexpected bridge status');
if(data.status==='review_required')assert.equal(data.plan,null);
else { assert.equal(data.plan?.core,'hyper-xsus-core'); assert.ok(data.plan&&typeof data.plan==='object'); }
console.log('PASS: authenticated Future -> Hyper bridge contract validated; status='+data.status+'; no side effects.');
