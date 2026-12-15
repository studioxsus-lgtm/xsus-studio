import {createModelAdapter} from "../model-adapter.js";
import {loadTransformerModel,generateTransformerText} from "./transformer-language-model.js";
export const BPE_TRANSFORMER_ID="xsus-native-bpe-transformer-v1";
export function createBpeTransformerAdapter({checkpoint,experimental=false}={}){
 if(experimental!==true||!checkpoint?.tokenizer)throw new Error("BPE transformer requires explicit experimental opt-in and tokenizer.");
 const model=loadTransformerModel(checkpoint);let closed=false;
 const adapter=createModelAdapter({id:BPE_TRANSFORMER_ID,modelId:BPE_TRANSFORMER_ID,type:"local",
 initialize:async()=>{if(closed)throw new Error("Closed model");return {success:true}},
 generate:async request=>{if(closed)throw new Error("Closed model");const r=generateTransformerText(model,{prompt:request.prompt,language:request.language,temperature:request.parameters?.temperature??0.8,maxTokens:Math.min(256,request.parameters?.maxOutputTokens??120),seed:42});
 if(r.invalidUtf8Sequences||!r.text.trim())throw new Error("Invalid or empty experimental continuation.");
 return {text:r.text,modelId:BPE_TRANSFORMER_ID,language:request.language,usage:r.usage,finishReason:r.finishReason,metadata:{experimental:true,productionReady:false,tokenization:"byte-bpe",architecture:r.architecture}}},close:async()=>{closed=true;return {success:true}},getStatus:async()=>({available:!closed,experimental:true,productionReady:false})});
 return Object.freeze({...adapter,languages:Object.freeze(["sq","en","fr"]),capabilities:Object.freeze(["experimental-text-completion"])});
}
