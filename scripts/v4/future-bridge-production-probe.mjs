// Manual, authenticated production probe. Requires a pre-created, disposable
// user message with the exact query below, in a test-owned conversation.
// This endpoint persists a reply: never point this at a real user's conversation.
import assert from 'node:assert/strict';
const token=process.env.XSUS_PROBE_TOKEN;
const conversationId=process.env.XSUS_PROBE_CONVERSATION_ID;
const operationId=process.env.XSUS_PROBE_OPERATION_ID;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
if(!token||!uuid.test(conversationId??'')||!uuid.test(operationId??'')){
  console.error('BLOCKED: configure dedicated test-user token, conversation and persisted operation secrets.');
  process.exit(2);
}
const base='https://xsus-studio.onrender.com';
async function request(url,options={}){
  const res=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(15000),...options});
  const data=await res.json().catch(()=>({}));
  return {status:res.status,data};
}
const health=await request(base+'/health');
assert.equal(health.status,200);
assert.equal(health.data.capabilities?.privateChat,true);
assert.equal(health.data.capabilities?.privateReplyWrites,true);
const query='Proofread: They writes.';
const reply=await request(base+'/api/private-chat',{
  method:'POST',
  headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},
  body:JSON.stringify({conversationId,operationId,query})
});
assert.equal(reply.status,200,'Authenticated private-chat request failed (no response body logged)');
assert.equal(reply.data.persisted,true);
assert.equal(reply.data.conversationId,conversationId.toLowerCase());
assert.match(reply.data.answer,/Future XSUS Core/,'Future bridge was not observed');
assert.match(reply.data.answer,/They write\./,'Unexpected proofreading output');
console.log('PASS: authenticated XSUS AI → Future Core reply persisted; expected output verified.');
