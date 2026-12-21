// Read-only live checks. No credentials, writes, or bridge activation.
import assert from 'node:assert/strict';
const targets=[
  ['XSUS AI','https://xsus-studio.onrender.com'],
  ['Future XSUS Core','https://future-xsus-core-api.onrender.com'],
  ['Hyper XSUS Core','https://hyper-xsus-core-api.onrender.com']
];
async function probe(url,opts={}){
  const res=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(20000),...opts});
  return res.status;
}
let failures=0;
for(const [name,base] of targets){
  try{
    const healthPath=name==='Future XSUS Core'?'/healthz':'/health';
    const status=await probe(base+healthPath);
    console.log(name+' GET '+healthPath+': HTTP '+status);
    assert.equal(status,200,name+' '+healthPath+' must return HTTP 200; investigate the actual service health contract.');
  }catch(e){failures++;console.error(name+': health probe failed: '+e.message);}
}
try{
  const status=await probe(targets[0][1]+'/api/xsus-app/hyper-future/plan',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({goal:'Test',steps:[{id:'one',task:'Check',dependsOn:[]}]})
  });
  assert.ok([401,403,503].includes(status),'Unauthenticated bridge must fail closed');
  console.log('XSUS AI Hyper-Future unauthenticated access denied: HTTP '+status);
}catch(e){failures++;console.error('Bridge fail-closed check failed: '+e.message);}

try{
  const status=await probe(targets[2][1]+'/api/xsus-app/hyper-future/plan',{
    method:'POST',headers:{'Content-Type':'application/json'},
    body:JSON.stringify({goal:'Test',steps:[{id:'one',task:'Check',dependsOn:[]}]})
  });
  assert.ok([401,403,503].includes(status),'Independent Hyper service must reject unauthenticated bridge requests');
  console.log('Independent Hyper service bridge access without credentials: HTTP '+status);
  assert.notEqual(status,503,'Independent Hyper bridge is still disabled or unavailable');
  assert.equal(status,401,'Enabled Hyper bridge must reject unauthenticated access with HTTP 401');
}catch(e){failures++;console.error('Independent Hyper bridge safety check failed: '+e.message);}

for(const [name,base] of [targets[0],targets[2]]){
  try{
    // Deliberately invalid token: verifies Supabase rejects forged credentials.
    // The bridge must never proceed to Future/Hyper planning.
    const status=await probe(base+'/api/xsus-app/hyper-future/plan',{
      method:'POST',
      headers:{'Content-Type':'application/json',Authorization:'Bearer invalid-test-token'},
      body:JSON.stringify({goal:'Build a task list.',steps:[{id:'tasks',task:'Create tasks.',dependsOn:[]}]})
    });
    assert.equal(status,403,name+' must reject forged bearer credentials with HTTP 403');
    console.log(name+' Hyper-Future forged bearer denied: HTTP '+status);
  }catch(e){failures++;console.error(name+' forged bearer check failed: '+e.message);}
}
if(failures)process.exitCode=1;
