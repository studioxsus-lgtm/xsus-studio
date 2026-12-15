/** Deterministic UTF-8 byte-level BPE. No network, external vocabulary or unknown tokens. */
const BPE_VERSION="1.0.0",BPE_LANGS=["sq","en","fr"],BPE_RESERVED=3,BPE_BASE=259,BPE_LIMIT=512;
function requireBpe(ok,message){if(!ok)throw new TypeError(message)}

function utf8(text){
 requireBpe(typeof text==="string"&&text.length<=100000&&!/[\uD800-\uDFFF]/u.test(text),"Invalid Unicode input");
 const out=[];for(const c of text){const n=c.codePointAt(0);if(n<128)out.push(n);else if(n<2048)out.push(192|(n>>6),128|(n&63));else if(n<65536)out.push(224|(n>>12),128|((n>>6)&63),128|(n&63));else out.push(240|(n>>18),128|((n>>12)&63),128|((n>>6)&63),128|(n&63))}
 return out;
}

function decodeUtf8(bytes,strict=true){
 let text="",invalid=0;for(let i=0;i<bytes.length;){const b=bytes[i];if(b<128){text+=String.fromCharCode(b);i++;continue}
  const n=b>=194&&b<=223?2:b>=224&&b<=239?3:b>=240&&b<=244?4:0;let cp=n===2?b&31:n===3?b&15:b&7,valid=n>0&&i+n<=bytes.length;
  if(valid)for(let k=1;k<n;k++){const next=bytes[i+k];if((next&192)!==128){valid=false;break}cp=(cp<<6)|(next&63)}
  if(valid&&(cp<(n===2?128:n===3?2048:65536)||cp>0x10ffff||(cp>=0xd800&&cp<=0xdfff)))valid=false;
  if(!valid){if(strict)throw new TypeError("Invalid UTF-8 token sequence");text+="�";invalid++;i++;continue}text+=String.fromCodePoint(cp);i+=n;
 }
 return {text,invalid};
}

function segments(text){utf8(text);return text.match(/\s+|[\p{L}\p{M}]+|\p{N}+|[^\p{L}\p{M}\p{N}\s]+/gu)??[]}

function mergePair(seq,a,b,id){const out=[];for(let i=0;i<seq.length;i++){if(seq[i]===a&&seq[i+1]===b){out.push(id);i++}else out.push(seq[i])}return out}

function initialVocab(){return [null,null,null,...Array.from({length:256},(_,i)=>[i])]}

function validateBpeDocs(input,requireLanguages=false){
 requireBpe(Array.isArray(input)&&input.length>0&&input.length<=1000,"Invalid corpus");
 const seen=new Set(),docs=[];let chars=0;
 for(const d of input){requireBpe(d&&BPE_LANGS.includes(d.language)&&typeof d.text==="string"&&d.text.trim()&&d.text.length<=4000,"Invalid document");const text=d.text.normalize("NFC").trim(),key=text.toLowerCase();requireBpe(!seen.has(key),"Duplicate document");seen.add(key);chars+=text.length;requireBpe(chars<=100000,"Corpus limit");utf8(text);docs.push({language:d.language,text})}
 if(requireLanguages)requireBpe(BPE_LANGS.every(l=>docs.some(d=>d.language===l)),"Missing language");
 return docs;
}

function trainBpe(input,{vocabSize=355,minFrequency=2}={}){
 const docs=validateBpeDocs(input,true);requireBpe(Number.isInteger(vocabSize)&&vocabSize>=BPE_BASE&&vocabSize<=BPE_LIMIT&&Number.isInteger(minFrequency)&&minFrequency>=2&&minFrequency<=100,"Invalid BPE options");
 let sequences=docs.flatMap(d=>segments(d.text).map(s=>utf8(s).map(b=>b+BPE_RESERVED)));
 const merges=[],vocab=initialVocab(),known=new Set(vocab.slice(3).map(a=>a.join(",")));
 for(let id=BPE_BASE;id<vocabSize;id++){
  const counts=new Map();
  for(const seq of sequences)for(let i=0;i+1<seq.length;i++){const a=seq[i],b=seq[i+1],k=a+":"+b;counts.set(k,(counts.get(k)||0)+1)}
  const ranked=[...counts].filter(([,n])=>n>=minFrequency).map(([k,n])=>({pair:k.split(":").map(Number),n})).sort((a,b)=>b.n-a.n||a.pair[0]-b.pair[0]||a.pair[1]-b.pair[1]);
  const best=ranked.find(({pair:[a,b]})=>vocab[a].length+vocab[b].length<=64&&!known.has([...vocab[a],...vocab[b]].join(",")));if(!best)break;
  const [a,b]=best.pair;const bytes=[...vocab[a],...vocab[b]];vocab.push(bytes);known.add(bytes.join(","));merges.push([a,b]);
  sequences=sequences.map(s=>mergePair(s,a,b,id));
 }
 return {version:BPE_VERSION,architecture:"utf8-byte-bpe",normalization:"none",segmentation:"unicode-category-v1",merges,vocabSize:vocab.length,training:{documents:docs.length,requestedVocabSize:vocabSize,minFrequency}};
}

function loadBpe(cp){
 requireBpe(cp&&cp.version===BPE_VERSION&&cp.architecture==="utf8-byte-bpe"&&cp.normalization==="none"&&cp.segmentation==="unicode-category-v1"&&Array.isArray(cp.merges)&&cp.merges.length<=BPE_LIMIT-BPE_BASE&&cp.vocabSize===BPE_BASE+cp.merges.length,"Invalid tokenizer checkpoint");
 const t=cp.training;requireBpe(t&&Number.isInteger(t.documents)&&t.documents>=3&&t.documents<=1000&&Number.isInteger(t.requestedVocabSize)&&t.requestedVocabSize>=cp.vocabSize&&t.requestedVocabSize<=BPE_LIMIT&&Number.isInteger(t.minFrequency)&&t.minFrequency>=2&&t.minFrequency<=100,"Invalid tokenizer manifest");
 const vocab=initialVocab(),known=new Set(vocab.slice(3).map(a=>a.join(","))),merges=[];
 for(const pair of cp.merges){requireBpe(Array.isArray(pair)&&pair.length===2&&pair.every(i=>Number.isInteger(i)&&i>=3&&i<vocab.length),"Invalid merge reference");const bytes=[...vocab[pair[0]],...vocab[pair[1]]],key=bytes.join(",");requireBpe(bytes.length<=64&&!known.has(key),"Duplicate or oversized merge");known.add(key);vocab.push(bytes);merges.push(pair.slice())}
 const hex=vocab.slice(3).map(a=>a.map(b=>b.toString(16).padStart(2,"0")).join(""));
 function encode(text){const chunks=segments(text);return chunks.flatMap(chunk=>{let seq=utf8(chunk).map(b=>b+3);for(let i=0;i<merges.length;i++){const [a,b]=merges[i];seq=mergePair(seq,a,b,BPE_BASE+i)}return seq})}
 function decode(ids,{strict=true}={}){requireBpe(Array.isArray(ids)&&ids.length<=100000&&ids.every(i=>Number.isInteger(i)&&i>=3&&i<vocab.length),"Invalid byte token ID");const bytes=[];for(const i of ids){bytes.push(...vocab[i]);requireBpe(bytes.length<=400000,"Decoded text limit")}return decodeUtf8(bytes,strict)}
 return Object.freeze({checkpoint:JSON.parse(JSON.stringify(cp)),vocab:Object.freeze(hex),encode,decode,byteLength:text=>utf8(text).length});
}

function tokenizerMetrics(tokenizer,corpus){const docs=validateBpeDocs(corpus),by={};let characters=0,bytes=0,tokens=0;
 for(const d of docs){const c=Array.from(d.text).length,b=utf8(d.text).length,n=tokenizer.encode(d.text).length,s=by[d.language]??={characters:0,bytes:0,tokens:0};characters+=c;bytes+=b;tokens+=n;s.characters+=c;s.bytes+=b;s.tokens+=n;requireBpe(tokenizer.decode(tokenizer.encode(d.text)).text===d.text,"Tokenizer roundtrip failed")}
 return {documents:docs.length,characters,bytes,tokens,characterCompression:1-tokens/characters,languages:by};
}
export { BPE_VERSION, trainBpe as trainBpeTokenizer, loadBpe as loadBpeTokenizer, tokenizerMetrics as evaluateBpeTokenizer, validateBpeDocs as validateTrainingCorpus };
