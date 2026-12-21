// Stateless synthetic requests only. No account tokens, conversations or private writes.
import assert from 'node:assert/strict';
import {setTimeout as wait} from 'node:timers/promises';
const base='https://xsus-studio.onrender.com';
async function get(path,body){
  const res=await fetch(base+path,{method:body?'POST':'GET',redirect:'error',
    headers:{'content-type':'application/json'},body:body?JSON.stringify(body):undefined,
    signal:AbortSignal.timeout(15000)});
  assert.equal(res.status,200);
  return res.json();
}
let health;
for(let i=0;i<35;i++){
  try{
    health=await get('/health');
    if(health.status==='ok' && health.conversationEngine==='xsus-v4.60')break;
  }catch{ /* wait for rolling deployment */ }
  await wait(8000);
}
assert.equal(health?.status,'ok');
assert.equal(health?.conversationEngine,'xsus-v4.60');
console.log('HEALTH',health.conversationEngine,JSON.stringify(health.capabilities));
const cases=[
  ['sq','Cilin të zgjedh?','clarification','Mes cilave opsione'],
  ['sq','Cili është dallimi mes APK dhe AAB?','public-guide','AAB nuk instalohet drejtpërdrejt'],
  ['sq','Si funksionon XSUS Web?','public-guide','redaktuesin lokal'],
  ['en','What is an APK?','public-guide','developer.android.com'],
  ['fr','Explique-moi RLS dans Supabase','public-guide','supabase.com'],
  ['sq','Porositë mbështesin ruajtjen. Çfarë mbështesin porositë?','user-statements','Porositë mbështesin ruajtjen.'],
  ['sq','Porositë kërkojnë ruajtjen. Çfarë kërkojnë porositë?','user-statements','Porositë kërkojnë ruajtjen.'],
  ['en','Orders require storage. Storage supports payments. How are orders linked to payments?','user-statements','indirect link'],
  ['fr','Les commandes nécessitent le stockage. Que nécessitent les commandes ?','user-statements','Les commandes nécessitent le stockage.'],
  ['sq','Si i vlerëson XSUS AI burimet?','xsus-policy','VIII.54'],
  ['en','Orders require storage. Orders do not require storage. What do orders require?','conflict','conflict'],
  ['en','Storage supports orders. What do orders support?','insufficient','insufficient']
];
for(const [language,query,source,phrase] of cases){
  let r=await get('/api/chat',{language,query});
  // During a rolling update the previous V4.60 build can still serve requests.
  for(let n=0;n<30 && (r.metadata?.engine!=='xsus-v4.60'||(['public-guide','clarification'].includes(source) && (r.source!==source||!r.answer?.includes(phrase))));n++){
    await wait(5000);
    r=await get('/api/chat',{language,query});
  }
  assert.equal(r.metadata?.engine,'xsus-v4.60');
  assert.equal(r.source,source);
  assert.ok(r.answer.includes(phrase));
  console.log('PASS',language,source,JSON.stringify(r.metadata.references));
}
