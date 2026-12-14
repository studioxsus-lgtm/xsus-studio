/** V4 Phase V: bounded memory evidence; no cross-session lookup or new storage.
 * History is chronological, supplied by a trusted, authorized caller. */
export const MEMORY_INTELLIGENCE_VERSION="1.0.0";
export const MAX_PRIVATE_MEMORY_HISTORY=40;
const MAX_INPUT=100, MAX_TEXT=8000, MAX_SELECTED=8, MAX_CHARS=16000;
const stop=new Set(("a an the and or to for of in on is are was were be i you my your me we our what which where how why please tell explain remember recall about " +
 "dhe ose ne nga me per te e i u nje cfare ku kur pse si sa kjo ky ate kete dua trego kujto eshte " +
 "le la les un une des du de dans en et ou mais est sont que qui quoi quel quelle comment pourquoi ou quand ce cette ces cela je tu vous nous mon ma mes avec pour par sur explique rappelle").split(/\s+/u));
function key(text){return text.normalize("NFC").trim()}
function words(text){return new Set((text.normalize("NFKD").toLowerCase().replace(/\p{M}/gu,"").match(/[\p{L}\p{N}]+/gu)??[]).filter(w=>w.length>=3&&!stop.has(w)))}
function validText(text){return typeof text==="string"&&text.trim().length>0&&text.length<=MAX_TEXT}
function overlap(query,content){let n=0;for(const w of words(content))if(query.has(w))n++;return n}
const preferenceRules=[
 ["language",/^(?:my preferred (?:response )?language is|i prefer replies in)\s+(english|albanian|french)[.!]?$/iu],
 ["language",/^(?:gjuha ime e preferuar është|gjuha ime e preferuar eshte|preferoj përgjigje në|preferoj pergjigje ne)\s+(anglisht|shqip|frëngjisht|frengjisht)[.!]?$/iu],
 ["language",/^(?:ma langue préférée est|je préfère les réponses en)\s+(anglais|albanais|français|francais)[.!]?$/iu],
 ["format",/^(?:my preferred (?:response )?format is|i prefer replies in)\s+(bullet points|paragraphs)[.!]?$/iu],
 ["format",/^(?:formati im i preferuar është|formati im i preferuar eshte|preferoj përgjigje me)\s+(pika|paragrafë|paragrafe)[.!]?$/iu],
 ["format",/^(?:mon format préféré est|je préfère les réponses en)\s+(liste à puces|paragraphes)[.!]?$/iu]
];
const values={english:"en",anglisht:"en",anglais:"en",albanian:"sq",shqip:"sq",albanais:"sq",french:"fr",frëngjisht:"fr",frengjisht:"fr",français:"fr",francais:"fr","bullet points":"bullets",pika:"bullets","liste à puces":"bullets",paragraphs:"paragraphs",paragrafë:"paragraphs",paragrafe:"paragraphs",paragraphes:"paragraphs"};
function preference(text){
 if(!validText(text))return null;
 const normalized=key(text).replace(/\s+/gu," ").toLowerCase();
 for(const [field,rule] of preferenceRules){
  const m=normalized.match(rule);
  if(m)return {field,value:values[m[1]]};
 }
 return null;
}
function latestPreferences(history,query){
 const current=new Map();let revisions=0;
 for(const m of [...(Array.isArray(history)?history.slice(-MAX_INPUT):[]),{role:"user",content:query}]){
  if(m?.role!=="user")continue;
  const p=preference(m.content);
  if(!p)continue;
  const prior=current.get(p.field);
  if(prior&&prior!==p.value)revisions++;
  current.set(p.field,p.value);
 }
 return {current,revisions};
}
function superseded(m,current){
 if(m?.role!=="user")return false;
 const p=preference(m.content);
 return Boolean(p&&current.has(p.field)&&current.get(p.field)!==p.value);
}
export function reconcileMemoryEvidence({candidates=[],history=[],query="",sessionId,limit=5}={}){
 const safeLimit=Number.isInteger(limit)?Math.max(0,Math.min(20,limit)):5;
 const {current,revisions}=latestPreferences(history,query);
 const result=[],seen=new Set();let duplicates=0,supersededCount=0,rejected=0;
 const source=Array.isArray(candidates)?candidates.slice(0,MAX_INPUT):[];
 const ranked=source.filter(m=>{
  const ok=typeof sessionId==="string"&&sessionId.length>0&&m?.sessionId===sessionId&&["user","assistant"].includes(m.role)&&validText(m.content)&&Number.isFinite(m.score)&&m.score>0;
  if(!ok)rejected++;
  return ok;
 }).sort((a,b)=>b.score-a.score||(Date.parse(b.timestamp)||0)-(Date.parse(a.timestamp)||0));
 for(const m of ranked){
  if(superseded(m,current)){supersededCount++;continue}
  const fingerprint=m.role+"\0"+key(m.content);
  if(seen.has(fingerprint)){duplicates++;continue}
  seen.add(fingerprint);
  if(result.length>=safeLimit)continue;
  result.push(Object.freeze({...m,score:m.score/(m.score+10)}));
 }
 return Object.freeze({memories:Object.freeze(result),diagnostics:Object.freeze({version:MEMORY_INTELLIGENCE_VERSION,candidateCount:source.length,selectedCount:result.length,duplicateCount:duplicates,supersededCount,explicitRevisionCount:revisions,rejectedCount:rejected})});
}
const topic=/^(?:new topic|change of topic|let'?s change (?:the )?topic|unrelated question|temë e re|teme e re|ndryshim teme|pyetje tjetër|pyetje tjeter|nouveau sujet|changement de sujet|changeons de sujet|autre question)(?:\s*[:.!?]|\s*$)/iu;
export function selectScopedMemoryHistory({query,texts}={}){
 if(!validText(query)||!Array.isArray(texts)||texts.length>MAX_PRIVATE_MEMORY_HISTORY||texts.some(t=>!validText(t)))throw new TypeError("Invalid authorized memory history.");
 const chronological=texts.slice().reverse().map(content=>({role:"user",content}));
 let boundary=-1;
 for(let i=0;i<chronological.length;i++)if(topic.test(chronological[i].content.trim()))boundary=i;
 if(topic.test(query.trim()))return [];
 const window=chronological.slice(Math.max(0,boundary));
 const {current}=latestPreferences(window,query);
 const eligible=window.map((m,i)=>({m,i})).filter(({m})=>!superseded(m,current));
 const terms=words(query);
 const ranked=eligible.map(x=>({...x,score:overlap(terms,x.m.content)})).filter(x=>x.score>0).sort((a,b)=>b.score-a.score||b.i-a.i);
 const recent=eligible.slice(-4).reverse();
 const priority=[...(boundary>=0?eligible.filter(x=>x.i===0):[]),...recent,...ranked,...eligible.slice().reverse()];
 const indices=new Set(),seen=new Set();let chars=0;
 for(const {m,i} of priority){
  if(indices.size>=MAX_SELECTED)break;
  const fingerprint=key(m.content);
  if(indices.has(i)||seen.has(fingerprint)||chars+m.content.length>MAX_CHARS)continue;
  indices.add(i);seen.add(fingerprint);chars+=m.content.length;
 }
 return [...indices].sort((a,b)=>a-b).map(i=>Object.freeze({...window[i]}));
}
