/** XSUS AI V4 Phase IV — bounded lexical context selection.
 * Topic boundaries apply only to the available history; not persistent deletion. */
export const CONTEXTUAL_INTELLIGENCE_VERSION="1.0.0";
const MAX_MESSAGES=20,MAX_SELECTED=4,MAX_CHARS=12000,MAX_MESSAGE=8000;
const reset=[
 /^(?:new topic|change of topic|let'?s change (?:the )?topic|unrelated question)(?:\s*[:.!?]|\s*$)/iu,
 /^(?:temë e re|teme e re|ndryshim teme|pyetje tjetër|pyetje tjeter)(?:\s*[:.!?]|\s*$)/iu,
 /^(?:nouveau sujet|changement de sujet|changeons de sujet|autre question)(?:\s*[:.!?]|\s*$)/iu
];
const stop=new Set(("the a an and or but is are was were be been to for of in on with what how why who when where which this that these those it its i you my your me our please explain compare tell more about can could would should do does did have has had not from as at by " +
 "dhe ose por është eshte janë jane ishte ishin në ne nga me për per të te e i u a një nje çfarë cfare çka cka kush ku kur pse si sa kjo ky këto keto atë ate këtë kete më dua mund duhet shpjego krahaso trego " +
 "le la les un une des du de dans en et ou mais est sont était etait être etre que qui quoi quel quelle quelles comment pourquoi où quand ce cet cette ces cela ça ca je tu vous nous mon ma mes ton ta vos avec pour par sur pas plus explique compare").split(/\s+/u));
function isReset(text){return reset.some(r=>r.test(text.trim()))}
function tokens(text){return new Set((text.normalize("NFC").toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu)??[]).filter(t=>t.length>=3&&!stop.has(t)))}
function safeHistory(history){
 if(!Array.isArray(history))return [];
 const result=[];
 for(const m of history.slice(-MAX_MESSAGES)){
  if(!m||!["user","assistant"].includes(m.role)||typeof m.content!=="string"||!m.content.trim()||m.content.length>MAX_MESSAGE)continue;
  result.push(Object.freeze({role:m.role,content:m.content}));
 }
 return result;
}
function overlap(queryTokens,content){let n=0;for(const token of tokens(content))if(queryTokens.has(token))n++;return n}
export function selectConversationContext({query,language,history=[],cognitive}={}){
 const safe=safeHistory(history),valid=typeof query==="string"&&query.length<=MAX_MESSAGE&&Boolean(query.trim());
 const resetNow=valid&&isReset(query);
 let boundary=-1;
 for(let i=0;i<safe.length;i++)if(safe[i].role==="user"&&isReset(safe[i].content))boundary=i;
 const window=resetNow?[]:safe.slice(Math.max(0,boundary));
 const topicBoundary=resetNow||boundary>=0;
 let mode="recent",selected=[];
 if(!valid){mode="unavailable"}
 else if(resetNow){mode="new_topic"}
 else if(!window.length){mode="no_history"}
 else {
  const followup=cognitive?.intent==="follow_up";
  const independent=cognitive?.retrievalMode==="current_query";
  const terms=tokens(query);
  const scored=window.map((m,i)=>({i,score:overlap(terms,m.content)}));
  const recent=window.map((_,i)=>i).slice(-MAX_SELECTED);
  let candidates;
  if(followup){mode="continuation";candidates=recent.slice().reverse()}
  else if(independent){
   mode="independent";
   candidates=scored.filter(x=>x.score>=1).sort((a,b)=>b.score-a.score||b.i-a.i).map(x=>x.i);
  }else{
   const relevant=scored.filter(x=>x.score>=1).sort((a,b)=>b.score-a.score||b.i-a.i);
   if(relevant.length){
    mode="relevant_and_recent";
    candidates=[...recent.slice(-2).reverse(),...relevant.map(x=>x.i),...recent.slice().reverse()];
   }else candidates=recent.slice().reverse();
  }
  let chars=0;const indices=new Set();
  for(const i of candidates){
   if(indices.size>=MAX_SELECTED)break;
   if(indices.has(i)||chars+window[i].content.length>MAX_CHARS)continue;
   indices.add(i);chars+=window[i].content.length;
  }
  selected=[...indices].sort((a,b)=>a-b).map(i=>window[i]);
 }
 return Object.freeze({version:CONTEXTUAL_INTELLIGENCE_VERSION,mode,topicBoundary,availableCount:safe.length,eligibleCount:window.length,selectedCount:selected.length,selectedCharacters:selected.reduce((n,m)=>n+m.content.length,0),messages:Object.freeze(selected)});
}
export function summarizeContextSelection(selection){
 const {messages,...summary}=selection;
 return Object.freeze(summary);
}
