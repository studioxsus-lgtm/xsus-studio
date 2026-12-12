import {createProjectArchitecture} from "./project-architect.js";
import {generateStaticApp} from "../generator/code-generator.js";
export function reviewFunctionalQuality(input,{requiredPages=[],requiredComponents=[]}={}){
 const architecture=createProjectArchitecture(input.architecture);
 if(!Array.isArray(requiredPages)||requiredPages.length>100||!Array.isArray(requiredComponents)||requiredComponents.length>500)throw new TypeError("Invalid quality requirements");
 const pages=architecture.modules.filter(m=>m.kind==="page");
 const issues=[],checks=[];
 const check=(code,id,passed)=>{checks.push({code,id,passed});if(!passed)issues.push({code,id});};
 check("root-page","/",architecture.routes.some(r=>r.path==="/"&&pages.some(p=>p.id===r.moduleId)));
 for(const p of pages)check("page-route",p.id,architecture.routes.filter(r=>r.moduleId===p.id).length===1);
 for(const r of architecture.routes)check("route-page",r.id,pages.some(p=>p.id===r.moduleId));
 for(const id of requiredPages){
  if(typeof id!=="string"||!id)throw new TypeError("Invalid required page");
  check("required-page",id,pages.some(p=>p.id===id));
 }
 for(const item of requiredComponents){
  if(!item||typeof item.pageId!=="string"||typeof item.componentId!=="string")throw new TypeError("Invalid required component");
  const list=input.options?.components?.[item.pageId];
  check("required-component",item.pageId+":"+item.componentId,pages.some(p=>p.id===item.pageId)&&Array.isArray(list)&&list.some(c=>c.id===item.componentId));
 }
 let artifact=null;
 try{artifact=generateStaticApp(architecture,input.options);check("artifact-generation",architecture.slug,true);}
 catch{check("artifact-generation",architecture.slug,false);}
 const unsupportedModules=architecture.modules.filter(m=>m.kind!=="page").map(m=>({id:m.id,kind:m.kind,implementationVerified:false}));
 return {checks,issues,artifact:issues.length?null:artifact,unsupportedModules,structuralValidationPassed:issues.length===0,runtimeVerified:false,functionalVerificationPassed:false,productionReady:false,requiresReview:true};
}
