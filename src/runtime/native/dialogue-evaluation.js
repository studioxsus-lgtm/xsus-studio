/**
 * XSUS native dialogue model: conservative offline evaluation.
 * This is a quality gate for experimental checkpoints, not a factuality proof.
 * No generated text or personal prompts are transmitted to external services.
 */
export const NATIVE_DIALOGUE_EVALUATION_VERSION = "1.0.0";
const LANGUAGES = new Set(["sq", "en", "fr"]);
const words = text => new Set((text.normalize("NFC").toLowerCase().match(/[\p{L}\p{M}]{4,}/gu) || []));
const DEFAULT_CASES = Object.freeze([
  {id:"sq-android",language:"sq",prompt:"Analizo arkitekturën e një aplikacioni Android për menaxhimin e detyrave me kalendar dhe njoftime.",expectedTerms:["android","detyrave","kalendar","njoftime"]},
  {id:"en-planning",language:"en",prompt:"Explain a secure architecture for a task management application with calendar and notifications.",expectedTerms:["architecture","calendar","notifications","security"]},
  {id:"fr-planning",language:"fr",prompt:"Explique une architecture pour une application de gestion des tâches avec calendrier et notifications.",expectedTerms:["architecture","calendrier","notifications","tâches"]}
]);
export const NATIVE_DIALOGUE_EVALUATION_CASES = DEFAULT_CASES;
export function evaluateNativeDialogueOutput({prompt,answer,language,expectedTerms=[]}={}){
  if(typeof prompt!=="string"||!prompt.trim()||typeof answer!=="string"||!LANGUAGES.has(language)||!Array.isArray(expectedTerms)||expectedTerms.some(t=>typeof t!=="string"||!t.trim()))throw new TypeError("Invalid native dialogue evaluation input");
  const terms=words(answer);
  const hits=expectedTerms.filter(term=>terms.has(term.normalize("NFC").toLowerCase())).length;
  const relevance=expectedTerms.length?hits/expectedTerms.length:0;
  const normalized=answer.trim();
  const valid=normalized.length>=40&&normalized.length<=12000&&!/[\uFFFD]/u.test(normalized);
  const repeated=/(.{24,}?)\1{2,}/su.test(normalized);
  return Object.freeze({language,relevance,valid,repeated,passed:valid&&!repeated&&relevance>=0.5});
}
export async function evaluateNativeDialogueCheckpoint(generate,{cases=DEFAULT_CASES}={}){
  if(typeof generate!=="function"||!Array.isArray(cases)||!cases.length)throw new TypeError("Generator and nonempty cases required");
  const results=[];
  for(const entry of cases){
    if(!entry||typeof entry.id!=="string")throw new TypeError("Invalid evaluation case");
    try{
      const output=await generate({question:entry.prompt,language:entry.language});
      const answer=typeof output==="string"?output:output?.text;
      results.push({id:entry.id,...evaluateNativeDialogueOutput({...entry,answer})});
    }catch(error){results.push({id:entry.id,passed:false,error:"generation_failed"});}
  }
  return {version:NATIVE_DIALOGUE_EVALUATION_VERSION,experimental:true,productionReady:false,passed:results.every(r=>r.passed),results};
}
