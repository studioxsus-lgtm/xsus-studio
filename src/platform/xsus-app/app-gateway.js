/** Stateless, authenticated App gateway. No client-supplied identity or memory scope. */
export function createAppGateway({verifyUser,processRequest,retrieveKnowledge}={}){
 if([verifyUser,processRequest,retrieveKnowledge].some(fn=>typeof fn!=="function")) throw new TypeError("Gateway dependencies required.");
 const fail=(status,code)=>({status,body:{success:false,error:{code}}});
 const plain=v=>v!==null&&typeof v==="object"&&!Array.isArray(v)&&[Object.prototype,null].includes(Object.getPrototypeOf(v));
 const languages=new Set(["sq","en","fr","de","es","it","pt","nl","ar","zh","ja","ko","ru"]);
 return async function handle({authorization,body}={}){
  try{const user=await verifyUser(authorization);if(typeof user?.userId!=="string"||!user.userId) return fail(401,"UNAUTHORIZED");}
  catch{return fail(401,"UNAUTHORIZED");}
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
  try{
   const result=await execute();
   if(!plain(result)||typeof result.success!=="boolean") return fail(502,"INVALID_UPSTREAM_RESPONSE");
   if(!result.success) return fail(502,"UPSTREAM_FAILURE");
   return {status:200,body:result};
  }catch{return fail(503,"UPSTREAM_UNAVAILABLE");}
 };
}
