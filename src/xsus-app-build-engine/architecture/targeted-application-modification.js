import {createProjectArchitecture} from "./project-architect.js";
import {generateStaticApp} from "../generator/code-generator.js";
export function modifyApplicationDraft(input,operations){
 if(!input||!Array.isArray(operations)||!operations.length||operations.length>50)throw new TypeError("Invalid edit batch");
 const architecture=structuredClone(createProjectArchitecture(input.architecture));
 const options=structuredClone(input.options??{});
 const dependencies=structuredClone(input.dependencies??[]);
 if(!Array.isArray(dependencies)||dependencies.length>2000||dependencies.some(d=>!d||!architecture.modules.some(m=>m.id===d.from)||!architecture.modules.some(m=>m.id===d.to)))throw new TypeError("Invalid dependencies");
 generateStaticApp(architecture,options);
 for(const op of operations){
  if(!op||typeof op!=="object")throw new TypeError("Invalid operation");
  switch(op.kind){
   case "addPage":
    if(architecture.modules.some(m=>m.id===op.id))throw new TypeError("Duplicate module");
    architecture.modules.push({id:op.id,kind:"page"});
    architecture.routes.push({id:op.id,moduleId:op.id,path:op.path});
    break;
   case "removePage":
    if(!architecture.modules.some(m=>m.id===op.id&&m.kind==="page")||architecture.routes.some(r=>r.moduleId===op.id&&r.path==="/")||dependencies.some(d=>d.from===op.id||d.to===op.id))throw new TypeError("Protected or unknown page");
    architecture.modules=architecture.modules.filter(m=>m.id!==op.id);
    architecture.routes=architecture.routes.filter(r=>r.moduleId!==op.id);
    if(options.components)delete options.components[op.id];
    break;
   case "replaceComponents":
    if(!architecture.modules.some(m=>m.id===op.pageId&&m.kind==="page"))throw new TypeError("Unknown page");
    options.components={...options.components,[op.pageId]:structuredClone(op.components)};
    break;
   case "updateDesign":
    options.design={...options.design,...structuredClone(op.design)};
    break;
   default:throw new TypeError("Unsupported edit");
  }
  createProjectArchitecture(architecture);
 }
 const artifact=generateStaticApp(architecture,options);
 return {architecture,options,dependencies,artifact,requiresApproval:true,persisted:false,published:false};
}
