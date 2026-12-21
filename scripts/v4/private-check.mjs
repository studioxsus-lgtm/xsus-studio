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
