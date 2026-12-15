/** Experimental generation controller. No claim of factual verification or fluency.
 * Byte-aware constrained decoding, bounded sampling and explicit abstention.
 */
import {predictDeepTransformer,generateDeepTransformer} from "./deep-transformer.js";
import {prepareTrainingDataset} from "./dataset-intelligence.js";
export const GENERATIVE_INTELLIGENCE_VERSION="1.0.0";
const LANGS=["sq","en","fr"],BOS=0,EOS=1;
function check(ok,msg){if(!ok)throw new TypeError(msg)}
function rng(seed){let s=seed>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}}
const words=s=>s.normalize("NFC").toLowerCase().match(/[\p{L}\p{M}]+/gu)??[];
function nextUtf8(state,bytes){
 let remaining=state.remaining,lo=state.lo,hi=state.hi;
 for(const b of bytes){
  if(remaining){
   if(b<lo||b>hi)return null;
   remaining--;lo=128;hi=191;continue;
  }
  // Reject ASCII controls other than line feed, tab and carriage return.
  if(b<128){if((b<32&&![9,10,13].includes(b))||b===127)return null;continue}
  if(b>=194&&b<=223){remaining=1;lo=128;hi=191}
  else if(b>=224&&b<=239){remaining=2;lo=b===224?160:128;hi=b===237?159:191}
  else if(b>=240&&b<=244){remaining=3;lo=b===240?144:128;hi=b===244?143:191}
  else return null;
 }
 return {remaining,lo,hi};
}
const cleanState=()=>({remaining:0,lo:128,hi:191});
function tokenBytes(model){return model.tokenizer.vocab.map(hex=>hex.match(/../gu).map(s=>parseInt(s,16)))}
function options(input){
 const {language,prompt="",seed=42,maxTokens=48,minTokens=4,temperature=0.75,topK=32,topP=0.9,repetitionPenalty=1.2,noRepeatNgram=3,contextMode="aligned"}=input??{};
 check(LANGS.includes(language)&&typeof prompt==="string"&&prompt.length<=4000&&!/[\uD800-\uDFFF]/u.test(prompt),"Invalid prompt or language");
 check(Number.isInteger(seed)&&seed>=0&&seed<=0xffffffff&&Number.isInteger(maxTokens)&&maxTokens>=1&&maxTokens<=128&&Number.isInteger(minTokens)&&minTokens>=0&&minTokens<=maxTokens,"Invalid generation limits");
 check(Number.isFinite(temperature)&&temperature>=0&&temperature<=2&&Number.isInteger(topK)&&topK>=1&&topK<=512&&Number.isFinite(topP)&&topP>0&&topP<=1&&Number.isFinite(repetitionPenalty)&&repetitionPenalty>=1&&repetitionPenalty<=3&&Number.isInteger(noRepeatNgram)&&noRepeatNgram>=0&&noRepeatNgram<=6&&["aligned","sliding"].includes(contextMode),"Invalid decoding options");
 return {language,prompt,seed,maxTokens,minTokens,temperature,topK,topP,repetitionPenalty,noRepeatNgram,contextMode};
}
function blockedNgrams(out,n){
 if(n<2||out.length<n-1)return new Set();
 const suffix=out.slice(1-n),blocked=new Set();
 for(let i=0;i+n<=out.length;i++)if(suffix.every((v,j)=>out[i+j]===v))blocked.add(out[i+n-1]);
 return blocked;
}
function choose(candidates,opts,random){
 candidates.sort((a,b)=>b.weight-a.weight||a.id-b.id);
 if(opts.temperature===0)return candidates[0];
 const top=candidates.slice(0,opts.topK),max=top[0].weight;
 let sum=0;for(const c of top){c.sample=Math.exp(Math.log(c.weight/max)/opts.temperature);sum+=c.sample}
 let keep=0,keptSum=0;
 do{keptSum+=top[keep++].sample}while(keep<top.length&&keptSum/sum<opts.topP);
 let draw=random()*keptSum;for(let i=0;i<keep;i++){draw-=top[i].sample;if(draw<0)return top[i]}
 return top[keep-1];
}
export function generateControlledText(model,input={}){
 const opts=options(input),{prompt,language,maxTokens,minTokens,contextMode}=opts;
 check(model?.tokenizer&&Number.isInteger(model.c?.context)&&model.c.context>=2&&model.c.context<=64,"Invalid model");
 const inputTokens=model.tokenizer.encode(prompt),history=[BOS,...inputTokens],bytes=tokenBytes(model),out=[],random=rng(opts.seed),seen=new Map();
 let state=cleanState(),finishReason="length",lastComplete=0,blockedUtf8=0,blockedRepetition=0;
 for(let i=0;i<maxTokens;i++){
  const start=contextMode==="sliding"?Math.max(0,history.length-model.c.context):Math.floor((history.length-1)/model.c.context)*model.c.context;
  const p=predictDeepTransformer(model,{tokens:history.slice(start),language}).probabilities.at(-1),blocked=blockedNgrams(out,opts.noRepeatNgram),candidates=[];
  if(i>=minTokens&&!state.remaining&&p[EOS]>0)candidates.push({id:EOS,weight:p[EOS],state});
  for(let id=3;id<p.length;id++){
   if(!Number.isFinite(p[id])||p[id]<=0)continue;
   const next=nextUtf8(state,bytes[id-3]);
   if(!next||(i===maxTokens-1&&next.remaining)){blockedUtf8++;continue}
   if(blocked.has(id)){blockedRepetition++;continue}
   const repeats=seen.get(id)||0;
   candidates.push({id,state:next,weight:p[id]/(opts.repetitionPenalty**Math.min(repeats,4))});
  }
  if(!candidates.length){finishReason="constraint_exhausted";break}
  const choice=choose(candidates,opts,random);
  if(choice.id===EOS){finishReason="stop";break}
  out.push(choice.id);history.push(choice.id);seen.set(choice.id,(seen.get(choice.id)||0)+1);state=choice.state;
  if(!state.remaining)lastComplete=out.length;
 }
 // Safe completion if no valid continuation remained for an incomplete character.
 const removedIncompleteTokens=out.length-lastComplete,valid=out.slice(0,lastComplete),decoded=model.tokenizer.decode(valid);
 return {text:decoded.text,tokens:valid,finishReason,usage:{inputTokens:inputTokens.length,outputTokens:valid.length,totalTokens:inputTokens.length+valid.length},diagnostics:{invalidUtf8Sequences:0,removedIncompleteTokens,blockedUtf8,blockedRepetition,contextMode,experimentalContextShift:contextMode==="sliding"},experimental:true,productionReady:false};
}
export function buildGenerationLexicon(dataset){
 const data=prepareTrainingDataset(dataset),sets=Object.fromEntries(LANGS.map(l=>[l,new Set()]));
 for(const r of data.training)for(const w of words(r.text))sets[r.language].add(w);
 return Object.freeze(Object.fromEntries(LANGS.map(l=>[l,Object.freeze([...sets[l]].sort())])));
}
function repeatedTrigrams(tokens){
 const seen=new Set();let repeated=0;for(let i=0;i+2<tokens.length;i++){const key=tokens.slice(i,i+3).join("\0");if(seen.has(key))repeated++;seen.add(key)}return repeated;
}
export function assessGeneratedText({text,language,lexicon}={}){
 check(typeof text==="string"&&text.length<=10000&&LANGS.includes(language)&&Array.isArray(lexicon?.[language])&&lexicon[language].length<=100000,"Invalid assessment input");
 const w=words(text),known=new Set(lexicon[language]),knownWords=w.filter(x=>known.has(x)).length,coverage=w.length?knownWords/w.length:0,repeated=repeatedTrigrams(w),letters=(text.match(/[\p{L}\p{M}]/gu)??[]).length,characters=Array.from(text).length;
 const letterRatio=characters?letters/characters:0,invalid=(text.match(/\uFFFD|[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/gu)??[]).length;
 const reasons=[];
 if(w.length<5)reasons.push("too_short");
 if(coverage<0.7)reasons.push("low_training_vocabulary_coverage");
 if(letterRatio<0.55)reasons.push("low_letter_ratio");
 if(repeated>0)reasons.push("repeated_word_trigram");
 if(invalid)reasons.push("invalid_or_control_characters");
 if(!/[.!?…]\s*$/u.test(text))reasons.push("unfinished_sentence");
 return {wordCount:w.length,knownWords,trainingVocabularyCoverage:coverage,letterRatio,repeatedWordTrigrams:repeated,invalidCharacters:invalid,completeSentence:/[.!?…]\s*$/u.test(text),heuristicPassed:reasons.length===0,reasons,fluencyVerified:false,factualAccuracyVerified:false,productionReady:false};
}
export function generateWithQualityGate(model,{lexicon,candidates=3,...input}={}){
 check(Number.isInteger(candidates)&&candidates>=1&&candidates<=5,"Invalid candidate count");
 const opts=options(input),trials=[];
 for(let i=0;i<candidates;i++){
  const result=generateControlledText(model,{...opts,seed:(opts.seed+i)>>>0});
  const quality=assessGeneratedText({text:result.text,language:opts.language,lexicon});trials.push({result,quality});
 }
 const selected=trials.filter(t=>t.quality.heuristicPassed).sort((a,b)=>b.quality.trainingVocabularyCoverage-a.quality.trainingVocabularyCoverage||b.quality.wordCount-a.quality.wordCount)[0];
 // A heuristic pass allows experimental output only, not public chat.
 return {status:selected?"experimental_candidate":"abstained",text:selected?.result.text??null,quality:selected?.quality??null,candidates:trials.map(t=>({quality:t.quality,usage:t.result.usage,diagnostics:t.result.diagnostics})),experimental:true,productionReady:false};
}
export function evaluateGeneration(model,dataset,{maxRecords=27,maxTokens=24,seed=42}={}){
 check(Number.isInteger(maxRecords)&&maxRecords>=1&&maxRecords<=100&&Number.isInteger(maxTokens)&&maxTokens>=4&&maxTokens<=64,"Invalid evaluation limits");
 const data=prepareTrainingDataset(dataset),lexicon=buildGenerationLexicon(dataset),records=data.evaluation.slice(0,maxRecords);
 const byLanguage={},totals={};
 function aggregate(target,k,q,diagnostics){const s=target[k]??={records:0,passed:0,invalidCharacters:0,repeatedWordTrigrams:0,coverage:0,words:0,completeSentences:0,invalidUtf8Sequences:0};s.records++;s.passed+=Number(q.heuristicPassed);s.invalidCharacters+=q.invalidCharacters;s.repeatedWordTrigrams+=q.repeatedWordTrigrams;s.coverage+=q.trainingVocabularyCoverage;s.words+=q.wordCount;s.completeSentences+=Number(q.completeSentence);s.invalidUtf8Sequences+=diagnostics.invalidUtf8Sequences??0}
 for(let i=0;i<records.length;i++){
  const d=records[i],prompt=d.text.match(/^\S+(?:\s+\S+)?/u)?.[0]??"",args={prompt,language:d.language,seed:(seed+i)>>>0,maxTokens,temperature:0.8};
  const old=generateDeepTransformer(model,args),controlled=generateControlledText(model,{...args,minTokens:4}),sliding=generateControlledText(model,{...args,minTokens:4,contextMode:"sliding"}),local=byLanguage[d.language]??={};
  for(const [k,r,diag] of [["baseline",old,old],["controlled",controlled,controlled.diagnostics],["sliding",sliding,sliding.diagnostics]]){const q=assessGeneratedText({text:r.text,language:d.language,lexicon});aggregate(totals,k,q,diag);aggregate(local,k,q,diag)}
 }
 function summarize(obj){return Object.fromEntries(Object.entries(obj).map(([k,s])=>[k,{...s,meanVocabularyCoverage:s.coverage/s.records,meanWords:s.words/s.records}]))}
 return {records:records.length,seed,maxTokens,totals:summarize(totals),languages:Object.fromEntries(Object.entries(byLanguage).map(([l,s])=>[l,summarize(s)])),evaluation:"synthetic-held-out-prefix-continuations",fluencyVerified:false,factualAccuracyVerified:false,productionReady:false};
}
