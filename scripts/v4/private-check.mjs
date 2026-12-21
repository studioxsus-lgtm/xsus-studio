import assert from 'node:assert/strict';
import {createPrivateChatHandler} from '../../src/server/private-chat-handler.js';
import {dispatchV4} from '../../src/server/v4/dispatch.js';
let writes=0,reads=0,allow=true;
const auth={
  async verifyUser(){return {userId:'owner',token:'test'};},
  async verifyConversation(){if(!allow)throw Error('denied');},
  async verifyUserMessage(){},
  async readMemoryUserTexts(){reads++;return ['Orders require storage. Payments support orders.'];}
};
const handle=createPrivateChatHandler({authorize:auth,contextualHistoryEnabled:true,
  generate:({query,messages})=>dispatchV4(query,messages,()=>({answer:'fallback'})),
  writer:{async save({answer}){writes++;return {content:answer};}}
});
const body={conversationId:'10101010-1010-4010-8010-101010101010',operationId:'20202020-2020-4020-8020-202020202020',
  query:'What do orders require?',messages:[{role:'user',content:'Orders require access.'}]};
assert.equal((await handle({body})).status,401);
allow=false;
assert.equal((await handle({authorization:'test',body})).status,403);
assert.equal(reads+writes,0);
allow=true;
const ok=await handle({authorization:'test',body});
assert.equal(ok.status,200);
assert.match(ok.data.answer,/Orders require storage/);
assert.doesNotMatch(ok.data.answer,/access/);
assert.equal(writes,1);
assert.equal(dispatchV4(body.query,undefined,()=>42),42);
assert.equal(dispatchV4(body.query,[{role:'assistant',content:'Orders require access.'}],()=>42),42);
console.log('Private boundary passed with synthetic authorization and storage');

import {createGraphResponder,validateGraph} from '../../src/server/v4/scoped-graph.js';
const owner='30303030-3030-4030-8030-303030303030';
const row={user_id:owner,conversation_id:body.conversationId,revision:7,published_at:new Date().toISOString(),
  edges:[{source:'feature/orders',target:'Storage',relation:'requires',revision:6,sources:['D1','D2']}]};
let requests=0,saved=0;
const graphGenerate=createGraphResponder({supabaseUrl:'https://synthetic.invalid',supabaseKey:'test',
  fetchImpl:async(url,options)=>{
    requests++;
    assert.equal(url.searchParams.get('user_id'),'eq.'+owner);
    assert.equal(url.searchParams.get('conversation_id'),'eq.'+body.conversationId);
    assert.equal(options.headers.Authorization,'Bearer test');
    return {ok:true,json:async()=>[row]};
  }});
const scoped=createPrivateChatHandler({authorize:{...auth,verifyUser:async()=>({userId:owner,token:'test'})},
  generate:()=>({answer:'fallback'}),graphGenerate,
  writer:{async save({answer}){saved++;return {content:answer};}}});
allow=false;
assert.equal((await scoped({authorization:'test',body})).status,403);
assert.equal(requests,0);
allow=true;
const verified=await scoped({authorization:'test',body});
assert.equal(verified.status,200);
assert.match(verified.data.answer,/r6\/D1/);
assert.equal(requests,1);
assert.equal(saved,1);
assert.equal(await graphGenerate({query:'Hello'}),null);
assert.equal(await graphGenerate({query:'Orders require access. What do orders require?'}),null);
for(const patch of [{user_id:'other'},{conversation_id:'other'},{published_at:'2000-01-01'},
  {edges:row.edges.concat(row.edges)},{revision:4},{edges:[{...row.edges[0],sources:['D1','D1']}]}]){
  assert.throws(()=>validateGraph([{...row,...patch}],owner,body.conversationId));
}
row.user_id='other';
assert.equal((await scoped({authorization:'test',body})).status,503);
assert.equal(saved,1);
console.log('Scoped snapshot reads, citations, freshness, isolation and save checks passed');

const androidQuestion='Cili është dallimi mes APK dhe AAB?';
auth.readMemoryUserTexts=async({conversationId})=>conversationId===body.conversationId?[androidQuestion]:[];
const choose=conversationId=>handle({authorization:'test',body:{...body,conversationId,query:'Cilin të zgjedh?',messages:[{role:'user',content:androidQuestion}]}});
assert.match((await choose(body.conversationId)).data.answer,/APK.*AAB/);
assert.match((await choose('30303030-3030-4030-8030-303030303030')).data.answer,/Mes cilave opsione/);
