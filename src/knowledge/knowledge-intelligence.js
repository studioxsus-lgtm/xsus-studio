/** XSUS AI V4 Phase VI: bounded retrieval evidence selection.
 * Lexical coverage and declared provenance are not truth verification.
 * No external network calls, authority inference or generated citations.
 */
import {verifyResponseSource} from "../core/response-source-verifier.js";
export const KNOWLEDGE_INTELLIGENCE_VERSION="1.0.0";
const MAX_CANDIDATES=50,MAX_CONTENT=32000,MAX_QUERY=24000;
const stop=new Set(("a an the and or to for of in on is are was were be i you my your me we our what which where how why please tell explain define describe compare about does do can could would " +
"dhe ose ne nga me per te e i u nje cfare cka ku kur pse si sa kjo ky ate kete dua trego shpjego eshte jane do " +
"le la les un une des du de dans en et ou mais est sont que qui quoi quel quelle comment pourquoi quand ce cet cette ces cela ca je tu vous nous mon ma mes avec pour par sur explique decris signifie").split(/\s+/u));
function norm(text){return text.normalize("NFKD").toLowerCase().replace(/\p{M}/gu,"").replace(/[^\p{L}\p{N}]+/gu," ").trim().replace(/\s+/gu," ")}
function words(text){return new Set(norm(text).split(" ").filter(t=>t.length>=2&&!stop.has(t)))}
function text(value,max=MAX_CONTENT){return typeof value==="string"&&value.length<=max?value.trim():""}
function lang(value){return typeof value==="string"?value.trim().toLowerCase().replace(/_/g,"-").split("-")[0]:""}
function plain(value){return value&&typeof value==="object"&&!Array.isArray(value)&&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null)}
function match(a,b){let n=0;for(const t of a)if(b.has(t))n++;return n}
function subjectOf(query,language){
 const pattern={en:/^(?:what is|what are|what does the term)\s+(.+?)\s*[?!.]*$/iu,sq:/^(?:çfarë është|cfare eshte|çfarë janë|cfare jane|çka është|cka eshte|ç'është|c'eshte)\s+(.+?)\s*[?!.]*$/iu,fr:/^(?:qu['’]est-ce que|qu['’]est-ce qu['’]|c['’]est quoi|que signifie)\s*(.+?)\s*[?!.]*$/iu}[language];
 return pattern?.exec(query.trim())?.[1]??query;
}
function sourceInfo(item,content){
 const source=text(item?.source,500)||text(item?.metadata?.source,500)||text(item?.id,500);
 const title=text(item?.title,1000);
 const url=text(item?.url,2000);
 // Structural verification is explicitly not external fact-checking.
 const structure=verifyResponseSource({title,content,url});
 return {source,title,url,structurallyValid:structure.structurallyValid===true,urlValid:structure.url?.valid===true};
}
export function selectKnowledgeEvidence({query,language,results=[],limit=5,independent=false}={}){
 const safeLimit=Number.isInteger(limit)?Math.max(1,Math.min(MAX_CANDIDATES,limit)):5;
 const target=lang(language);
 const queryText=text(query,MAX_QUERY);
 const subject=independent?subjectOf(queryText,target):queryText;
 const terms=words(subject);
 const input=Array.isArray(results)?results.slice(0,MAX_CANDIDATES):[];
 let invalid=0,languageMismatch=0,duplicates=0,offTopic=0;
 const candidates=[];
 for(let i=0;i<input.length;i++){
  const item=input[i];
  if(typeof item!=="string"&&!plain(item)){invalid++;continue}
  const content=typeof item==="string"?text(item):text(item.content)||text(item.answer)||text(item.text);
  if(!content){invalid++;continue}
  const declared=typeof item==="string"?"":lang(item.language);
  if(target&&target!=="auto"&&target!=="und"&&declared&&declared!==target){languageMismatch++;continue}
  const info=sourceInfo(item,content);
  const titleTerms=words(info.title),contentTerms=words(content);
  const keywordTerms=words(Array.isArray(item?.keywords)?item.keywords.slice(0,64).filter(x=>typeof x==="string"&&x.length<=200).join(" "):"");
  const union=new Set([...titleTerms,...contentTerms,...keywordTerms]);
  const matched=match(terms,union);
  const coverage=terms.size?matched/terms.size:0;
  const exact=Boolean(norm(subject)&&norm(info.title)===norm(subject));
  // Ranking is dominated by topic relevance, not unverifiable "verified" labels.
  const rank=(exact?100:0)+coverage*30+match(terms,titleTerms)*8+match(terms,keywordTerms)*3+Math.min(match(terms,contentTerms),20)+(declared===target?0.25:0)+(info.source?0.1:0);
  candidates.push({item,content,info,rank,matched,coverage,index:i,declared});
 }
 const hasMatch=candidates.some(c=>c.matched>0);
 const ranked=candidates.sort((a,b)=>b.rank-a.rank||a.index-b.index);
 const seen=new Set(),selected=[];
 for(const c of ranked){
  // Independent queries with topical evidence should not mix in zero-overlap results.
  // If only legacy/paraphrased results exist, keep them as weak evidence rather than
  // treating lexical absence as proof of irrelevance.
  if(independent&&terms.size&&c.matched===0&&(hasMatch||(/^built-in-/u.test(c.info.source)&&c.declared===target))){offTopic++;continue}
  // Preserve case and punctuation: distinct code and numeric facts must not collapse.
  const fingerprint=c.content.normalize("NFC").replace(/\s+/gu," ").trim();
  if(seen.has(fingerprint)){duplicates++;continue}
  seen.add(fingerprint);
  if(selected.length<safeLimit)selected.push(c);
 }
 const matchedCount=selected.filter(c=>c.matched>0).length;
 const diagnostics=Object.freeze({
  version:KNOWLEDGE_INTELLIGENCE_VERSION,
  candidateCount:input.length,selectedCount:selected.length,invalidCount:invalid,
  languageMismatchCount:languageMismatch,duplicateCount:duplicates,offTopicCount:offTopic,
  topicalMatchCount:matchedCount,declaredSourceCount:selected.filter(c=>c.info.source).length,
  structurallyValidCount:selected.filter(c=>c.info.structurallyValid).length,
  validUrlCount:selected.filter(c=>c.info.urlValid).length,
  coverage:!selected.length?"none":!terms.size?"unknown":matchedCount===selected.length?"lexical_match":matchedCount?"mixed":"weak",
  factVerified:false,trustEstablished:false
 });
 return Object.freeze({results:Object.freeze(selected.map(c=>c.item)),diagnostics});
}
