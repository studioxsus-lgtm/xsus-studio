import {test, expect} from 'vitest';
import {createPrivateChatPersistence} from '../../assets/js/xsus-ai/adapters/xsus-private-chat-persistence.js';
import {createPrivateReplyBoundary} from '../../assets/js/xsus-ai/adapters/xsus-private-reply-boundary.js';

test('token rotation retains threads, identity changes reset mappings', async () => {
  let created=0, op=0, token='first';
  const ids=[];
  const persistence=createPrivateChatPersistence({
    createConversation:async()=>({id:'thread-'+(++created)}),
    createOperationId:()=>String(++op),
    saveUserMessage:async request=>({...request,id:request.operationId,role:'user'})
  });
  const boundary=createPrivateReplyBoundary({
    persistence, endpoint:'https://synthetic.invalid',
    supabase:{auth:{getSession:async()=>({data:{session:{user:{id:'owner'},access_token:token}}})}},
    fetchImpl:async(_,options)=>{
      const request=JSON.parse(options.body);
      ids.push(request.conversationId);
      return {ok:true,json:async()=>({...request,persisted:true,answer:'OK'})};
    }
  });
  const send=(messageId,message,conversationId='local')=>boundary.send({conversationId,messageId,message});
  await send('1','Cili është dallimi mes APK dhe AAB?');
  const hydrated='30303030-3030-4030-8030-303030303030';
  persistence.registerPersistedConversation(hydrated);
  token='second';
  boundary.invalidate({preserveConversations:true});
  await send('2','Cilin të zgjedh?');
  await send('3','Other chat','other');
  await send('existing','Po për telefon?',hydrated);
  boundary.invalidate();
  await send('4','New session');
  expect(ids).toEqual(['thread-1','thread-1','thread-2',hydrated,'thread-3']);
});
