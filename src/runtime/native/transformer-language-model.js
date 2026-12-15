import {loadBpeTokenizer} from "./bpe-tokenizer.js";
/** XSUS native single-block causal transformer. Trains all tensors from scratch. Only final-position output is evaluated, equivalent to last row of one masked decoder block. */
const VERSION="1.0.0",ARCH="causal-transformer-decoder",LANGS=["sq","en","fr"],BOS=0,EOS=1,UNK=2;
function check(ok,msg){if(!ok)throw new TypeError(msg)}

function rng(seed){let s=seed>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}}

function seedOK(s){check(Number.isInteger(s)&&s>=0&&s<=0xffffffff,"Invalid seed")}

function docs(input,training=false){
 check(Array.isArray(input)&&input.length>0&&input.length<=1000,"Invalid corpus");
 let chars=0;const seen=new Set(),out=[];
 for(const a of input){check(a&&LANGS.includes(a.language)&&typeof a.text==="string"&&a.text.trim()&&a.text.length<=4000,"Invalid document");const text=a.text.normalize("NFC").trim(),key=a.language+"\0"+text;check(!seen.has(key),"Duplicate document");seen.add(key);chars+=text.length;check(chars<=100000,"Corpus limit");out.push({language:a.language,text})}
 if(training)check(LANGS.every(l=>out.some(a=>a.language===l)),"Missing language");
 return out;
}

function config(vocab,{context=6,width=8,heads=2,ff=16,bpe=false}={}){
 check(Array.isArray(vocab)&&vocab.length>0&&vocab.length<=(bpe?509:256)&&new Set(vocab).size===vocab.length&&vocab.every(s=>typeof s==="string"&&(bpe?/^(?:[0-9a-f]{2}){1,64}$/u.test(s):Array.from(s).length===1&&!/[\uD800-\uDFFF]/u.test(s))),"Invalid vocabulary");
 check(Number.isInteger(context)&&context>=2&&context<=16&&Number.isInteger(width)&&width>=4&&width<=32&&Number.isInteger(heads)&&heads>=1&&heads<=8&&width%heads===0&&Number.isInteger(ff)&&ff>=width&&ff<=64,"Invalid transformer dimensions");
 const V=vocab.length+3,d=width,T=context;
 const sizes={E:V*d,P:T*d,L:3*d,g1:d,b1:d,Q:d*d,K:d*d,V:d*d,O:d*d,g2:d,b2:d,F:d*ff,f:ff,G:ff*d,g:d,g3:d,b3:d,U:d*V,u:V};
 return {context,width,heads,ff,V,d,T,headSize:d/heads,sizes,parameterCount:Object.values(sizes).reduce((a,b)=>a+b,0)};
}

function tokenize(text,vocab){check(typeof text==="string"&&text.length<=100000,"Invalid text");const m=new Map(vocab.map((x,i)=>[x,i+3]));return Array.from(text.normalize("NFC"),x=>m.get(x)??UNK)}

function rowsOf(input,vocab,c,tokenizer=null){const rows=[];for(const a of input){const history=Array(c.T).fill(BOS),language=LANGS.indexOf(a.language);for(const target of [...(tokenizer?tokenizer.encode(a.text):tokenize(a.text,vocab)),EOS]){rows.push({history:history.slice(),language,target});history.shift();history.push(target)}}return rows}

function initialize(c,seed){const random=rng(seed),w={};for(const [k,n] of Object.entries(c.sizes)){const a=new Float64Array(n);if(/^g[123]$/.test(k))a.fill(1);else if(!["b1","b2","b3","f","g","u"].includes(k)){const scale=["E","P","L"].includes(k)?0.2:Math.sqrt(3/c.d);for(let i=0;i<n;i++)a[i]=(2*random()-1)*scale}w[k]=a}return w}

function zeros(c){return Object.fromEntries(Object.entries(c.sizes).map(([k,n])=>[k,new Float64Array(n)]))}

function linear(x,w,n,b){const y=new Float64Array(n);for(let j=0;j<n;j++){let s=b?b[j]:0;for(let i=0;i<x.length;i++)s+=x[i]*w[i*n+j];y[j]=s}return y}

function linearBack(x,w,dy,dw,db){const dx=new Float64Array(x.length),n=dy.length;for(let j=0;j<n;j++){if(db)db[j]+=dy[j];for(let i=0;i<x.length;i++){dw[i*n+j]+=x[i]*dy[j];dx[i]+=w[i*n+j]*dy[j]}}return dx}

function plus(a,b){return Float64Array.from(a,(v,i)=>v+b[i])}

function ln(x,g,b){let m=0;for(const v of x)m+=v;m/=x.length;let v=0;for(const t of x)v+=(t-m)**2;const inv=1/Math.sqrt(v/x.length+1e-5),z=Float64Array.from(x,t=>(t-m)*inv);return {z,inv,y:Float64Array.from(z,(t,i)=>t*g[i]+b[i])}}

function lnBack(a,g,dy,dg,db){const d=dy.length,u=Float64Array.from(dy,(t,i)=>t*g[i]);let sum=0,dot=0;for(let i=0;i<d;i++){sum+=u[i];dot+=u[i]*a.z[i];dg[i]+=dy[i]*a.z[i];db[i]+=dy[i]}return Float64Array.from(u,(t,i)=>a.inv*(t-(sum+a.z[i]*dot)/d))}

function softmax(logits,start=0){const p=new Float64Array(logits.length);let max=-Infinity;for(let i=start;i<logits.length;i++)max=Math.max(max,logits[i]);let sum=0;for(let i=start;i<logits.length;i++){p[i]=Math.exp(logits[i]-max);sum+=p[i]}for(let i=start;i<logits.length;i++)p[i]/=sum;return p}

function forward(c,w,history,language){
 // One pre-norm causal decoder block. Compute only last-position query/output:
 // identical to last row of full masked attention for a single block.
 const {d,T,heads,headSize:r}=c;
 const x=history.map((token,t)=>Float64Array.from({length:d},(_,j)=>w.E[token*d+j]+w.P[t*d+j]+w.L[language*d+j]));
 const n1=x.map(a=>ln(a,w.g1,w.b1)),q=linear(n1[T-1].y,w.Q,d),ks=n1.map(a=>linear(a.y,w.K,d)),vs=n1.map(a=>linear(a.y,w.V,d));
 const a=new Float64Array(d),attention=[],scale=1/Math.sqrt(r);
 for(let h=0;h<heads;h++){const offset=h*r,scores=new Float64Array(T);for(let t=0;t<T;t++){let s=0;for(let j=offset;j<offset+r;j++)s+=q[j]*ks[t][j];scores[t]=s*scale}const p=softmax(scores);attention.push(p);for(let t=0;t<T;t++)for(let j=offset;j<offset+r;j++)a[j]+=p[t]*vs[t][j]}
 const residual=plus(x[T-1],linear(a,w.O,d)),n2=ln(residual,w.g2,w.b2),f=Float64Array.from(linear(n2.y,w.F,c.ff,w.f),Math.tanh);
 const out=plus(residual,linear(f,w.G,d,w.g)),n3=ln(out,w.g3,w.b3),p=softmax(linear(n3.y,w.U,c.V,w.u),1);
 return {x,n1,q,ks,vs,a,attention,residual,n2,f,n3,p};
}

function backward(c,w,e,g){
 const s=forward(c,w,e.history,e.language),{d,T,heads,headSize:r}=c,loss=-Math.log(Math.max(s.p[e.target],1e-300));s.p[e.target]-=1;
 let dy=linearBack(s.n3.y,w.U,s.p,g.U,g.u);dy=lnBack(s.n3,w.g3,dy,g.g3,g.b3);
 const df=linearBack(s.f,w.G,dy,g.G,g.g);for(let i=0;i<df.length;i++)df[i]*=1-s.f[i]**2;
 const dr=plus(dy,lnBack(s.n2,w.g2,linearBack(s.n2.y,w.F,df,g.F,g.f),g.g2,g.b2));
 const da=linearBack(s.a,w.O,dr,g.O),dq=new Float64Array(d),dk=Array.from({length:T},()=>new Float64Array(d)),dv=Array.from({length:T},()=>new Float64Array(d)),scale=1/Math.sqrt(r);
 for(let h=0;h<heads;h++){
  const o=h*r,p=s.attention[h],dp=new Float64Array(T);let avg=0;
  for(let t=0;t<T;t++){for(let j=o;j<o+r;j++){dp[t]+=da[j]*s.vs[t][j];dv[t][j]+=p[t]*da[j]}avg+=p[t]*dp[t]}
  for(let t=0;t<T;t++){const ds=p[t]*(dp[t]-avg)*scale;for(let j=o;j<o+r;j++){dq[j]+=ds*s.ks[t][j];dk[t][j]+=ds*s.q[j]}}
 }
 for(let t=0;t<T;t++){
  let dn=plus(linearBack(s.n1[t].y,w.K,dk[t],g.K),linearBack(s.n1[t].y,w.V,dv[t],g.V));
  if(t===T-1)dn=plus(dn,linearBack(s.n1[t].y,w.Q,dq,g.Q));
  let dx=lnBack(s.n1[t],w.g1,dn,g.g1,g.b1);if(t===T-1)dx=plus(dx,dr);
  for(let j=0;j<d;j++){g.E[e.history[t]*d+j]+=dx[j];g.P[t*d+j]+=dx[j];g.L[e.language*d+j]+=dx[j]}
 }
 return loss;
}

function measure(c,w,rows){let sum=0;const by={};for(const e of rows){const l=-Math.log(Math.max(forward(c,w,e.history,e.language).p[e.target],1e-300)),k=LANGS[e.language],b=by[k]??={tokens:0,loss:0};sum+=l;b.tokens++;b.loss+=l}const metric=(n,l)=>({tokens:n,crossEntropy:l/n,perplexity:Math.exp(l/n)});return {...metric(rows.length,sum),languages:Object.fromEntries(Object.entries(by).map(([k,v])=>[k,metric(v.tokens,v.loss)])),unknownTokens:rows.filter(e=>e.target===UNK).length}}

function train(input,{context=6,width=8,heads=2,ff=16,epochs=12,batchSize=32,learningRate=0.005,seed=42,tokenizerCheckpoint=null}={}){
 const data=docs(input,true);seedOK(seed);
 check(Number.isInteger(epochs)&&epochs>=1&&epochs<=80&&Number.isInteger(batchSize)&&batchSize>=1&&batchSize<=128&&Number.isFinite(learningRate)&&learningRate>0&&learningRate<=0.05,"Invalid training options");
 const tokenizer=tokenizerCheckpoint?loadBpeTokenizer(tokenizerCheckpoint):null;
 const vocab=tokenizer?tokenizer.vocab.slice():[...new Set(data.flatMap(a=>Array.from(a.text)))].sort(),c=config(vocab,{context,width,heads,ff,bpe:Boolean(tokenizer)}),rows=rowsOf(data,vocab,c,tokenizer);
 check(rows.length*epochs*(c.parameterCount+c.T*c.d*c.d*4)<=4e8,"Training compute budget exceeded");
 const w=initialize(c,seed),m=zeros(c),v=zeros(c),random=rng(seed^0x9e3779b9),order=rows.map((_,i)=>i),initial=measure(c,w,rows),curve=[];let step=0;
 for(let epoch=0;epoch<epochs;epoch++){
  for(let i=order.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
  for(let i=0;i<rows.length;i+=batchSize){
   const g=zeros(c),end=Math.min(i+batchSize,rows.length),n=end-i;
   for(let j=i;j<end;j++)backward(c,w,rows[order[j]],g);
   let norm=0;for(const a of Object.values(g))for(const x of a)norm+=(x/n)**2;
   check(Number.isFinite(norm),"Nonfinite gradient");
   const scale=Math.min(1,5/(Math.sqrt(norm)||1));step++;const b1=1-0.9**step,b2=1-0.999**step;
   for(const k of Object.keys(w))for(let j=0;j<w[k].length;j++){const a=g[k][j]*scale/n;m[k][j]=0.9*m[k][j]+0.1*a;v[k][j]=0.999*v[k][j]+0.001*a*a;w[k][j]-=learningRate*(m[k][j]/b1)/(Math.sqrt(v[k][j]/b2)+1e-8)}
  }
  const score=measure(c,w,rows);check(Number.isFinite(score.crossEntropy),"Training diverged");curve.push(score.crossEntropy);
 }
 return {version:VERSION,architecture:ARCH,experimental:true,productionReady:false,vocab,...(tokenizer?{tokenizer:tokenizer.checkpoint}:{}),dimensions:{context,width,heads,ff},weights:Object.fromEntries(Object.entries(w).map(([k,a])=>[k,Array.from(a)])),training:{documents:data.length,tokens:rows.length,epochs,batchSize,learningRate,seed,optimizer:"adam",steps:step,parameters:c.parameterCount,initialCrossEntropy:initial.crossEntropy,finalCrossEntropy:curve.at(-1),lossCurve:curve}};
}

function load(cp){
 check(cp&&cp.version===VERSION&&cp.architecture===ARCH&&cp.experimental===true&&cp.productionReady===false&&cp.dimensions,"Invalid transformer checkpoint");
 const tokenizer=cp.tokenizer===undefined?null:loadBpeTokenizer(cp.tokenizer);
 if(tokenizer)check(Array.isArray(cp.vocab)&&cp.vocab.length===tokenizer.vocab.length&&cp.vocab.every((x,i)=>x===tokenizer.vocab[i]),"Tokenizer and model vocabulary mismatch");
 const c=config(cp.vocab,{...cp.dimensions,bpe:Boolean(tokenizer)}),t=cp.training;
 check(cp.weights&&Object.keys(cp.weights).length===Object.keys(c.sizes).length,"Invalid tensors");
 const w={};for(const [k,n] of Object.entries(c.sizes)){const a=cp.weights[k];check(Array.isArray(a)&&a.length===n&&a.every(x=>Number.isFinite(x)&&Math.abs(x)<=100),"Invalid tensor "+k);w[k]=Float64Array.from(a)}
 check(t&&t.optimizer==="adam"&&t.parameters===c.parameterCount&&Number.isInteger(t.documents)&&t.documents>=3&&t.documents<=1000&&Number.isInteger(t.tokens)&&t.tokens>=t.documents&&t.tokens<=101000&&Number.isInteger(t.epochs)&&t.epochs>=1&&t.epochs<=80&&Number.isInteger(t.batchSize)&&t.batchSize>=1&&t.batchSize<=128&&Number.isFinite(t.learningRate)&&t.learningRate>0&&t.learningRate<=0.05&&t.steps===Math.ceil(t.tokens/t.batchSize)*t.epochs&&Number.isFinite(t.initialCrossEntropy)&&t.initialCrossEntropy>=0&&Array.isArray(t.lossCurve)&&t.lossCurve.length===t.epochs&&t.lossCurve.every(n=>Number.isFinite(n)&&n>=0)&&t.finalCrossEntropy===t.lossCurve.at(-1),"Invalid training manifest");seedOK(t.seed);
 return {c,w,vocab:cp.vocab.slice(),tokenizer,training:{...t,lossCurve:t.lossCurve.slice()}};
}

function evaluate(model,input){return measure(model.c,model.w,rowsOf(docs(input),model.vocab,model.c,model.tokenizer))}

function next(model,{prompt="",language}={}){check(typeof prompt==="string"&&prompt.length<=4000&&LANGS.includes(language),"Invalid prompt or language");const history=[...Array(model.c.T).fill(BOS),...(model.tokenizer?model.tokenizer.encode(prompt):tokenize(prompt,model.vocab))].slice(-model.c.T);const s=forward(model.c,model.w,history,LANGS.indexOf(language));return {probabilities:Array.from(s.p),attention:s.attention.map(a=>Array.from(a))}}

function generate(model,{prompt="",language,seed=42,maxTokens=120,temperature=0.8}={}){
 check(typeof prompt==="string"&&prompt.length<=4000&&LANGS.includes(language),"Invalid prompt or language");seedOK(seed);check(Number.isInteger(maxTokens)&&maxTokens>=1&&maxTokens<=256&&Number.isFinite(temperature)&&temperature>=0&&temperature<=2,"Invalid inference options");
 const {c,w,vocab}=model,input=model.tokenizer?model.tokenizer.encode(prompt):tokenize(prompt,vocab),history=[...Array(c.T).fill(BOS),...input].slice(-c.T),random=rng(seed),out=[];let finishReason="length";
 for(let i=0;i<maxTokens;i++){
  const p=forward(c,w,history,LANGS.indexOf(language)).p;p[UNK]=0;let token=EOS;
  if(!temperature){for(let j=3;j<p.length;j++)if(p[j]>p[token])token=j}
  else{let max=0;for(let j=1;j<p.length;j++)max=Math.max(max,p[j]);let sum=0;for(let j=1;j<p.length;j++){p[j]=p[j]>0?Math.exp(Math.log(p[j]/max)/temperature):0;sum+=p[j]}let draw=random()*sum;for(let j=1;j<p.length;j++){if(!p[j])continue;draw-=p[j];if(draw<0){token=j;break}}}
  if(token===EOS){finishReason="stop";break}out.push(token);history.shift();history.push(token);
 }
 const decoded=model.tokenizer?model.tokenizer.decode(out,{strict:false}):{text:out.map(t=>vocab[t-3]).join(""),invalid:0};
 return {text:decoded.text,...(model.tokenizer?{invalidUtf8Sequences:decoded.invalid,tokenization:"byte-bpe"}:{}),finishReason,usage:{inputTokens:input.length,outputTokens:out.length,totalTokens:input.length+out.length},experimental:true,architecture:ARCH};
}

function gradientCheck(){const c=config(["a","b"],{context:2,width:4,heads:2,ff:4}),w=initialize(c,7),e={history:[BOS,3],language:0,target:4},g=zeros(c);backward(c,w,e,g);let checked=0,maxError=0;const eps=1e-5;for(const k of Object.keys(w))for(let i=0;i<w[k].length;i++){const old=w[k][i];w[k][i]=old+eps;const p=-Math.log(forward(c,w,e.history,e.language).p[e.target]);w[k][i]=old-eps;const m=-Math.log(forward(c,w,e.history,e.language).p[e.target]);w[k][i]=old;maxError=Math.max(maxError,Math.abs((p-m)/(2*eps)-g[k][i]));checked++}return {checked,maxError}}
export { VERSION as TRANSFORMER_MODEL_VERSION, train as trainTransformerModel, load as loadTransformerModel, evaluate as evaluateTransformerModel, next as predictTransformerToken, generate as generateTransformerText, gradientCheck as checkTransformerGradients };
