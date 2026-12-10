import {validateUnifiedAppSpec} from "./unified-app-spec.js";
import {applyRelationalTransaction} from "./relational-transactions.js";
export function createBusinessWorkflowRuntime(input,contract){
 const spec=validateUnifiedAppSpec(input),rules=new Map();
 if(contract?.version!=="1.0"||contract.executable!==false||contract.sideEffects!==false||!Array.isArray(contract.workflows)||!contract.workflows.length||contract.workflows.length>12)throw new TypeError("Invalid workflow contract");
 for(const w of contract.workflows){
  const page=spec.pages.find(p=>p.id===w?.pageId),index=page?.fields.findIndex(f=>f.id===w?.fieldId),field=page?.fields[index],states=w?.states,key=w?.pageId+":"+w?.fieldId;
  if(!field||field.type!=="text"||!field.required||rules.has(key)||spec.relations?.some(r=>r.sourcePage===page.id&&r.sourceField===field.id)||!Array.isArray(states)||states.length<2||states.length>12||!states.every(s=>typeof s==="string"&&s.length<=80&&s===s.trim()&&/^[\p{L}\p{N} _-]+$/u.test(s))||new Set(states.map(s=>s.normalize("NFC").toLowerCase())).size!==states.length||w.initial!==states[0]||!Array.isArray(w.transitions)||w.transitions.length!==states.length-1||!w.transitions.every((t,i)=>t?.from===states[i]&&t?.to===states[i+1]))throw new TypeError("Invalid workflow rule");
  rules.set(key,{pageId:page.id,index,states:[...states]});
 }
 return Object.freeze({apply(state,command,options){
  const next=applyRelationalTransaction(spec,state,command,options);
  for(const rule of rules.values()){
   const previous=new Map(state.records[rule.pageId].map(r=>[r.id,r.values[rule.index]]));
   for(const record of next.records[rule.pageId]){
    const value=record.values[rule.index],old=previous.get(record.id);
    if(!rule.states.includes(value)||(!previous.has(record.id)?value!==rule.states[0]:!rule.states.includes(old)||(value!==old&&rule.states.indexOf(value)!==rule.states.indexOf(old)+1)))throw new TypeError("Invalid workflow transition");
   }
  }
  return next;
 }});
}
