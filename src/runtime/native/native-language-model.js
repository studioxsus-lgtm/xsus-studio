/** XSUS native experimental character language model. No external weights, network, or user chat training. */
const VERSION="1.0.0",LANGS=["sq","en","fr"],BOS=0,EOS=1,UNK=2,MAX_DOCS=1000,MAX_CHARS=100000,MAX_VOCAB=512,MAX_ROWS=50000;
function check(condition,message){if(!condition)throw new TypeError(message)}

function validateDocs(docs,{training=false}={}){
 check(Array.isArray(docs)&&docs.length>0&&docs.length<=MAX_DOCS,"Invalid corpus");
 let chars=0;const seen=new Set(),out=[];
 for(const d of docs){
  check(d&&LANGS.includes(d.language)&&typeof d.text==="string"&&d.text.trim()&&d.text.length<=4000,"Invalid corpus document");
  const text=d.text.normalize("NFC").trim(),key=d.language+"\0"+text;
  check(!seen.has(key),"Duplicate document");seen.add(key);
  chars+=text.length;check(chars<=MAX_CHARS,"Corpus limit exceeded");out.push({language:d.language,text});
 }
 if(training)for(const language of LANGS)check(out.some(d=>d.language===language),"Missing training language");
 return out;
}

function encode(text,vocab){
 check(typeof text==="string"&&text.length<=MAX_CHARS,"Invalid tokenizer input");
 const ids=new Map(vocab.map((c,i)=>[c,i+3]));
 return Array.from(text.normalize("NFC"),c=>ids.get(c)??UNK);
}

function decode(tokens,vocab){
 check(Array.isArray(tokens)&&tokens.length<=MAX_CHARS,"Invalid tokens");
 return tokens.map(t=>{check(Number.isInteger(t)&&t>=0&&t<vocab.length+3,"Invalid token");return t===UNK?"�":t<3?"":vocab[t-3]}).join("");
}

function train(docs,{order=3}={}){
 const corpus=validateDocs(docs,{training:true});
 check(Number.isInteger(order)&&order>=1&&order<=4,"Invalid context order");
 const vocab=[...new Set(corpus.flatMap(d=>Array.from(d.text)))].sort();
 check(vocab.length<=MAX_VOCAB,"Vocabulary limit exceeded");
 const tables=Object.fromEntries(LANGS.map(l=>[l,new Map()]));let transitions=0;
 for(const d of corpus){
  const table=tables[d.language],history=Array(order).fill(BOS);
  for(const token of [...encode(d.text,vocab),EOS]){
   transitions++;
   for(let n=0;n<=order;n++){
    const key=n?history.slice(-n).join(","):"";
    let counts=table.get(key);if(!counts){counts=new Map();table.set(key,counts)}
    counts.set(token,(counts.get(token)||0)+1);
   }
   history.push(token);history.shift();
  }
 }
 let rowCount=0;
 const languages=Object.fromEntries(LANGS.map(l=>{
  const rows=[...tables[l]].sort((a,b)=>a[0]<b[0]?-1:a[0]>b[0]?1:0).map(([k,v])=>[k,[...v].sort((a,b)=>a[0]-b[0])]);
  rowCount+=rows.length;return [l,rows];
 }));
 check(rowCount<=MAX_ROWS,"Model context limit exceeded");
 return {version:VERSION,architecture:"character-ngram-interpolation",experimental:true,order,vocab,languages,training:{documents:corpus.length,transitions,contexts:rowCount}};
}

function load(checkpoint){
 check(checkpoint&&checkpoint.version===VERSION&&checkpoint.architecture==="character-ngram-interpolation"&&checkpoint.experimental===true,"Invalid model schema");
 const {order}=checkpoint;check(Number.isInteger(order)&&order>=1&&order<=4,"Invalid model order");
 check(Array.isArray(checkpoint.vocab)&&checkpoint.vocab.length>0&&checkpoint.vocab.length<=MAX_VOCAB,"Invalid vocabulary");
 const vocab=checkpoint.vocab.slice();check(new Set(vocab).size===vocab.length&&vocab.every(c=>typeof c==="string"&&Array.from(c).length===1&&!/[\uD800-\uDFFF]/u.test(c)),"Invalid vocabulary token");
 check(checkpoint.languages&&Object.keys(checkpoint.languages).sort().join(",")==="en,fr,sq","Invalid languages");
 const size=vocab.length+3,tables={};let contexts=0,transitions=0;
 for(const language of LANGS){
  const rows=checkpoint.languages[language];check(Array.isArray(rows)&&rows.length>0,"Invalid model rows");
  contexts+=rows.length;check(contexts<=MAX_ROWS,"Model context limit exceeded");
  const table=new Map(),totals=Array(order+1).fill(0);
  for(const row of rows){
   check(Array.isArray(row)&&row.length===2&&typeof row[0]==="string"&&Array.isArray(row[1])&&row[1].length>0&&row[1].length<size,"Invalid context row");
   const [key,pairs]=row,ids=key===""?[]:key.split(",").map(Number);
   check(ids.length<=order&&ids.join(",")===key&&ids.every(t=>Number.isInteger(t)&&t>=0&&t<size&&t!==EOS&&t!==UNK)&&!table.has(key),"Invalid context key");
   const counts=new Map();let total=0;
   for(const pair of pairs){
    check(Array.isArray(pair)&&pair.length===2,"Invalid count");
    const [token,count]=pair;
    check(Number.isInteger(token)&&token>=EOS&&token<size&&token!==UNK&&!counts.has(token)&&Number.isSafeInteger(count)&&count>0&&count<=MAX_CHARS+MAX_DOCS,"Invalid transition");
    counts.set(token,count);total+=count;check(total<=MAX_CHARS+MAX_DOCS,"Transition limit exceeded");
   }
   table.set(key,{counts,total});totals[ids.length]+=total;
  }
  check(table.has("")&&totals.every(n=>n===totals[0])&&totals[0]>0,"Inconsistent context totals");
  // Every context distribution must be represented by its suffix distribution.
  for(const [key,row] of table){
   if(!key)continue;
   const suffix=key.split(",").slice(1).join(","),parent=table.get(suffix);
   check(parent&&[...row.counts].every(([t,n])=>(parent.counts.get(t)||0)>=n),"Inconsistent backoff counts");
  }
  transitions+=totals[0];tables[language]=table;
 }
 check(transitions<=MAX_CHARS+MAX_DOCS&&checkpoint.training&&checkpoint.training.transitions===transitions&&checkpoint.training.contexts===contexts&&Number.isInteger(checkpoint.training.documents)&&checkpoint.training.documents>=LANGS.length&&checkpoint.training.documents<=MAX_DOCS,"Invalid training manifest");
 check(LANGS.reduce((n,l)=>n+(tables[l].get("").counts.get(EOS)||0),0)===checkpoint.training.documents,"Inconsistent document count");
 return {order,vocab,tables,size,training:{...checkpoint.training}};
}

function probabilities(model,language,history,{unigram=false}={}){
 check(LANGS.includes(language),"Unsupported language");
 const table=model.tables[language],base=table.get(""),p=new Float64Array(model.size);
 // Additive smoothing over EOS, UNK and character vocabulary; BOS is never emitted.
 for(let t=1;t<model.size;t++)p[t]=((base.counts.get(t)||0)+0.1)/(base.total+0.1*(model.size-1));
 if(!unigram)for(let n=1;n<=Math.min(model.order,history.length);n++){
  const row=table.get(history.slice(-n).join(","));if(!row)continue;
  const weight=row.total/(row.total+4);
  for(let t=1;t<model.size;t++)p[t]=(1-weight)*p[t]+weight*(row.counts.get(t)||0)/row.total;
 }
 return p;
}

function evaluate(model,docs){
 const corpus=validateDocs(docs),byLanguage={};let tokens=0,loss=0,baseline=0,unknown=0;
 for(const d of corpus){
  const history=Array(model.order).fill(BOS),stats=byLanguage[d.language]??={tokens:0,loss:0,baseline:0,unknown:0};
  for(const token of [...encode(d.text,model.vocab),EOS]){
   const p=probabilities(model,d.language,history),u=probabilities(model,d.language,history,{unigram:true});
   const l=-Math.log(p[token]),b=-Math.log(u[token]);
   stats.tokens++;stats.loss+=l;stats.baseline+=b;tokens++;loss+=l;baseline+=b;
   if(token===UNK){stats.unknown++;unknown++}
   history.push(token);history.shift();
  }
 }
 function metric(n,l,b,u){return {tokens:n,crossEntropy:l/n,perplexity:Math.exp(l/n),unigramPerplexity:Math.exp(b/n),unknownTokens:u}}
 return {...metric(tokens,loss,baseline,unknown),languages:Object.fromEntries(Object.entries(byLanguage).map(([l,s])=>[l,metric(s.tokens,s.loss,s.baseline,s.unknown)]))};
}

function generate(model,{prompt="",language,seed=1,maxTokens=120,temperature=0.8}={}){
 check(typeof prompt==="string"&&prompt.length<=4000,"Invalid prompt");
 check(LANGS.includes(language),"Unsupported language");
 check(Number.isInteger(seed)&&seed>=0&&seed<=0xffffffff,"Invalid seed");
 check(Number.isInteger(maxTokens)&&maxTokens>=1&&maxTokens<=256,"Invalid output limit");
 check(typeof temperature==="number"&&Number.isFinite(temperature)&&temperature>=0&&temperature<=2,"Invalid temperature");
 const input=encode(prompt,model.vocab),history=[...Array(model.order).fill(BOS),...input].slice(-model.order),out=[];
 let state=seed>>>0,finishReason="length";
 function random(){state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}
 for(let i=0;i<maxTokens;i++){
  const p=probabilities(model,language,history);p[UNK]=0;
  let next=EOS;
  if(temperature===0){for(let t=3;t<p.length;t++)if(p[t]>p[next])next=t}
  else{
   // Numerically stable temperature scaling, including very small temperatures.
   let largest=0;for(let t=1;t<p.length;t++)largest=Math.max(largest,p[t]);
   let total=0;for(let t=1;t<p.length;t++){p[t]=p[t]>0?Math.exp(Math.log(p[t]/largest)/temperature):0;total+=p[t]}
   let draw=random()*total;for(let t=1;t<p.length;t++){if(p[t]===0)continue;draw-=p[t];if(draw<0){next=t;break}}
  }
  if(next===EOS){finishReason="stop";break}
  out.push(next);history.push(next);history.shift();
 }
 return {text:decode(out,model.vocab),finishReason,usage:{inputTokens:input.length,outputTokens:out.length,totalTokens:input.length+out.length},experimental:true,architecture:"character-ngram-interpolation"};
}
export { VERSION as NATIVE_MODEL_VERSION, encode as encodeNativeTokens, decode as decodeNativeTokens, train as trainNativeModel, load as loadNativeModel, evaluate as evaluateNativeModel, generate as generateNativeText };
