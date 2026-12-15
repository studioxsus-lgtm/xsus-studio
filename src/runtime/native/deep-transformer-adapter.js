import {createModelAdapter} from "../model-adapter.js";
import {loadDeepTransformer,generateDeepTransformer} from "./deep-transformer.js";
export const DEEP_TRANSFORMER_ID="xsus-native-deep-transformer-v1";
export function createDeepTransformerAdapter({checkpoint,experimental=false}={}){
 if(experimental!==true)throw new Error("Explicit experimental opt-in required.");
 const model=loadDeepTransformer(checkpoint);let closed=false;
 const adapter=createModelAdapter({id:DEEP_TRANSFORMER_ID,modelId:DEEP_TRANSFORMER_ID,type:"local",initialize:async()=>{if(closed)throw new Error("Closed model");return {success:true}},generate:async request=>{if(closed)throw new Error("Closed model");const r=generateDeepTransformer(model,{prompt:request.prompt,language:request.language,temperature:request.parameters?.temperature??0.8,maxTokens:Math.min(256,request.parameters?.maxOutputTokens??120),seed:42});if(r.invalidUtf8Sequences||!r.text.trim())throw new Error("Invalid or empty experimental continuation.");return {text:r.text,modelId:DEEP_TRANSFORMER_ID,language:request.language,usage:r.usage,finishReason:r.finishReason,metadata:{experimental:true,productionReady:false,architecture:r.architecture}}},close:async()=>{closed=true;return {success:true}},getStatus:async()=>({available:!closed,experimental:true,productionReady:false})});
 return Object.freeze({...adapter,languages:Object.freeze(["sq","en","fr"]),capabilities:Object.freeze(["experimental-text-completion"])});
}
