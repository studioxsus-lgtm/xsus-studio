import {createAppGateway} from "./app-gateway.js";
import {createXsusAICoreAdapter} from "../../../apps/app/adapters/xsus-ai-core-adapter.js";
import {createAppCatalogHyperAdapter} from "../../../apps/app/adapters/hyper-xsus-core-adapter.js";

export function normalizeHyperRetrieval(value,limit){
 if(!value||value.source!=="hyper-xsus-core"||typeof value.version!=="string"||!Array.isArray(value.results)||value.count!==value.results.length||value.count>limit) throw new Error("Invalid Hyper retrieval response.");
 const results=value.results.map(item=>{
  if(!item||typeof item.id!=="string"||typeof item.title!=="string"||typeof item.content!=="string"||!Number.isFinite(item.score)||item.score<0||item.score>1) throw new Error("Invalid knowledge item.");
  return {id:item.id,title:item.title,content:item.content,score:item.score,language:typeof item.language==="string"?item.language:"en",matchedDirectly:item.matchedDirectly===true,...(typeof item.source==='string'&&item.source.startsWith('xsus-builtin-')?{source:item.source}: {})};
 });
 return {success:true,source:value.source,version:value.version,count:results.length,results};
}

export function normalizeAIResponse(value){
 if(!value||typeof value.success!=="boolean") return null;
 if(!value.success) return {success:false};
 const result={success:true};
 for(const key of ["answer","language","source","version","requestId","timestamp"]){
  if(typeof value[key]==="string") result[key]=value[key];
 }
 if(Number.isFinite(value.confidence)&&value.confidence>=0&&value.confidence<=1) result.confidence=value.confidence;
 if(typeof result.answer==="string"&&result.answer.length>64000) return null;
 return result;
}

/** Server-side composition. Does not mutate global Core configuration. */
export function createAppGatewayComposition({verifyUser,createAI=createXsusAICoreAdapter,createHyper=createAppCatalogHyperAdapter}={}){
 if(typeof verifyUser!=="function") throw new TypeError("Verified authentication required.");
 const ai=createAI();
 return createAppGateway({
  verifyUser,
  processRequest:async input=>normalizeAIResponse(await ai.processRequest(input)),
  async retrieveKnowledge(query,options){
   const hyper=createHyper();
   try{return normalizeHyperRetrieval(await hyper.retrieve(query,options),options.limit);}
   finally{hyper.close();}
  }
 });
}
