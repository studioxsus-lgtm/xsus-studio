import {modifyApplicationDraft} from "./targeted-application-modification.js";
import {createProjectArchitecture} from "./project-architect.js";
import {renderPageComponents} from "./adaptive-ui-components.js";
export function evolveApplicationFeatures(input,edits){
 const project=createProjectArchitecture(input.architecture);
 if(!Array.isArray(edits)||!edits.length||edits.length>50)throw new TypeError("Invalid feature edits");
 const pages=new Map(),changes=[];
 for(const edit of edits){
  if(!edit||!project.modules.some(m=>m.kind==="page"&&m.id===edit.pageId))throw new TypeError("Unknown feature page");
  if(!pages.has(edit.pageId))pages.set(edit.pageId,structuredClone(input.options?.components?.[edit.pageId]??[]));
  const list=pages.get(edit.pageId);
  renderPageComponents(list);
  const index=list.findIndex(c=>c.id===edit.componentId);
  if(edit.kind==="addComponent"){
   if(index!==-1||!edit.component||edit.component.id!==edit.componentId)throw new TypeError("Invalid component addition");
   list.push(structuredClone(edit.component));
  }else if(edit.kind==="updateComponent"){
   if(index===-1||!edit.component||edit.component.id!==edit.componentId||edit.component.kind!==list[index].kind)throw new TypeError("Invalid component update");
   list[index]=structuredClone(edit.component);
  }else throw new TypeError("Unsupported feature evolution");
  renderPageComponents(list);
  changes.push({pageId:edit.pageId,componentId:edit.componentId,kind:edit.kind});
 }
 const preview=modifyApplicationDraft(input,[...pages].map(([pageId,components])=>({kind:"replaceComponents",pageId,components})));
 return {preview,changes,structuralValidationPassed:true,requiresApproval:true,persisted:false,published:false};
}
