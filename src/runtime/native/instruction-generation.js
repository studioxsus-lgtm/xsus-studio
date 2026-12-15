import {formatInstructionPrompt} from "./instruction-dataset.js";
import {loadDeepTransformer} from "./deep-transformer.js";
import {generateControlledText} from "./generative-intelligence.js";
export const INSTRUCTION_MODEL_ID="xsus-native-instruction-v1";
export function generateInstructionAnswer(checkpoint,{instruction,language,experimental=false,...options}={}){
 if(experimental!==true||checkpoint?.instructionTuning?.version!=="1.0.0")throw new Error("Explicit instruction-model experimental opt-in required.");
 const model=loadDeepTransformer(checkpoint),r=generateControlledText(model,{...options,prompt:formatInstructionPrompt(instruction),language,contextMode:"sliding"});
 return {...r,modelId:INSTRUCTION_MODEL_ID,productionReady:false,factualAccuracyVerified:false,fluencyVerified:false};
}
