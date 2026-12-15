/** Dataset governance for original, explicitly licensed training data.
 * SHA-256 binds exact ordered records and state; not a signature or proof of licensing.
 */
export const DATASET_INTELLIGENCE_VERSION="1.0.0";
const LANGUAGES=["sq","en","fr"];
function requireDataset(ok,message){if(!ok)throw new TypeError(message)}
export function sha256Text(text){
 requireDataset(typeof text==="string"&&text.length<=4000000&&!/[\uD800-\uDFFF]/u.test(text),"Invalid hash input");
 const bytes=[];
 for(const c of text){const n=c.codePointAt(0);if(n<128)bytes.push(n);else if(n<2048)bytes.push(192|(n>>6),128|(n&63));else if(n<65536)bytes.push(224|(n>>12),128|((n>>6)&63),128|(n&63));else bytes.push(240|(n>>18),128|((n>>12)&63),128|((n>>6)&63),128|(n&63))}
 const bitLength=bytes.length*8;bytes.push(128);while(bytes.length%64!==56)bytes.push(0);
 for(let i=7;i>=0;i--)bytes.push(Math.floor(bitLength/2**(8*i))&255);
 const K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
 const H=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19],W=new Uint32Array(64),rot=(v,n)=>(v>>>n)|(v<<(32-n));
 for(let off=0;off<bytes.length;off+=64){
  for(let i=0;i<16;i++){const j=off+4*i;W[i]=(bytes[j]<<24)|(bytes[j+1]<<16)|(bytes[j+2]<<8)|bytes[j+3]}
  for(let i=16;i<64;i++){const x=W[i-15],y=W[i-2];W[i]=(W[i-16]+(rot(x,7)^rot(x,18)^(x>>>3))+W[i-7]+(rot(y,17)^rot(y,19)^(y>>>10)))>>>0}
  let [a,b,c,d,e,f,g,h]=H;
  for(let i=0;i<64;i++){const t1=(h+(rot(e,6)^rot(e,11)^rot(e,25))+((e&f)^(~e&g))+K[i]+W[i])>>>0,t2=((rot(a,2)^rot(a,13)^rot(a,22))+((a&b)^(a&c)^(b&c)))>>>0;h=g;g=f;f=e;e=(d+t1)>>>0;d=c;c=b;b=a;a=(t1+t2)>>>0}
  for(let i=0;i<8;i++)H[i]=(H[i]+[a,b,c,d,e,f,g,h][i])>>>0;
 }
 return H.map(v=>v.toString(16).padStart(8,"0")).join("");
}
const norm=text=>text.normalize("NFC").trim();
const words=text=>norm(text).toLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu)??[];
function shingles(text){const w=words(text),out=new Set();for(let i=0;i+2<w.length;i++)out.add(w.slice(i,i+3).join(" "));return out}
function similarity(a,b){if(a.size<3||b.size<3)return 0;let overlap=0;for(const x of a)if(b.has(x))overlap++;return overlap/(a.size+b.size-overlap)}
export function fingerprintTrainingRecords(records){requireDataset(Array.isArray(records),"Invalid records");return sha256Text(JSON.stringify(records.map(r=>[r.language,norm(r.text)])))}
export function prepareTrainingDataset(input){
 requireDataset(input&&input.version==="1.0.0"&&Array.isArray(input.training)&&Array.isArray(input.evaluation)&&input.training.length>=3&&input.evaluation.length>=3&&input.training.length+input.evaluation.length<=1000,"Invalid dataset partitions");
 const ids=new Set(),texts=new Set(),parts={},counts={},provenanceCounts={};let characters=0;
 for(const part of ["training","evaluation"]){
  const perLanguage={sq:0,en:0,fr:0};parts[part]=[];
  for(const record of input[part]){
   requireDataset(record&&typeof record.id==="string"&&/^[a-z0-9][a-z0-9_-]{0,63}$/u.test(record.id)&&!ids.has(record.id)&&LANGUAGES.includes(record.language),"Invalid or duplicate record ID/language");
   requireDataset(record.license==="CC0-1.0"&&record.provenance==="original-synthetic"&&record.source==="xsus-authored","Unapproved dataset provenance/license");
   requireDataset(typeof record.text==="string"&&record.text.length<=4000&&!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\uD800-\uDFFF]/u.test(record.text),"Invalid record text");
   const text=norm(record.text),key=words(text).join(" ");
   requireDataset(key.length>=12&&words(text).length>=4&&!texts.has(key),"Duplicate or insufficient record text");
   ids.add(record.id);texts.add(key);characters+=text.length;requireDataset(characters<=100000,"Dataset character budget exceeded");
   perLanguage[record.language]++;provenanceCounts[record.provenance]=(provenanceCounts[record.provenance]??0)+1;
   parts[part].push({id:record.id,language:record.language,text,license:record.license,provenance:record.provenance,source:record.source});
  }
  requireDataset(LANGUAGES.every(l=>perLanguage[l]>0),"Missing partition language");
  const values=Object.values(perLanguage);requireDataset(Math.max(...values)/Math.min(...values)<=3,"Unbalanced partition");
  counts[part]=perLanguage;
 }
 const tr=parts.training.map(r=>({...r,grams:shingles(r.text)})),ev=parts.evaluation.map(r=>({...r,grams:shingles(r.text)}));
 let maximumCrossSplitSimilarity=0;
 for(const a of tr)for(const b of ev){if(a.language!==b.language)continue;const s=similarity(a.grams,b.grams);maximumCrossSplitSimilarity=Math.max(maximumCrossSplitSimilarity,s);requireDataset(s<0.8,"Near-duplicate across partitions")}
 const manifest={version:DATASET_INTELLIGENCE_VERSION,trainingRecords:tr.length,evaluationRecords:ev.length,characters,counts,provenanceCounts,maximumCrossSplitSimilarity,trainingSha256:fingerprintTrainingRecords(parts.training),evaluationSha256:fingerprintTrainingRecords(parts.evaluation),datasetSha256:sha256Text(JSON.stringify(parts)),licensePolicy:"explicit-CC0-original-synthetic-only",licenseVerifiedExternally:false};
 return {training:parts.training,evaluation:parts.evaluation,manifest};
}
