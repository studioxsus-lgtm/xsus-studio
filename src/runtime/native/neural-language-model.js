/** XSUS native trainable neural character language model. No external weights, dependencies or network. */
const VERSION="1.0.0",ARCH="character-embedding-mlp",LANGS=["sq","en","fr"],BOS=0,EOS=1,UNK=2,MAX_DOCS=1000,MAX_CHARS=100000;
function check(ok,msg){if(!ok)throw new TypeError(msg)}

function rng(seed){let state=seed>>>0;return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296}}

function validSeed(seed){check(Number.isInteger(seed)&&seed>=0&&seed<=0xffffffff,"Invalid seed")}

function documents(input,required=false){
 check(Array.isArray(input)&&input.length>0&&input.length<=MAX_DOCS,"Invalid corpus");
 let chars=0;const seen=new Set(),out=[];
 for(const d of input){
  check(d&&LANGS.includes(d.language)&&typeof d.text==="string"&&d.text.trim()&&d.text.length<=4000,"Invalid corpus document");
  const t=d.text.normalize("NFC").trim(),k=d.language+"\0"+t;
  check(!seen.has(k),"Duplicate document");seen.add(k);chars+=t.length;check(chars<=MAX_CHARS,"Corpus limit exceeded");
  out.push({language:d.language,text:t});
 }
 if(required)check(LANGS.every(l=>out.some(d=>d.language===l)),"Missing training language");
 return out;
}

function config(vocab,{context=4,embedding=8,hidden=32}={}){
 check(Array.isArray(vocab)&&vocab.length>0&&vocab.length<=256&&new Set(vocab).size===vocab.length&&vocab.every(c=>typeof c==="string"&&Array.from(c).length===1&&!/[\uD800-\uDFFF]/u.test(c)),"Invalid vocabulary");
 check(Number.isInteger(context)&&context>=1&&context<=8&&Number.isInteger(embedding)&&embedding>=2&&embedding<=16&&Number.isInteger(hidden)&&hidden>=4&&hidden<=64,"Invalid neural dimensions");
 const V=vocab.length+3,D=context*embedding+LANGS.length;
 const sizes=[V*embedding,D*hidden,hidden,hidden*V,V];
 return {context,embedding,hidden,V,D,sizes,parameterCount:sizes.reduce((a,b)=>a+b,0)};
}

function tokenize(text,vocab){
 check(typeof text==="string"&&text.length<=MAX_CHARS,"Invalid tokenizer input");
 const map=new Map(vocab.map((c,i)=>[c,i+3]));return Array.from(text.normalize("NFC"),c=>map.get(c)??UNK);
}

function decode(tokens,vocab){return tokens.map(t=>t===UNK?"�":t<3?"":vocab[t-3]).join("")}

function examples(docs,vocab,c){
 const out=[];
 for(const d of docs){
  const l=LANGS.indexOf(d.language),history=Array(c.context).fill(BOS);
  for(const target of [...tokenize(d.text,vocab),EOS]){
   out.push({history:history.slice(),language:l,target});history.push(target);history.shift();
  }
 }
 return out;
}

function initialize(c,seed){
 const random=rng(seed);
 return c.sizes.map((n,k)=>{
  const w=new Float64Array(n);if(k===2||k===4)return w;
  const scale=Math.sqrt(6/(k===0?c.V+c.embedding:k===1?c.D+c.hidden:c.hidden+c.V));
  for(let i=0;i<n;i++)w[i]=(random()*2-1)*scale;return w;
 });
}

function forward(c,w,history,language){
 const [E,W,b,U,z]=w;
 const x=new Float64Array(c.D),h=new Float64Array(c.hidden),p=new Float64Array(c.V);
 for(let j=0;j<c.context;j++)for(let k=0;k<c.embedding;k++)x[j*c.embedding+k]=E[history[j]*c.embedding+k];
 x[c.context*c.embedding+language]=1;
 for(let j=0;j<c.hidden;j++){
  let a=b[j];for(let i=0;i<c.D;i++)a+=x[i]*W[i*c.hidden+j];h[j]=Math.tanh(a);
 }
 let max=-Infinity;
 for(let t=1;t<c.V;t++){
  let a=z[t];for(let j=0;j<c.hidden;j++)a+=h[j]*U[j*c.V+t];p[t]=a;if(a>max)max=a;
 }
 let total=0;for(let t=1;t<c.V;t++){p[t]=Math.exp(p[t]-max);total+=p[t]}
 for(let t=1;t<c.V;t++)p[t]/=total;
 return {x,h,p};
}

function backward(c,w,example,grads){
 const {history,language,target}=example,[gE,gW,gb,gU,gz]=grads,[,W,,U]=w;
 const {x,h,p}=forward(c,w,history,language),dh=new Float64Array(c.hidden);
 const loss=-Math.log(Math.max(p[target],1e-300));p[target]-=1;
 for(let t=1;t<c.V;t++)gz[t]+=p[t];
 for(let j=0;j<c.hidden;j++){
  let s=0;for(let t=1;t<c.V;t++){gU[j*c.V+t]+=h[j]*p[t];s+=U[j*c.V+t]*p[t]}
  dh[j]=s*(1-h[j]*h[j]);gb[j]+=dh[j];
 }
 for(let i=0;i<c.D;i++){
  let dx=0;for(let j=0;j<c.hidden;j++){gW[i*c.hidden+j]+=x[i]*dh[j];dx+=W[i*c.hidden+j]*dh[j]}
  if(i<c.context*c.embedding)gE[history[Math.floor(i/c.embedding)]*c.embedding+i%c.embedding]+=dx;
 }
 return loss;
}

function metrics(c,w,rows){
 const by={};let sum=0;
 for(const e of rows){const l=-Math.log(Math.max(forward(c,w,e.history,e.language).p[e.target],1e-300));sum+=l;const key=LANGS[e.language],s=by[key]??={tokens:0,loss:0};s.tokens++;s.loss+=l}
 const summarize=(n,s)=>({tokens:n,crossEntropy:s/n,perplexity:Math.exp(s/n)});
 return {...summarize(rows.length,sum),languages:Object.fromEntries(Object.entries(by).map(([k,s])=>[k,summarize(s.tokens,s.loss)]))};
}

function train(input,{context=4,embedding=8,hidden=32,epochs=24,batchSize=32,learningRate=0.01,seed=42}={}){
 const docs=documents(input,true);validSeed(seed);
 check(Number.isInteger(epochs)&&epochs>=1&&epochs<=80&&Number.isInteger(batchSize)&&batchSize>=1&&batchSize<=128&&Number.isFinite(learningRate)&&learningRate>0&&learningRate<=0.05,"Invalid training options");
 const vocab=[...new Set(docs.flatMap(d=>Array.from(d.text)))].sort(),c=config(vocab,{context,embedding,hidden}),rows=examples(docs,vocab,c);
 check(rows.length*epochs*c.parameterCount<=5e8,"Training compute budget exceeded");
 const w=initialize(c,seed),m=w.map(a=>new Float64Array(a.length)),v=w.map(a=>new Float64Array(a.length)),random=rng(seed^0x9e3779b9),order=rows.map((_,i)=>i),initial=metrics(c,w,rows),curve=[];
 let step=0;
 for(let epoch=0;epoch<epochs;epoch++){
  for(let i=order.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
  for(let i=0;i<rows.length;i+=batchSize){
   const grads=w.map(a=>new Float64Array(a.length)),end=Math.min(i+batchSize,rows.length);
   for(let j=i;j<end;j++)backward(c,w,rows[order[j]],grads);
   let norm=0;for(const g of grads)for(const x of g)norm+=(x/(end-i))**2;
   const scale=Math.min(1,5/(Math.sqrt(norm)||1));step++;
   const b1=1-0.9**step,b2=1-0.999**step;
   for(let k=0;k<w.length;k++)for(let j=0;j<w[k].length;j++){
    const g=grads[k][j]*scale/(end-i);m[k][j]=0.9*m[k][j]+0.1*g;v[k][j]=0.999*v[k][j]+0.001*g*g;
    w[k][j]-=learningRate*(m[k][j]/b1)/(Math.sqrt(v[k][j]/b2)+1e-8);
   }
  }
  const score=metrics(c,w,rows);check(Number.isFinite(score.crossEntropy),"Training diverged");curve.push(score.crossEntropy);
 }
 return {version:VERSION,architecture:ARCH,experimental:true,productionReady:false,vocab,dimensions:{context,embedding,hidden},weights:w.map(a=>Array.from(a)),training:{documents:docs.length,tokens:rows.length,epochs,batchSize,learningRate,seed,optimizer:"adam",steps:step,parameters:c.parameterCount,initialCrossEntropy:initial.crossEntropy,finalCrossEntropy:curve.at(-1),lossCurve:curve}};
}

function load(checkpoint){
 check(checkpoint&&checkpoint.version===VERSION&&checkpoint.architecture===ARCH&&checkpoint.experimental===true&&checkpoint.productionReady===false,"Invalid neural checkpoint");
 const c=config(checkpoint.vocab,checkpoint.dimensions),t=checkpoint.training;
 check(Array.isArray(checkpoint.weights)&&checkpoint.weights.length===c.sizes.length,"Invalid neural weights");
 const w=checkpoint.weights.map((a,i)=>{check(Array.isArray(a)&&a.length===c.sizes[i]&&a.every(x=>Number.isFinite(x)&&Math.abs(x)<=100),"Invalid neural weight tensor");return Float64Array.from(a)});
 check(t&&t.parameters===c.parameterCount&&Number.isInteger(t.documents)&&t.documents>=3&&t.documents<=MAX_DOCS&&Number.isInteger(t.tokens)&&t.tokens>=t.documents&&t.tokens<=MAX_CHARS+MAX_DOCS&&Number.isInteger(t.epochs)&&t.epochs>=1&&t.epochs<=80&&Number.isInteger(t.batchSize)&&t.batchSize>=1&&t.batchSize<=128&&Number.isFinite(t.learningRate)&&t.learningRate>0&&t.learningRate<=0.05&&t.optimizer==="adam"&&t.steps===Math.ceil(t.tokens/t.batchSize)*t.epochs&&Number.isFinite(t.initialCrossEntropy)&&t.initialCrossEntropy>=0&&Array.isArray(t.lossCurve)&&t.lossCurve.length===t.epochs&&t.lossCurve.every(x=>Number.isFinite(x)&&x>=0)&&t.finalCrossEntropy===t.lossCurve.at(-1),"Invalid neural training manifest");
 validSeed(t.seed);return {c,w,vocab:checkpoint.vocab.slice(),training:{...t,lossCurve:t.lossCurve.slice()}};
}

function evaluate(model,input){const docs=documents(input),rows=examples(docs,model.vocab,model.c);return {...metrics(model.c,model.w,rows),unknownTokens:rows.filter(e=>e.target===UNK).length}}

function generate(model,{prompt="",language,seed=42,maxTokens=120,temperature=0.8}={}){
 check(typeof prompt==="string"&&prompt.length<=4000&&LANGS.includes(language),"Invalid prompt or language");validSeed(seed);
 check(Number.isInteger(maxTokens)&&maxTokens>=1&&maxTokens<=256&&Number.isFinite(temperature)&&temperature>=0&&temperature<=2,"Invalid inference options");
 const {c,w,vocab}=model,input=tokenize(prompt,vocab),history=[...Array(c.context).fill(BOS),...input].slice(-c.context),out=[],random=rng(seed);let finishReason="length";
 for(let i=0;i<maxTokens;i++){
  const p=forward(c,w,history,LANGS.indexOf(language)).p;p[UNK]=0;let next=EOS;
  if(temperature===0){for(let t=3;t<p.length;t++)if(p[t]>p[next])next=t}
  else{
   let max=0;for(let t=1;t<p.length;t++)max=Math.max(max,p[t]);let total=0;
   for(let t=1;t<p.length;t++){p[t]=p[t]>0?Math.exp(Math.log(p[t]/max)/temperature):0;total+=p[t]}
   let draw=random()*total;for(let t=1;t<p.length;t++){if(p[t]===0)continue;draw-=p[t];if(draw<0){next=t;break}}
  }
  if(next===EOS){finishReason="stop";break}out.push(next);history.push(next);history.shift();
 }
 return {text:decode(out,vocab),finishReason,usage:{inputTokens:input.length,outputTokens:out.length,totalTokens:input.length+out.length},experimental:true,architecture:ARCH};
}

function gradientCheck(){
 const c=config(["a","b"],{context:2,embedding:2,hidden:4}),w=initialize(c,5),e={history:[BOS,3],language:0,target:4},g=w.map(a=>new Float64Array(a.length));
 backward(c,w,e,g);let maxError=0,checked=0;const eps=1e-5;
 for(let k=0;k<w.length;k++)for(let i=0;i<w[k].length;i++){
  const old=w[k][i];w[k][i]=old+eps;const plus=-Math.log(forward(c,w,e.history,e.language).p[e.target]);w[k][i]=old-eps;const minus=-Math.log(forward(c,w,e.history,e.language).p[e.target]);w[k][i]=old;
  maxError=Math.max(maxError,Math.abs((plus-minus)/(2*eps)-g[k][i]));checked++;
 }
 return {checked,maxError};
}
export { VERSION as NEURAL_MODEL_VERSION, train as trainNeuralModel, load as loadNeuralModel, evaluate as evaluateNeuralModel, generate as generateNeuralText, gradientCheck as checkNeuralGradients };
