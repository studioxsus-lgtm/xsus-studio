import vocabulary from './vocabulary.js';
import {converse,needsGraph} from './conversation.js';
const uuid=/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
const documentId=/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/;
export function validateGraph(rows,userId,conversationId,now=new Date()){
  if(!Array.isArray(rows)||rows.length>1)throw Error('Invalid snapshot');
  if(!rows.length)return [];
  const row=rows[0];
  const published=new Date(row.published_at);
  if(row.user_id!==userId||row.conversation_id!==conversationId||
     !Number.isSafeInteger(row.revision)||row.revision<1||!Array.isArray(row.edges)||row.edges.length>64||
     !(published<=now)||published.toISOString().slice(0,10)!==now.toISOString().slice(0,10))throw Error('Invalid scope or date');
  const seen=new Set();
  for(const e of row.edges){
    const pair=e.source+'|'+e.target;
    if(typeof e.source!=='string'||typeof e.target!=='string'||e.source===e.target||
       !Object.hasOwn(vocabulary.labels,e.source)||!Object.hasOwn(vocabulary.labels,e.target)||
       !['requires','supports','related'].includes(e.relation)||seen.has(pair)||
       !Number.isSafeInteger(e.revision)||e.revision<1||e.revision>row.revision||
       !Array.isArray(e.sources)||e.sources.length<2||e.sources.length>32||
       new Set(e.sources).size!==e.sources.length||e.sources.some(s=>typeof s!=='string'||!documentId.test(s)))
      throw Error('Invalid link');
    seen.add(pair);
  }
  return row.edges.map(({source,target,relation,revision,sources})=>({source,target,relation,revision,sources}));
}
export function createGraphResponder({supabaseUrl,supabaseKey,fetchImpl=fetch}){
  return async function answer({query,messages,userId,conversationId,token}){
    if(!needsGraph(query))return null;
    if(!uuid.test(userId)||!uuid.test(conversationId)||!token||!supabaseKey||!/^https:\/\/[^/]+$/.test(supabaseUrl))
      throw Error('Invalid graph configuration');
    const url=new URL('/rest/v1/xsus_ai_reviewed_graph',supabaseUrl);
    url.search=new URLSearchParams({select:'conversation_id,user_id,revision,edges,published_at',
      user_id:'eq.'+userId,conversation_id:'eq.'+conversationId,limit:'1'});
    const response=await fetchImpl(url,{headers:{apikey:supabaseKey,Authorization:'Bearer '+token},
      redirect:'error',signal:AbortSignal.timeout(3500)});
    if(!response.ok)throw Error('Graph unavailable');
    const edges=validateGraph(await response.json(),userId,conversationId);
    if(!edges.length)return null;
    const history=messages?.map(m=>m.role==='user'?m.content:null)??[];
    return converse(query,history,edges);
  };
}
