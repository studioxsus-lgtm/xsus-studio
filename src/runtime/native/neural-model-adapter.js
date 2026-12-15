import {createModelAdapter} from "../model-adapter.js";
import {loadNeuralModel,generateNeuralText,NEURAL_MODEL_VERSION} from "./neural-language-model.js";
export const NEURAL_MODEL_ID="xsus-native-neural-mlp-v1";
export function createNeuralModelAdapter({checkpoint,experimental=false}={}){
 if(experimental!==true)throw new Error("Experimental model requires explicit opt-in.");
 const model=loadNeuralModel(checkpoint);let closed=false;
 const adapter=createModelAdapter({
  id:NEURAL_MODEL_ID,modelId:NEURAL_MODEL_ID,type:"local",
  initialize:async()=>{if(closed)throw new Error("Model closed.");return {success:true}},
  generate:async request=>{
   if(closed)throw new Error("Model closed.");
   const result=generateNeuralText(model,{prompt:request.prompt,language:request.language,temperature:request.parameters?.temperature??0.8,maxTokens:Math.min(256,request.parameters?.maxOutputTokens??120),seed:42});
   if(!result.text.trim())throw new Error("Empty experimental continuation.");
   return {text:result.text,modelId:NEURAL_MODEL_ID,language:request.language,finishReason:result.finishReason,usage:result.usage,metadata:{experimental:true,productionReady:false,architecture:result.architecture,modelVersion:NEURAL_MODEL_VERSION}};
  },
  close:async()=>{closed=true;return {success:true}},
  getStatus:async()=>({available:!closed,experimental:true,productionReady:false})
 });
 return Object.freeze({...adapter,languages:Object.freeze(["sq","en","fr"]),capabilities:Object.freeze(["experimental-text-completion"])});
}
