import {createProjectArchitecture} from "./project-architect.js";
import {interpretEditRequest} from "./edit-request-intelligence.js";
import {renderPageComponents} from "./adaptive-ui-components.js";
export function reviewApplicationEdit(architecture,prompt,{language="en",components={},dependencies=[]}={}){
 const project=createProjectArchitecture(architecture);
 const pages=project.modules.filter(m=>m.kind==="page");
 if(!components||typeof components!=="object"||Array.isArray(components)||!Array.isArray(dependencies)||dependencies.length>2000)throw new TypeError("Invalid context");
 const catalog=[];
 for(const [pageId,list] of Object.entries(components)){
  if(!pages.some(p=>p.id===pageId))throw new TypeError("Unknown component page");
  renderPageComponents(list);
  for(const c of list)catalog.push({id:c.id,pageId});
 }
 const moduleIds=new Set(project.modules.map(m=>m.id));
 for(const d of dependencies)if(!d||!moduleIds.has(d.from)||!moduleIds.has(d.to))throw new TypeError("Unknown dependency");
 const request=interpretEditRequest(prompt,{language});
 const operations=request.operations.map(o=>{
  const matches=!o.recognized?[]:o.targetType==="page"?pages.filter(p=>p.id===o.reference).map(p=>({id:p.id})):o.targetType==="component"?catalog.filter(c=>c.id===o.reference):[];
  const blockers=[];
  if(!o.recognized)blockers.push("unrecognized-request");
  else if(o.targetType==="design")blockers.push("design-selection-required");
  else if(o.operation==="add")blockers.push(matches.length?"target-already-exists":"new-target-specification-required");
  else if(matches.length!==1)blockers.push(matches.length?"ambiguous-target":"unknown-target");
  if(o.operation==="remove"&&o.targetType==="page"&&matches.length===1){
   if(project.routes.some(r=>r.moduleId===o.reference&&r.path==="/"))blockers.push("root-page");
   if(dependencies.some(d=>d.to===o.reference))blockers.push("dependent-modules");
  }
  return Object.freeze({...o,matches:Object.freeze(matches.map(m=>Object.freeze(m))),blockers:Object.freeze(blockers),targetResolved:matches.length===1&&blockers.length===0});
 });
 return Object.freeze({project:project.slug,operations:Object.freeze(operations),allTargetsResolved:operations.length>0&&operations.every(o=>o.targetResolved),requiresApproval:true,executed:false,persisted:false});
}
