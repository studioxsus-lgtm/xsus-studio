import {reviewApplicationEdit} from "./contextual-application-understanding.js";
import {createApplicationEditHistory} from "./application-edit-history.js";
export function verifyConversationalEdit(input,prompt,{language="en",operations}={}){
 const review=reviewApplicationEdit(input.architecture,prompt,{language,components:input.options?.components??{},dependencies:input.dependencies??[]});
 const blockers=[];
 if(!Array.isArray(operations)||operations.length!==review.operations.length)blockers.push("operation-count-mismatch");
 else review.operations.forEach((r,i)=>{
  const o=operations[i];
  if(!r.recognized||!o){blockers.push("unrecognized-operation");return;}
  const allowed=r.targetType==="page"&&r.operation==="add"&&r.blockers.length===1&&r.blockers[0]==="new-target-specification-required"&&o.kind==="addPage"&&o.id===r.reference
   ||r.targetType==="page"&&r.operation==="remove"&&r.targetResolved&&o.kind==="removePage"&&o.id===r.reference
   ||r.targetType==="design"&&r.operation==="update"&&o.kind==="updateDesign"&&o.design?.palette===r.reference&&Object.keys(o.design).length===1;
  if(!allowed)blockers.push("unverified-operation:"+i);
 });
 let preview=null,changes=null;
 if(!blockers.length){
  try{const h=createApplicationEditHistory(input);preview=h.commit(operations);changes=h.compare(0,preview.id);}
  catch{blockers.push("draft-validation-failed");}
 }
 return {review,blockers,preview,changes,structuralValidationPassed:blockers.length===0&&preview!==null,requiresApproval:true,persisted:false,published:false};
}
