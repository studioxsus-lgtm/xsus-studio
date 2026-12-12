import {createProjectArchitecture} from "./project-architect.js";
import {modifyApplicationDraft} from "./targeted-application-modification.js";
export function planApplicationExpansion(input,features){
 const project=createProjectArchitecture(input.architecture);
 if(!Array.isArray(features)||!features.length||features.length>50)throw new TypeError("Invalid expansion features");
 const ids=new Set(project.modules.map(m=>m.id)),paths=new Set(project.routes.map(r=>r.path)),seen=new Set(),operations=[],blockers=[],existing=[];
 for(const id of features){
  if(typeof id!=="string"||!/^[a-z][a-zA-Z0-9]{0,63}$/.test(id)||["constructor","prototype"].includes(id))throw new TypeError("Invalid feature identifier");
  if(seen.has(id))continue;
  seen.add(id);
  if(ids.has(id)){
   if(project.modules.some(m=>m.id===id&&m.kind==="page"))existing.push(id);
   else blockers.push({id,reason:"module-kind-conflict"});
   continue;
  }
  const path="/"+id.replace(/[A-Z]/g,c=>"-"+c.toLowerCase());
  if(paths.has(path)){blockers.push({id,reason:"route-conflict"});continue;}
  paths.add(path);operations.push({kind:"addPage",id,path});
 }
 let preview=null;
 if(!blockers.length&&operations.length){
  try{preview=modifyApplicationDraft(input,operations);}
  catch{blockers.push({reason:"draft-validation-failed"});}
 }
 return {existing,operations,blockers,preview,structuralValidationPassed:!!preview&&!blockers.length,requiresApproval:true,persisted:false,published:false};
}
