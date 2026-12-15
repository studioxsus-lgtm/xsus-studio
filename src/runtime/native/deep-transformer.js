import {prepareDialogueDataset,formatDialoguePrompt} from "./conversation-dataset.js";
import {prepareInstructionDataset,formatInstructionPrompt} from "./instruction-dataset.js";
import {sha256Text,fingerprintTrainingRecords} from "./dataset-intelligence.js";
/** Independent native stacked causal decoder.
 * Full sequence masked self-attention; train all tensors using reverse-mode derivatives.
 * CPU experimental reference implementation, not a production chat model.
 */
import {loadBpeTokenizer,trainBpeTokenizer,validateTrainingCorpus} from "./bpe-tokenizer.js";
const VERSION="1.0.0",ARCH="stacked-causal-transformer-bpe",LANGS=["sq","en","fr"],BOS=0,EOS=1;
function check(ok,msg){if(!ok)throw new TypeError(msg)}
function rng(seed){let s=seed>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296}}
function seedOK(s){check(Number.isInteger(s)&&s>=0&&s<=0xffffffff,"Invalid seed")}
function config(V,{context=24,width=12,heads=3,ff=24,layers=2}={}){
 check(Number.isInteger(V)&&V>=5&&V<=512&&Number.isInteger(context)&&context>=2&&context<=64&&Number.isInteger(width)&&width>=4&&width<=32&&Number.isInteger(heads)&&heads>=1&&heads<=8&&width%heads===0&&Number.isInteger(ff)&&ff>=width&&ff<=64&&Number.isInteger(layers)&&layers>=2&&layers<=4,"Invalid stacked transformer dimensions");
 const d=width,sizes={E:V*d,P:context*d,L:3*d,gn:d,bn:d,U:d*V,u:V};
 for(let l=0;l<layers;l++)for(const [k,n] of Object.entries({g1:d,b1:d,Q:d*d,K:d*d,V:d*d,O:d*d,g2:d,b2:d,F:d*ff,f:ff,G:ff*d,g:d}))sizes[l+":"+k]=n;
 return {V,context,width,d,heads,headSize:d/heads,ff,layers,sizes,parameterCount:Object.values(sizes).reduce((a,b)=>a+b,0)};
}
function initialize(c,seed){const random=rng(seed),w={};for(const [key,n] of Object.entries(c.sizes)){const k=key.split(":").at(-1),a=new Float64Array(n);if(["gn","g1","g2"].includes(k))a.fill(1);else if(!["bn","b1","b2","f","g","u"].includes(k)){const scale=["E","P","L"].includes(k)?0.2:Math.sqrt(3/c.d);for(let i=0;i<n;i++)a[i]=(2*random()-1)*scale}w[key]=a}return w}
function zeros(c){return Object.fromEntries(Object.entries(c.sizes).map(([k,n])=>[k,new Float64Array(n)]))}
function blockWeights(w,l){return Object.fromEntries(["g1","b1","Q","K","V","O","g2","b2","F","f","G","g"].map(k=>[k,w[l+":"+k]]))}
function sequence(c,tokens,language){check(Array.isArray(tokens)&&tokens.length>=1&&tokens.length<=c.context&&tokens.every(i=>Number.isInteger(i)&&i>=0&&i<c.V)&&Number.isInteger(language)&&language>=0&&language<3,"Invalid sequence")}
function linear(x,w,n,b){const y=new Float64Array(n);for(let j=0;j<n;j++){let s=b?b[j]:0;for(let i=0;i<x.length;i++)s+=x[i]*w[i*n+j];y[j]=s}return y}

function linearBack(x,w,dy,dw,db){const dx=new Float64Array(x.length),n=dy.length;for(let j=0;j<n;j++){if(db)db[j]+=dy[j];for(let i=0;i<x.length;i++){dw[i*n+j]+=x[i]*dy[j];dx[i]+=w[i*n+j]*dy[j]}}return dx}

function plus(a,b){return Float64Array.from(a,(v,i)=>v+b[i])}

function ln(x,g,b){let m=0;for(const v of x)m+=v;m/=x.length;let v=0;for(const t of x)v+=(t-m)**2;const inv=1/Math.sqrt(v/x.length+1e-5),z=Float64Array.from(x,t=>(t-m)*inv);return {z,inv,y:Float64Array.from(z,(t,i)=>t*g[i]+b[i])}}

function lnBack(a,g,dy,dg,db){const d=dy.length,u=Float64Array.from(dy,(t,i)=>t*g[i]);let sum=0,dot=0;for(let i=0;i<d;i++){sum+=u[i];dot+=u[i]*a.z[i];dg[i]+=dy[i]*a.z[i];db[i]+=dy[i]}return Float64Array.from(u,(t,i)=>a.inv*(t-(sum+a.z[i]*dot)/d))}

function softmax(logits,start=0){const p=new Float64Array(logits.length);let max=-Infinity;for(let i=start;i<logits.length;i++)max=Math.max(max,logits[i]);let sum=0;for(let i=start;i<logits.length;i++){p[i]=Math.exp(logits[i]-max);sum+=p[i]}for(let i=start;i<logits.length;i++)p[i]/=sum;return p}


function blockForward(c,w,x){
 const {d,heads,headSize:r}=c,T=x.length,scale=1/Math.sqrt(r),n1=x.map(a=>ln(a,w.g1,w.b1)),qs=n1.map(a=>linear(a.y,w.Q,d)),ks=n1.map(a=>linear(a.y,w.K,d)),vs=n1.map(a=>linear(a.y,w.V,d));
 const a=[],attention=[],residual=[],n2=[],f=[],out=[];
 for(let t=0;t<T;t++){
  const z=new Float64Array(d),byHead=[];
  for(let h=0;h<heads;h++){const o=h*r,scores=new Float64Array(t+1);for(let j=0;j<=t;j++){let v=0;for(let k=o;k<o+r;k++)v+=qs[t][k]*ks[j][k];scores[j]=v*scale}const p=softmax(scores);byHead.push(p);for(let j=0;j<=t;j++)for(let k=o;k<o+r;k++)z[k]+=p[j]*vs[j][k]}
  a.push(z);attention.push(byHead);const res=plus(x[t],linear(z,w.O,d)),n=ln(res,w.g2,w.b2),hidden=Float64Array.from(linear(n.y,w.F,c.ff,w.f),Math.tanh);
  residual.push(res);n2.push(n);f.push(hidden);out.push(plus(res,linear(hidden,w.G,d,w.g)));
 }
 return {x,n1,qs,ks,vs,a,attention,residual,n2,f,out};
}
function blockBackward(c,w,s,dy,g){
 const {d,heads,headSize:r}=c,T=s.x.length,scale=1/Math.sqrt(r);
 const dq=Array.from({length:T},()=>new Float64Array(d)),dk=Array.from({length:T},()=>new Float64Array(d)),dv=Array.from({length:T},()=>new Float64Array(d)),dr=[];
 for(let t=0;t<T;t++){
  const df=linearBack(s.f[t],w.G,dy[t],g.G,g.g);for(let j=0;j<df.length;j++)df[j]*=1-s.f[t][j]**2;
  const res=plus(dy[t],lnBack(s.n2[t],w.g2,linearBack(s.n2[t].y,w.F,df,g.F,g.f),g.g2,g.b2));dr.push(res);
  const da=linearBack(s.a[t],w.O,res,g.O);
  for(let h=0;h<heads;h++){
   const o=h*r,p=s.attention[t][h],dp=new Float64Array(t+1);let avg=0;
   for(let j=0;j<=t;j++){for(let k=o;k<o+r;k++){dp[j]+=da[k]*s.vs[j][k];dv[j][k]+=p[j]*da[k]}avg+=p[j]*dp[j]}
   for(let j=0;j<=t;j++){const ds=p[j]*(dp[j]-avg)*scale;for(let k=o;k<o+r;k++){dq[t][k]+=ds*s.ks[j][k];dk[j][k]+=ds*s.qs[t][k]}}
  }
 }
 return s.x.map((_,t)=>{
  const n=s.n1[t].y,du=plus(plus(linearBack(n,w.Q,dq[t],g.Q),linearBack(n,w.K,dk[t],g.K)),linearBack(n,w.V,dv[t],g.V));
  return plus(dr[t],lnBack(s.n1[t],w.g1,du,g.g1,g.b1));
 });
}
function forward(c,w,tokens,language){
 sequence(c,tokens,language);const d=c.d;
 let x=tokens.map((id,t)=>Float64Array.from({length:d},(_,j)=>w.E[id*d+j]+w.P[t*d+j]+w.L[language*d+j]));
 const blocks=[];
 for(let l=0;l<c.layers;l++){const b=blockForward(c,blockWeights(w,l),x);blocks.push(b);x=b.out}
 const norms=x.map(a=>ln(a,w.gn,w.bn)),p=norms.map(n=>softmax(linear(n.y,w.U,c.V,w.u),1));
 return {blocks,norms,p};
}
function loss(c,w,e){const s=forward(c,w,e.tokens,e.language);let sum=0;for(let t=0;t<e.targets.length;t++)sum-=Math.log(Math.max(s.p[t][e.targets[t]],1e-300));return sum}
function backward(c,w,e,g){
 const s=forward(c,w,e.tokens,e.language);let total=0;
 let dy=s.p.map((p,t)=>{if(e.mask&&!e.mask[t])return new Float64Array(c.d);total-=Math.log(Math.max(p[e.targets[t]],1e-300));p[e.targets[t]]-=1;return lnBack(s.norms[t],w.gn,linearBack(s.norms[t].y,w.U,p,g.U,g.u),g.gn,g.bn)});
 for(let l=c.layers-1;l>=0;l--)dy=blockBackward(c,blockWeights(w,l),s.blocks[l],dy,blockWeights(g,l));
 for(let t=0;t<e.tokens.length;t++)for(let j=0;j<c.d;j++){g.E[e.tokens[t]*c.d+j]+=dy[t][j];g.P[t*c.d+j]+=dy[t][j];g.L[e.language*c.d+j]+=dy[t][j]}
 return total;
}
function makeRows(data,tokenizer,c){
 const rows=[];
 for(const a of data){
  const ids=tokenizer.encode(a.text),input=[BOS,...ids],targets=[...ids,EOS],language=LANGS.indexOf(a.language);
  // Disjoint causal windows: no document crossing, no dropped target.
  for(let i=0;i<input.length;i+=c.context)rows.push({tokens:input.slice(i,i+c.context),targets:targets.slice(i,i+c.context),language});
 }
 return rows;
}
function measure(c,w,rows){const by={};let sum=0,tokens=0;
 for(const e of rows){const n=e.targets.length,l=loss(c,w,e),key=LANGS[e.language],r=by[key]??={tokens:0,loss:0};sum+=l;tokens+=n;r.tokens+=n;r.loss+=l}
 const metric=(n,l)=>({tokens:n,crossEntropy:l/n,perplexity:Math.exp(l/n)});
 return {...metric(tokens,sum),languages:Object.fromEntries(Object.entries(by).map(([l,s])=>[l,metric(s.tokens,s.loss)]))};
}
function train(input,{context=24,width=12,heads=3,ff=24,layers=2,epochs=8,batchSize=8,learningRate=0.005,seed=42,tokenizerCheckpoint=null}={}){
 const data=validateTrainingCorpus(input,true);seedOK(seed);
 check(Number.isInteger(epochs)&&epochs>=1&&epochs<=80&&Number.isInteger(batchSize)&&batchSize>=1&&batchSize<=32&&Number.isFinite(learningRate)&&learningRate>0&&learningRate<=0.05,"Invalid training options");
 const tokenizer=loadBpeTokenizer(tokenizerCheckpoint??trainBpeTokenizer(data)),c=config(tokenizer.checkpoint.vocabSize,{context,width,heads,ff,layers}),rows=makeRows(data,tokenizer,c),tokens=rows.reduce((n,r)=>n+r.targets.length,0);
 check(tokens*epochs*(c.parameterCount+c.layers*c.context*c.d*2)<=8e8,"Training compute budget exceeded");
 const w=initialize(c,seed),m=zeros(c),v=zeros(c),random=rng(seed^0x9e3779b9),order=rows.map((_,i)=>i),initial=measure(c,w,rows),curve=[];let step=0;
 for(let epoch=0;epoch<epochs;epoch++){
  for(let i=order.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
  for(let i=0;i<rows.length;i+=batchSize){
   const g=zeros(c),end=Math.min(i+batchSize,rows.length);let n=0;
   for(let j=i;j<end;j++){const e=rows[order[j]];backward(c,w,e,g);n+=e.targets.length}
   let norm=0;for(const a of Object.values(g))for(const x of a)norm+=(x/n)**2;
   check(Number.isFinite(norm),"Nonfinite gradient");
   const scale=Math.min(1,5/(Math.sqrt(norm)||1));step++;const b1=1-0.9**step,b2=1-0.999**step;
   for(const k of Object.keys(w))for(let j=0;j<w[k].length;j++){const a=g[k][j]*scale/n;m[k][j]=0.9*m[k][j]+0.1*a;v[k][j]=0.999*v[k][j]+0.001*a*a;w[k][j]-=learningRate*(m[k][j]/b1)/(Math.sqrt(v[k][j]/b2)+1e-8)}
  }
  const score=measure(c,w,rows);check(Number.isFinite(score.crossEntropy),"Training diverged");curve.push(score.crossEntropy);
 }
 return {version:VERSION,architecture:ARCH,experimental:true,productionReady:false,tokenizer:tokenizer.checkpoint,dimensions:{context,width,heads,ff,layers},weights:Object.fromEntries(Object.entries(w).map(([k,a])=>[k,Array.from(a)])),training:{documents:data.length,tokens,windows:rows.length,epochs,batchSize,learningRate,seed,optimizer:"adam",steps:step,parameters:c.parameterCount,initialCrossEntropy:initial.crossEntropy,finalCrossEntropy:curve.at(-1),lossCurve:curve}};
}
function load(cp){
 check(cp&&cp.version===VERSION&&cp.architecture===ARCH&&cp.experimental===true&&cp.productionReady===false&&cp.dimensions,"Invalid stacked checkpoint");
 const tokenizer=loadBpeTokenizer(cp.tokenizer),c=config(tokenizer.checkpoint.vocabSize,cp.dimensions),t=cp.training;
 check(cp.weights&&Object.keys(cp.weights).length===Object.keys(c.sizes).length,"Invalid tensors");
 const w={};for(const [k,n] of Object.entries(c.sizes)){const a=cp.weights[k];check(Array.isArray(a)&&a.length===n&&a.every(x=>Number.isFinite(x)&&Math.abs(x)<=100),"Invalid tensor "+k);w[k]=Float64Array.from(a)}
 check(t&&t.optimizer==="adam"&&t.parameters===c.parameterCount&&Number.isInteger(t.documents)&&t.documents>=3&&t.documents<=1000&&Number.isInteger(t.tokens)&&t.tokens>=t.documents&&t.tokens<=401000&&Number.isInteger(t.windows)&&t.windows>=t.documents&&t.windows<=t.tokens&&t.tokens<=t.windows*c.context&&Number.isInteger(t.epochs)&&t.epochs>=1&&t.epochs<=80&&Number.isInteger(t.batchSize)&&t.batchSize>=1&&t.batchSize<=32&&Number.isFinite(t.learningRate)&&t.learningRate>0&&t.learningRate<=0.05&&t.steps===Math.ceil(t.windows/t.batchSize)*t.epochs&&Number.isFinite(t.initialCrossEntropy)&&t.initialCrossEntropy>=0&&Array.isArray(t.lossCurve)&&t.lossCurve.length===t.epochs&&t.lossCurve.every(n=>Number.isFinite(n)&&n>=0)&&t.finalCrossEntropy===t.lossCurve.at(-1),"Invalid training manifest");seedOK(t.seed);
 return {c,w,tokenizer,training:{...t,lossCurve:t.lossCurve.slice()}};
}
function evaluate(model,input,{untrained=false}={}){
 const data=validateTrainingCorpus(input),rows=makeRows(data,model.tokenizer,model.c),bytes=data.reduce((n,d)=>n+model.tokenizer.byteLength(d.text),0),m=measure(model.c,untrained?initialize(model.c,model.training.seed):model.w,rows);
 return {...m,bytes,bitsPerByte:m.crossEntropy*m.tokens/(Math.LN2*bytes),evaluationMode:"disjoint-causal-windows"};
}
function predict(model,{tokens,language}={}){
 check(LANGS.includes(language),"Invalid language");const s=forward(model.c,model.w,tokens,LANGS.indexOf(language));
 return {probabilities:s.p.map(a=>Array.from(a)),attention:s.blocks.map(b=>b.attention.map(a=>a.map(p=>Array.from(p))))};
}
function generate(model,{prompt="",language,seed=42,maxTokens=120,temperature=0.8}={}){
 check(typeof prompt==="string"&&prompt.length<=4000&&LANGS.includes(language),"Invalid prompt or language");seedOK(seed);check(Number.isInteger(maxTokens)&&maxTokens>=1&&maxTokens<=256&&Number.isFinite(temperature)&&temperature>=0&&temperature<=2,"Invalid inference options");
 const {c,w,tokenizer}=model,input=tokenizer.encode(prompt),history=[BOS,...input],random=rng(seed),out=[];let finishReason="length";
 for(let i=0;i<maxTokens;i++){
  // Reset the position index at the same boundaries as training.
  const start=Math.floor((history.length-1)/c.context)*c.context,window=history.slice(start),p=forward(c,w,window,LANGS.indexOf(language)).p.at(-1);p[2]=0;let token=EOS;
  if(!temperature){for(let j=3;j<p.length;j++)if(p[j]>p[token])token=j}
  else{let max=0;for(let j=1;j<p.length;j++)max=Math.max(max,p[j]);let sum=0;for(let j=1;j<p.length;j++){p[j]=p[j]>0?Math.exp(Math.log(p[j]/max)/temperature):0;sum+=p[j]}let draw=random()*sum;for(let j=1;j<p.length;j++){if(!p[j])continue;draw-=p[j];if(draw<0){token=j;break}}}
  if(token===EOS){finishReason="stop";break}out.push(token);history.push(token);
 }
 const decoded=tokenizer.decode(out,{strict:false});
 return {text:decoded.text,invalidUtf8Sequences:decoded.invalid,finishReason,usage:{inputTokens:input.length,outputTokens:out.length,totalTokens:input.length+out.length},experimental:true,architecture:ARCH};
}
function gradientCheck(){
 const c=config(5,{context:3,width:4,heads:2,ff:4,layers:2}),w=initialize(c,7),e={tokens:[BOS,3,4],targets:[3,4,EOS],language:0},g=zeros(c);backward(c,w,e,g);
 let checked=0,maxError=0;const eps=1e-5,byTensor={};
 for(const k of Object.keys(w)){let tensorError=0;for(let i=0;i<w[k].length;i++){const old=w[k][i];w[k][i]=old+eps;const p=loss(c,w,e);w[k][i]=old-eps;const m=loss(c,w,e);w[k][i]=old;const err=Math.abs((p-m)/(2*eps)-g[k][i]);tensorError=Math.max(tensorError,err);maxError=Math.max(maxError,err);checked++}byTensor[k]=tensorError}
 return {checked,maxError,byTensor};
}
export { VERSION as DEEP_TRANSFORMER_VERSION, train as trainDeepTransformer, load as loadDeepTransformer, evaluate as evaluateDeepTransformer, predict as predictDeepTransformer, generate as generateDeepTransformer, gradientCheck as checkDeepTransformerGradients };


/** Epoch-boundary resumable training. Adam state, plan and dataset identity are preserved.
 * A fresh deterministic shuffle for each absolute epoch makes interruption reproducible.
 * Legacy trainDeepTransformer remains unchanged.
 */
const PROGRESSIVE_VERSION="1.0.0";
function progressivePlan(input={}){
 check(input&&typeof input==="object"&&!Array.isArray(input),"Invalid plan");
 const p={context:24,width:12,heads:3,ff:24,layers:2,epochs:12,batchSize:8,learningRate:0.005,seed:42,...input};
 check(Object.keys(p).length===9,"Unknown training plan field");seedOK(p.seed);
 check(Number.isInteger(p.epochs)&&p.epochs>=1&&p.epochs<=80&&Number.isInteger(p.batchSize)&&p.batchSize>=1&&p.batchSize<=32&&Number.isFinite(p.learningRate)&&p.learningRate>0&&p.learningRate<=0.05,"Invalid plan");
 return {context:p.context,width:p.width,heads:p.heads,ff:p.ff,layers:p.layers,epochs:p.epochs,batchSize:p.batchSize,learningRate:p.learningRate,seed:p.seed};
}
function serializeTensors(w){return Object.fromEntries(Object.entries(w).map(([k,a])=>[k,Array.from(a)]))}
function restoreOptimizer(c,obj,nonnegative){
 check(obj&&typeof obj==="object"&&Object.keys(obj).length===Object.keys(c.sizes).length,"Invalid optimizer tensor set");
 const out={};for(const [k,n] of Object.entries(c.sizes)){const a=obj[k];check(Array.isArray(a)&&a.length===n&&a.every(x=>Number.isFinite(x)&&Math.abs(x)<=1e12&&(!nonnegative||x>=0)),"Invalid optimizer tensor "+k);out[k]=Float64Array.from(a)}return out;
}
function trainProgressive(input,{plan,epochsToRun=1,resume=null}={}){
 const data=validateTrainingCorpus(input,true),trainingSha256=fingerprintTrainingRecords(data),p=progressivePlan(plan??resume?.plan??{});
 check(Number.isInteger(epochsToRun)&&epochsToRun>=1&&epochsToRun<=80,"Invalid epoch increment");
 if(resume)check(resume.version===PROGRESSIVE_VERSION&&resume.trainingSha256===trainingSha256&&JSON.stringify(progressivePlan(resume.plan))===JSON.stringify(p)&&resume.checkpoint&&resume.optimizer,"Incompatible resume state");
 // Tokenizer is trained exclusively from this corpus, even when resuming.
 const tokenizer=loadBpeTokenizer(trainBpeTokenizer(data)),tokenizerSha256=sha256Text(JSON.stringify(tokenizer.checkpoint)),c=config(tokenizer.checkpoint.vocabSize,p),rows=makeRows(data,tokenizer,c),tokens=rows.reduce((n,r)=>n+r.targets.length,0);
 check(tokens*p.epochs*(c.parameterCount+c.layers*c.context*c.d*2)<=8e8,"Training compute budget exceeded");
 let w,m,v,curve,initial,step=0,completed=0;
 if(resume){
  check(resume.tokenizerSha256===tokenizerSha256&&sha256Text(JSON.stringify(resume.checkpoint.tokenizer))===tokenizerSha256,"Tokenizer changed");
  const loaded=load(resume.checkpoint),t=loaded.training;completed=t.epochs;
  check(JSON.stringify(resume.checkpoint.dimensions)===JSON.stringify({context:p.context,width:p.width,heads:p.heads,ff:p.ff,layers:p.layers})&&t.seed===p.seed&&t.learningRate===p.learningRate&&t.batchSize===p.batchSize&&t.documents===data.length&&t.tokens===tokens&&t.windows===rows.length&&completed<=p.epochs,"Resume model/plan mismatch");
  check(resume.completedEpochs===completed&&resume.optimizer.step===t.steps,"Resume step mismatch");
  w=loaded.w;m=restoreOptimizer(c,resume.optimizer.first,false);v=restoreOptimizer(c,resume.optimizer.second,true);curve=t.lossCurve.slice();initial=t.initialCrossEntropy;step=t.steps;
 }else{w=initialize(c,p.seed);m=zeros(c);v=zeros(c);curve=[];initial=measure(c,w,rows).crossEntropy}
 check(completed<p.epochs,"Training plan already completed");
 const stop=Math.min(p.epochs,completed+epochsToRun);
 for(let epoch=completed;epoch<stop;epoch++){
  const order=rows.map((_,i)=>i),random=rng((p.seed^Math.imul(epoch+1,0x9e3779b9))>>>0);
  for(let i=order.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
  for(let i=0;i<rows.length;i+=p.batchSize){
   const g=zeros(c),end=Math.min(i+p.batchSize,rows.length);let n=0;
   for(let j=i;j<end;j++){const e=rows[order[j]];backward(c,w,e,g);n+=e.targets.length}
   let norm=0;for(const a of Object.values(g))for(const x of a)norm+=(x/n)**2;
   check(Number.isFinite(norm),"Nonfinite gradient");
   const scale=Math.min(1,5/(Math.sqrt(norm)||1));step++;const b1=1-0.9**step,b2=1-0.999**step;
   for(const k of Object.keys(w))for(let j=0;j<w[k].length;j++){const a=g[k][j]*scale/n;m[k][j]=0.9*m[k][j]+0.1*a;v[k][j]=0.999*v[k][j]+0.001*a*a;w[k][j]-=p.learningRate*(m[k][j]/b1)/(Math.sqrt(v[k][j]/b2)+1e-8)}
  }
  const score=measure(c,w,rows);check(Number.isFinite(score.crossEntropy),"Training diverged");curve.push(score.crossEntropy);
 }
 const checkpoint={version:VERSION,architecture:ARCH,experimental:true,productionReady:false,tokenizer:tokenizer.checkpoint,dimensions:{context:p.context,width:p.width,heads:p.heads,ff:p.ff,layers:p.layers},weights:serializeTensors(w),training:{documents:data.length,tokens,windows:rows.length,epochs:stop,batchSize:p.batchSize,learningRate:p.learningRate,seed:p.seed,optimizer:"adam",steps:step,parameters:c.parameterCount,initialCrossEntropy:initial,finalCrossEntropy:curve.at(-1),lossCurve:curve}};
 // Validate the actual generated state before returning it.
 load(checkpoint);
 return {version:PROGRESSIVE_VERSION,trainingSha256,tokenizerSha256,plan:p,completedEpochs:stop,checkpoint,optimizer:{step,first:serializeTensors(m),second:serializeTensors(v)},complete:stop===p.epochs};
}
export {PROGRESSIVE_VERSION as PROGRESSIVE_TRAINING_VERSION,trainProgressive as trainProgressiveDeepTransformer};


/** Supervised answer-only fine tuning. Separate checkpoint, no public activation. */
const INSTRUCTION_TUNING_VERSION="1.0.0";
function instructionRows(records,model){
 const rows=[];
 for(const a of records){
  const prefix=[BOS,...model.tokenizer.encode(formatInstructionPrompt(a.instruction))],answer=model.tokenizer.encode(" "+a.answer),all=[...prefix,...answer],target=[...all.slice(1),EOS],language=LANGS.indexOf(a.language),first=prefix.length-1,C=model.c.context;
  // Group up to half a context of scored answer positions; overlap preceding context.
  // Each answer token and EOS is scored once. Prompt positions never contribute direct loss.
  for(let t=first;t<all.length;){
   const end=Math.min(all.length,t+Math.max(1,Math.floor(C/2))),start=Math.max(0,end-C);
   const tokens=all.slice(start,end),targets=target.slice(start,end),mask=tokens.map((_,i)=>start+i>=t);
   rows.push({tokens,targets,mask,language});t=end;
  }
 }
 return rows;
}
function instructionMeasure(c,w,rows){
 const by={};let sum=0,n=0;
 for(const e of rows){const ps=forward(c,w,e.tokens,e.language).p,key=LANGS[e.language],r=by[key]??={tokens:0,loss:0};for(let t=0;t<ps.length;t++)if(e.mask[t]){const l=-Math.log(Math.max(ps[t][e.targets[t]],1e-300));sum+=l;n++;r.tokens++;r.loss+=l}}
 const metric=(n,l)=>({answerTokens:n,crossEntropy:l/n,perplexity:Math.exp(l/n)});
 return {...metric(n,sum),languages:Object.fromEntries(Object.entries(by).map(([l,s])=>[l,metric(s.tokens,s.loss)]))};
}
function fineTuneInstructions(base,dataset,{epochs=8,batchSize=8,learningRate=0.003,seed=123}={}){
 const data=prepareInstructionDataset(dataset),model=load(base),{c,w}=model;
 seedOK(seed);check(Number.isInteger(epochs)&&epochs>=1&&epochs<=30&&Number.isInteger(batchSize)&&batchSize>=1&&batchSize<=32&&Number.isFinite(learningRate)&&learningRate>0&&learningRate<=0.01,"Invalid tuning plan");
 const rows=instructionRows(data.training,model);check(rows.reduce((n,r)=>n+r.tokens.length,0)*epochs*c.parameterCount<=8e8,"Instruction compute budget exceeded");
 const initial=instructionMeasure(c,w,rows),initialEval=instructionMeasure(c,w,instructionRows(data.evaluation,model)),m=zeros(c),v=zeros(c),curve=[];let step=0;
 for(let epoch=0;epoch<epochs;epoch++){
  const order=rows.map((_,i)=>i),random=rng((seed^Math.imul(epoch+1,0x9e3779b9))>>>0);
  for(let i=order.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
  for(let i=0;i<rows.length;i+=batchSize){
   const g=zeros(c),end=Math.min(i+batchSize,rows.length);let n=0;
   for(let j=i;j<end;j++){const row=rows[order[j]];backward(c,w,row,g);n+=row.mask.filter(Boolean).length}
   let norm=0;for(const a of Object.values(g))for(const x of a)norm+=(x/n)**2;check(Number.isFinite(norm),"Nonfinite gradient");
   const scale=Math.min(1,5/(Math.sqrt(norm)||1));step++;const b1=1-0.9**step,b2=1-0.999**step;
   for(const k of Object.keys(w))for(let j=0;j<w[k].length;j++){const a=g[k][j]*scale/n;m[k][j]=0.9*m[k][j]+0.1*a;v[k][j]=0.999*v[k][j]+0.001*a*a;w[k][j]-=learningRate*(m[k][j]/b1)/(Math.sqrt(v[k][j]/b2)+1e-8)}
  }
  const score=instructionMeasure(c,w,rows).crossEntropy;check(Number.isFinite(score),"Instruction training diverged");curve.push(score);
 }
 const checkpoint={...base,weights:serializeTensors(w),instructionTuning:{version:INSTRUCTION_TUNING_VERSION,objective:"answer-only-overlapping-causal-chunks",baseSha256:sha256Text(JSON.stringify(base)),datasetSha256:data.manifest.sha256,records:data.training.length,answerTokens:initial.answerTokens,windows:rows.length,epochs,batchSize,learningRate,seed,steps:step,optimizer:"adam",initialCrossEntropy:initial.crossEntropy,finalCrossEntropy:curve.at(-1),lossCurve:curve}};
 load(checkpoint);
 const evaluation=instructionMeasure(c,w,instructionRows(data.evaluation,model));
 return {checkpoint,report:{experimental:true,productionReady:false,dataset:data.manifest,training:checkpoint.instructionTuning,baselineEvaluation:initialEval,evaluation}};
}
function evaluateInstructions(checkpoint,dataset){
 const model=load(checkpoint),data=prepareInstructionDataset(dataset);return instructionMeasure(model.c,model.w,instructionRows(data.evaluation,model));
}
function checkInstructionMaskGradients(){
 const c=config(5,{context:3,width:4,heads:2,ff:4,layers:2}),w=initialize(c,7),e={tokens:[BOS,3,4],targets:[3,4,EOS],mask:[false,true,true],language:0},g=zeros(c);backward(c,w,e,g);
 let checked=0,maxError=0;const eps=1e-5,score=()=>{const p=forward(c,w,e.tokens,e.language).p;return -Math.log(p[1][4])-Math.log(p[2][EOS])};
 for(const k of Object.keys(w))for(let i=0;i<w[k].length;i++){const old=w[k][i];w[k][i]=old+eps;const p=score();w[k][i]=old-eps;const m=score();w[k][i]=old;maxError=Math.max(maxError,Math.abs((p-m)/(2*eps)-g[k][i]));checked++}
 return {checked,maxError};
}
export {INSTRUCTION_TUNING_VERSION,fineTuneInstructions,evaluateInstructions,checkInstructionMaskGradients};


/** Paired multi-turn supervised tuning and contextual counterfactual evaluation. */
const CONVERSATION_TUNING_VERSION="1.0.0";
function dialogueRows(records,model){
 const rows=[];
 for(const a of records){
  const prefix=[BOS,...model.tokenizer.encode(formatDialoguePrompt(a.history,a.question))],answer=model.tokenizer.encode(" "+a.answer),all=[...prefix,...answer],target=[...all.slice(1),EOS],language=LANGS.indexOf(a.language),first=prefix.length-1,C=model.c.context;
  // Exactly one loss contribution per answer token and EOS; history is causal context only.
  for(let t=first;t<all.length;){
   const end=Math.min(all.length,t+Math.max(1,Math.floor(C/2))),start=Math.max(0,end-C);
   const tokens=all.slice(start,end),targets=target.slice(start,end),mask=tokens.map((_,i)=>start+i>=t);
   rows.push({tokens,targets,mask,language});t=end;
  }
 }
 return rows;
}
function dialogueSlidingScore(record,model){
 const prefix=[BOS,...model.tokenizer.encode(formatDialoguePrompt(record.history,record.question))],answer=model.tokenizer.encode(" "+record.answer),all=[...prefix,...answer],targets=[...answer,EOS];
 let sum=0;
 for(let i=0;i<targets.length;i++){const t=prefix.length-1+i,window=all.slice(Math.max(0,t-model.c.context+1),t+1),p=forward(model.c,model.w,window,LANGS.indexOf(record.language)).p.at(-1);sum-=Math.log(Math.max(p[targets[i]],1e-300))}
 return {tokens:targets.length,loss:sum/targets.length};
}
function evaluateDialogueContext(checkpoint,dataset){
 const model=load(checkpoint),data=prepareDialogueDataset(dataset),groups=new Map();
 for(const r of data.evaluation){const a=groups.get(r.group)??[];a.push(r);groups.set(r.group,a)}
 const results=[],byLanguage={};let correct=0,ties=0,margin=0,visible=0,correctLoss=0,wrongLoss=0;
 for(const pair of groups.values())for(let i=0;i<2;i++){
  const r=pair[i],other=pair[1-i],wrong={...r,history:other.history};
  const correctPrefix=[BOS,...model.tokenizer.encode(formatDialoguePrompt(r.history,r.question))].slice(-model.c.context),wrongPrefix=[BOS,...model.tokenizer.encode(formatDialoguePrompt(wrong.history,wrong.question))].slice(-model.c.context),contextVisible=JSON.stringify(correctPrefix)!==JSON.stringify(wrongPrefix);
  const a=dialogueSlidingScore(r,model),b=dialogueSlidingScore(wrong,model),difference=b.loss-a.loss,win=difference>1e-9,tie=Math.abs(difference)<=1e-9;
  const s=byLanguage[r.language]??={records:0,preferredCorrectHistory:0,ties:0,distinguishingContextVisible:0,marginSum:0};
  s.records++;s.preferredCorrectHistory+=Number(win);s.ties+=Number(tie);s.distinguishingContextVisible+=Number(contextVisible);s.marginSum+=difference;
  correct+=Number(win);ties+=Number(tie);visible+=Number(contextVisible);margin+=difference;correctLoss+=a.loss;wrongLoss+=b.loss;
  results.push({id:r.id,language:r.language,correctHistoryLoss:a.loss,swappedHistoryLoss:b.loss,margin:difference,preferredCorrectHistory:win,tie,distinguishingContextVisible:contextVisible});
 }
 const n=results.length;
 return {records:n,pairedGroups:groups.size,preferredCorrectHistory:correct,ties,distinguishingContextVisible:visible,meanCorrectHistoryLoss:correctLoss/n,meanSwappedHistoryLoss:wrongLoss/n,meanContextMargin:margin/n,languages:Object.fromEntries(Object.entries(byLanguage).map(([l,s])=>[l,{...s,meanContextMargin:s.marginSum/s.records}])),results,metric:"same-answer-loss-correct-vs-swapped-history",fluencyVerified:false,factualAccuracyVerified:false,productionReady:false};
}
function fineTuneDialogues(base,dataset,{epochs=6,batchSize=8,learningRate=0.003,seed=321}={}){
 const data=prepareDialogueDataset(dataset),model=load(base),{c,w}=model;
 seedOK(seed);check(base.instructionTuning?.version==="1.0.0"&&Number.isInteger(epochs)&&epochs>=1&&epochs<=30&&Number.isInteger(batchSize)&&batchSize>=1&&batchSize<=32&&Number.isFinite(learningRate)&&learningRate>0&&learningRate<=0.01,"Invalid dialogue tuning plan");
 const rows=dialogueRows(data.training,model);check(rows.reduce((n,r)=>n+r.tokens.length,0)*epochs*c.parameterCount<=4e8,"Dialogue compute budget exceeded");
 const initial=instructionMeasure(c,w,rows),initialEval=instructionMeasure(c,w,dialogueRows(data.evaluation,model)),m=zeros(c),v=zeros(c),curve=[];let step=0;
 for(let epoch=0;epoch<epochs;epoch++){
  const order=rows.map((_,i)=>i),random=rng((seed^Math.imul(epoch+1,0x9e3779b9))>>>0);
  for(let i=order.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]]}
  for(let i=0;i<rows.length;i+=batchSize){
   const g=zeros(c),end=Math.min(i+batchSize,rows.length);let n=0;
   for(let j=i;j<end;j++){const row=rows[order[j]];backward(c,w,row,g);n+=row.mask.filter(Boolean).length}
   let norm=0;for(const a of Object.values(g))for(const x of a)norm+=(x/n)**2;check(Number.isFinite(norm),"Nonfinite gradient");
   const scale=Math.min(1,5/(Math.sqrt(norm)||1));step++;const b1=1-0.9**step,b2=1-0.999**step;
   for(const k of Object.keys(w))for(let j=0;j<w[k].length;j++){const a=g[k][j]*scale/n;m[k][j]=0.9*m[k][j]+0.1*a;v[k][j]=0.999*v[k][j]+0.001*a*a;w[k][j]-=learningRate*(m[k][j]/b1)/(Math.sqrt(v[k][j]/b2)+1e-8)}
  }
  const score=instructionMeasure(c,w,rows).crossEntropy;check(Number.isFinite(score),"Dialogue training diverged");curve.push(score);
 }
 const checkpoint={...base,weights:serializeTensors(w),conversationTuning:{version:CONVERSATION_TUNING_VERSION,objective:"final-answer-only-multi-turn",baseSha256:sha256Text(JSON.stringify(base)),datasetSha256:data.manifest.sha256,records:data.training.length,answerTokens:initial.answerTokens,windows:rows.length,epochs,batchSize,learningRate,seed,steps:step,optimizer:"adam",initialCrossEntropy:initial.crossEntropy,finalCrossEntropy:curve.at(-1),lossCurve:curve}};
 load(checkpoint);
 const evaluation=instructionMeasure(c,w,dialogueRows(data.evaluation,model));
 return {checkpoint,report:{experimental:true,productionReady:false,dataset:data.manifest,training:checkpoint.conversationTuning,baselineEvaluation:initialEval,evaluation}};
}
export {CONVERSATION_TUNING_VERSION,fineTuneDialogues,evaluateDialogueContext};
