/** Stateless, authenticated App gateway. No client-supplied identity or memory scope. */
export function createAppGateway({verifyUser,processRequest,retrieveKnowledge,rateLimit=60,windowMs=60000,maxUsers=10000,maxConcurrent=8,maxConcurrentPerUser=2,timeoutMs=12000,maxResponseBytes=262144,now=Date.now}={}){
 if([verifyUser,processRequest,retrieveKnowledge].some(fn=>typeof fn!=="function")) throw new TypeError("Gateway dependencies required.");
 if(![rateLimit,windowMs,maxUsers,maxConcurrent,maxConcurrentPerUser,timeoutMs,maxResponseBytes].every(n=>Number.isSafeInteger(n)&&n>0)||typeof now!=="function") throw new TypeError("Invalid rate limit configuration.");
 const buckets=new Map();
 const activeUsers=new Map();
 let active=0;
 const fail=(status,code)=>({status,body:{success:false,error:{code}}});
 const plain=v=>v!==null&&typeof v==="object"&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v));
 const languages=new Set(["sq","en","fr","de","es","it","pt","nl","ar","zh","ja","ko","ru"]);
 return async function handle({authorization,body}={}){
  let user;
  try{user=await verifyUser(authorization);if(typeof user?.userId!=="string"||!user.userId) return fail(401,"UNAUTHORIZED");}
  catch{return fail(401,"UNAUTHORIZED");}
  const time=now();
  let bucket=buckets.get(user.userId);
  if(!bucket||bucket.until<=time){
   if(buckets.size>=maxUsers){for(const [id,value] of buckets) if(value.until<=time) buckets.delete(id);}
   if(buckets.size>=maxUsers&&!buckets.has(user.userId)) return fail(429,"RATE_LIMITED");
   bucket={count:0,until:time+windowMs};buckets.set(user.userId,bucket);
  }
  if(bucket.count>=rateLimit) return fail(429,"RATE_LIMITED");
  bucket.count++;
  if(!plain(body)) return fail(400,"INVALID_REQUEST");
  let execute;
  if(body.operation==="intelligence.process"){
   if(Object.keys(body).some(k=>!["operation","input"].includes(k))) return fail(400,"INVALID_REQUEST");
   const input=body.input;
   if(!plain(input)||Object.keys(input).some(k=>!["query","language"].includes(k))||typeof input.query!=="string"||!input.query.trim()||input.query.length>8000||!languages.has(input.language??"en")) return fail(400,"INVALID_REQUEST");
   execute=()=>processRequest({query:input.query.trim(),language:input.language??"en"});
  }else if(body.operation==="knowledge.retrieve"){
   if(Object.keys(body).some(k=>!["operation","query","options"].includes(k))) return fail(400,"INVALID_REQUEST");
   const options=body.options??{};
   if(typeof body.query!=="string"||!body.query.trim()||body.query.length>8000||!plain(options)||Object.keys(options).some(k=>!["limit","language","includeRelated"].includes(k))||(options.language!==undefined&&!languages.has(options.language))||(options.includeRelated!==undefined&&typeof options.includeRelated!=="boolean")||!Number.isInteger(options.limit??5)||(options.limit??5)<1||(options.limit??5)>20) return fail(400,"INVALID_REQUEST");
   execute=()=>retrieveKnowledge(body.query.trim(),{limit:options.limit??5,...(options.language===undefined?{}:{language:options.language}),...(options.includeRelated===undefined?{}:{includeRelated:options.includeRelated})});
  }else return fail(400,"INVALID_OPERATION");
  const userActive=activeUsers.get(user.userId)??0;
  if(userActive>=maxConcurrentPerUser) return fail(429,"CONCURRENCY_LIMIT");
  if(active>=maxConcurrent) return fail(503,"GATEWAY_BUSY");
  active++;activeUsers.set(user.userId,userActive+1);
  let timer;
  const work=Promise.resolve().then(execute).finally(()=>{
   active--;const remaining=activeUsers.get(user.userId)-1;
   if(remaining===0) activeUsers.delete(user.userId);else activeUsers.set(user.userId,remaining);
  });
  const timeout=Symbol("timeout");
  try{
   const result=await Promise.race([work,new Promise(resolve=>{timer=setTimeout(()=>resolve(timeout),timeoutMs);})]);
   if(result===timeout) return fail(504,"UPSTREAM_TIMEOUT");
   if(!plain(result)||typeof result.success!=="boolean") return fail(502,"INVALID_UPSTREAM_RESPONSE");
   if(!result.success) return fail(502,"UPSTREAM_FAILURE");
   if(Buffer.byteLength(JSON.stringify(result),"utf8")>maxResponseBytes) return fail(502,"RESPONSE_TOO_LARGE");
   return {status:200,body:result};
  }catch{return fail(503,"UPSTREAM_UNAVAILABLE");}
  finally{clearTimeout(timer);}
 };
}
