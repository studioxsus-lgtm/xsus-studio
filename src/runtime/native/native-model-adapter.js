import {createModelAdapter} from "../model-adapter.js";
import {loadNativeModel,generateNativeText,NATIVE_MODEL_VERSION} from "./native-language-model.js";
export const NATIVE_MODEL_ID="xsus-native-ngram-v1";
export function createNativeModelAdapter({checkpoint,experimental=false}={}){
 if(experimental!==true)throw new Error("Experimental model requires explicit opt-in.");
 const model=loadNativeModel(checkpoint);let closed=false;
 const adapter=createModelAdapter({
  id:NATIVE_MODEL_ID,modelId:NATIVE_MODEL_ID,type:"local",
  initialize:async()=>{if(closed)throw new Error("Model closed.");return {success:true}},
  generate:async request=>{
   if(closed)throw new Error("Model closed.");
   const result=generateNativeText(model,{prompt:request.prompt,language:request.language,temperature:request.parameters?.temperature??0.8,maxTokens:Math.min(256,request.parameters?.maxOutputTokens??120),seed:1});
   if(!result.text.trim())throw new Error("No nonempty experimental continuation.");
   return {text:result.text,modelId:NATIVE_MODEL_ID,language:request.language,finishReason:result.finishReason,usage:result.usage,metadata:{experimental:true,architecture:result.architecture,modelVersion:NATIVE_MODEL_VERSION,productionReady:false}};
  },
  close:async()=>{closed=true;return {success:true}},
  getStatus:async()=>({available:!closed,experimental:true,productionReady:false})
 });
 return Object.freeze({...adapter,languages:Object.freeze(["sq","en","fr"]),capabilities:Object.freeze(["experimental-text-completion"])});
}
