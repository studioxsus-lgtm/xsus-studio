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
    const status=await probe(base+'/health');
    console.log(name+' GET /health: HTTP '+status);
    if(name==='XSUS AI')assert.equal(status,200);
    if(status!==200)console.log(name+': health contract not confirmed; investigate service route.');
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
if(failures)process.exitCode=1;
