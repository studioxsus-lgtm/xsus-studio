import {formatDialoguePrompt} from "./conversation-dataset.js";
import {loadDeepTransformer} from "./deep-transformer.js";
import {generateControlledText} from "./generative-intelligence.js";
export const CONVERSATION_MODEL_ID="xsus-native-dialogue-v1";
export function generateDialogueAnswer(checkpoint,{history,question,language,experimental=false,...options}={}){
 if(experimental!==true||checkpoint?.conversationTuning?.version!=="1.0.0")throw new Error("Explicit dialogue-model experimental opt-in required.");
 const model=loadDeepTransformer(checkpoint),r=generateControlledText(model,{...options,prompt:formatDialoguePrompt(history,question),language,contextMode:"sliding"});
 return {...r,modelId:CONVERSATION_MODEL_ID,productionReady:false,factualAccuracyVerified:false,fluencyVerified:false};
}
