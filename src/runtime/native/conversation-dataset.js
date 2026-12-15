/** Governed synthetic multi-turn dialogue pairs, not actual user conversations. */
import {sha256Text} from "./dataset-intelligence.js";
export const CONVERSATION_DATA_VERSION="1.0.0";
const LANGS=["sq","en","fr"];
function check(ok,msg){if(!ok)throw new TypeError(msg)}
function clean(s){check(typeof s==="string"&&s.trim()&&s.length<=1000&&!/[\u0000-\u001f\u007f\uD800-\uDFFF]/u.test(s),"Invalid dialogue text");return s.normalize("NFC").trim()}
const norm=s=>s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu," ").trim();
export function formatDialoguePrompt(history,question){
 check(Array.isArray(history)&&history.length>=2&&history.length<=8&&history.length%2===0,"Invalid history");
 const lines=history.map((m,i)=>{const role=i%2===0?"user":"assistant";check(m?.role===role,"Invalid dialogue role order");return (role==="user"?"Q: ":"A: ")+clean(m.content)});
 lines.push("Q: "+clean(question),"A:");
 const prompt=lines.join("\n");check(prompt.length<=4000,"Dialogue prompt limit");return prompt;
}
export function prepareDialogueDataset(input){
 check(input?.version===CONVERSATION_DATA_VERSION&&input.license==="CC0-1.0"&&typeof input.provenance==="string"&&input.provenance.startsWith("Original synthetic")&&Array.isArray(input.training)&&Array.isArray(input.evaluation)&&input.training.length+input.evaluation.length<=1000,"Invalid dialogue dataset");
 const ids=new Set(),prompts=new Set(),globalGroups=new Set(),parts={},counts={};let characters=0;
 for(const part of ["training","evaluation"]){
  const per={sq:0,en:0,fr:0},groups=new Map();parts[part]=[];
  for(const record of input[part]){
   check(record&&typeof record.id==="string"&&/^[a-z0-9-]{1,80}$/u.test(record.id)&&!ids.has(record.id)&&typeof record.group==="string"&&/^[a-z0-9-]{1,80}$/u.test(record.group)&&LANGS.includes(record.language),"Invalid dialogue record");
   const prompt=formatDialoguePrompt(record.history,record.question),answer=clean(record.answer),key=record.language+"\0"+norm(prompt);
   check(norm(answer).length>0&&!prompts.has(key),"Duplicate prompt or empty answer");
   ids.add(record.id);prompts.add(key);characters+=prompt.length+answer.length;check(characters<=100000,"Corpus limit");per[record.language]++;
   const r={id:record.id,group:record.group,language:record.language,history:record.history.map(m=>({role:m.role,content:clean(m.content)})),question:clean(record.question),answer};
   const g=groups.get(r.group)??[];g.push(r);groups.set(r.group,g);parts[part].push(r);
  }
  for(const [id,g] of groups){
   check(!globalGroups.has(id)&&g.length===2,"Pair must be unique and contain two variants");
   const [a,b]=g;
   check(a.language===b.language&&a.question===b.question&&a.history.length===b.history.length&&a.history.slice(0,-1).every((m,i)=>m.role===b.history[i].role&&m.content===b.history[i].content)&&norm(a.history.at(-1).content)!==norm(b.history.at(-1).content)&&norm(a.answer)!==norm(b.answer),"Invalid counterfactual pair");
   globalGroups.add(id);
  }
  check(LANGS.every(l=>per[l]>0)&&Math.max(...Object.values(per))/Math.min(...Object.values(per))<=3,"Unbalanced dialogue partition");counts[part]=per;
 }
 return {...parts,manifest:{version:CONVERSATION_DATA_VERSION,trainingRecords:parts.training.length,evaluationRecords:parts.evaluation.length,trainingPairs:parts.training.length/2,evaluationPairs:parts.evaluation.length/2,characters,counts,sha256:sha256Text(JSON.stringify(parts)),license:"CC0-1.0",externalLicenseVerified:false,exactPromptOverlap:0}};
}
