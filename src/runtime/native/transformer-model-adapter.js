import {createModelAdapter} from "../model-adapter.js";
import {loadTransformerModel,generateTransformerText,TRANSFORMER_MODEL_VERSION} from "./transformer-language-model.js";
export const TRANSFORMER_MODEL_ID="xsus-native-transformer-v1";
export function createTransformerModelAdapter({checkpoint,experimental=false}={}){
 if(experimental!==true)throw new Error("Experimental model requires explicit opt-in.");
 const model=loadTransformerModel(checkpoint);let closed=false;
 const adapter=createModelAdapter({
  id:TRANSFORMER_MODEL_ID,modelId:TRANSFORMER_MODEL_ID,type:"local",
  initialize:async()=>{if(closed)throw new Error("Model closed.");return {success:true}},
  generate:async request=>{
   if(closed)throw new Error("Model closed.");
   const r=generateTransformerText(model,{prompt:request.prompt,language:request.language,temperature:request.parameters?.temperature??0.8,maxTokens:Math.min(256,request.parameters?.maxOutputTokens??120),seed:42});
   if(!r.text.trim())throw new Error("Empty experimental continuation.");
   return {text:r.text,modelId:TRANSFORMER_MODEL_ID,language:request.language,finishReason:r.finishReason,usage:r.usage,metadata:{experimental:true,productionReady:false,architecture:r.architecture,modelVersion:TRANSFORMER_MODEL_VERSION}};
  },
  close:async()=>{closed=true;return {success:true}},
  getStatus:async()=>({available:!closed,experimental:true,productionReady:false})
 });
 return Object.freeze({...adapter,languages:Object.freeze(["sq","en","fr"]),capabilities:Object.freeze(["experimental-text-completion"])});
}
