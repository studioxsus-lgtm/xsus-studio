import {createModuleIntegrationArchitecture} from "./module-integration-architecture.js";
import {generateStaticApp} from "../generator/code-generator.js";
export function evolveArchitecture(input,{modules=[],routes=[],dependencies=[]}={}){
 const baseline=createModuleIntegrationArchitecture(input.architecture,input.dependencies??[]);
 if(!Array.isArray(modules)||modules.length>50||!Array.isArray(routes)||routes.length>50||!Array.isArray(dependencies)||dependencies.length>500)throw new TypeError("Invalid architecture expansion");
 if(!modules.length&&!routes.length&&!dependencies.length)throw new TypeError("Empty architecture expansion");
 const original=baseline.architecture;
 const existingIds=new Set(original.modules.map(m=>m.id));
 const newIds=new Set(modules.map(m=>m?.id));
 if(modules.some(m=>!m||existingIds.has(m.id)))throw new TypeError("Existing module cannot be replaced");
 if(routes.some(r=>!r||!newIds.has(r.moduleId)||!modules.some(m=>m.id===r.moduleId&&m.kind==="page")))throw new TypeError("New routes must target new pages");
 if(modules.some(m=>m.kind==="page"&&routes.filter(r=>r.moduleId===m.id).length!==1))throw new TypeError("New page requires exactly one route");
 const result=createModuleIntegrationArchitecture({...original,modules:[...original.modules,...modules],routes:[...original.routes,...routes]},[...baseline.dependencies,...dependencies]);
 const options=structuredClone(input.options??{});
 const artifact=generateStaticApp(result.architecture,options);
 return {architecture:result.architecture,dependencies:result.dependencies,integrationOrder:result.integrationOrder,options,artifact,addedModuleIds:modules.map(m=>m.id),structuralValidationPassed:true,requiresApproval:true,persisted:false,published:false};
}
