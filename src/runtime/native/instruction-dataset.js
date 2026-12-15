/** Original synthetic supervised instruction dataset. */
import {sha256Text} from "./dataset-intelligence.js";
export const INSTRUCTION_DATA_VERSION="1.0.0";
const LANGS=["sq","en","fr"],CATEGORIES=["definition","grammar","plural","tense","explanation","conversation","naming"];
function check(ok,msg){if(!ok)throw new TypeError(msg)}
function clean(text){check(typeof text==="string"&&text.trim()&&text.length<=1000&&!/[\u0000-\u001f\u007f\uD800-\uDFFF]/u.test(text),"Invalid instruction text");return text.normalize("NFC").trim()}
const key=s=>s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu," ").trim();
export function prepareInstructionDataset(input){
 check(input?.version===INSTRUCTION_DATA_VERSION&&input.license==="CC0-1.0"&&typeof input.provenance==="string"&&input.provenance.startsWith("Original synthetic")&&Array.isArray(input.training)&&Array.isArray(input.evaluation)&&input.training.length+input.evaluation.length<=1000,"Invalid instruction dataset");
 const ids=new Set(),prompts=new Set(),parts={},counts={};let characters=0;
 for(const part of ["training","evaluation"]){
  const per={sq:0,en:0,fr:0};parts[part]=[];
  for(const r of input[part]){
   check(r&&typeof r.id==="string"&&/^[a-z0-9-]{1,64}$/u.test(r.id)&&!ids.has(r.id)&&LANGS.includes(r.language)&&CATEGORIES.includes(r.category),"Invalid instruction record");
   const instruction=clean(r.instruction),answer=clean(r.answer),k=r.language+"\0"+key(instruction);
   check(key(instruction).length>=4&&key(answer).length>=2&&!prompts.has(k),"Duplicate instruction or invalid answer");
   ids.add(r.id);prompts.add(k);characters+=instruction.length+answer.length;check(characters<=100000,"Corpus limit");per[r.language]++;
   parts[part].push({id:r.id,language:r.language,category:r.category,instruction,answer});
  }
  check(LANGS.every(l=>per[l]>0)&&Math.max(...Object.values(per))/Math.min(...Object.values(per))<=3,"Unbalanced instruction partition");counts[part]=per;
 }
 return {...parts,manifest:{version:INSTRUCTION_DATA_VERSION,trainingRecords:parts.training.length,evaluationRecords:parts.evaluation.length,characters,counts,sha256:sha256Text(JSON.stringify(parts)),license:"CC0-1.0",externalLicenseVerified:false,exactPromptOverlap:0}};
}
export function formatInstructionPrompt(instruction){return "Q: "+clean(instruction)+"\nA:"}
