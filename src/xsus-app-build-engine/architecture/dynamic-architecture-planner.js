import {createProjectArchitecture} from "./project-architect.js";
const FEATURE=/^[a-z][a-zA-Z0-9]{0,63}$/;
export function planDynamicArchitecture({name,slug,selectedFeatures}={}){
 if(!Array.isArray(selectedFeatures)||selectedFeatures.length>99||!selectedFeatures.every(x=>typeof x==="string"&&FEATURE.test(x)&&x!=="home"))throw new TypeError("Invalid selected features");
 if(new Set(selectedFeatures).size!==selectedFeatures.length)throw new TypeError("Duplicate selected feature");
 const modules=[{id:"home",kind:"page"},...selectedFeatures.map(id=>({id,kind:"page"}))];
 const routes=modules.map(({id})=>({id,moduleId:id,path:id==="home"?"/":"/"+id.replace(/[A-Z]/g,c=>"-"+c.toLowerCase())}));
 const architecture=createProjectArchitecture({name,slug,modules,routes});
 return Object.freeze({version:"1.0.0",architecture,requiresApproval:true,verified:false,source:"selected-feature-identifiers"});
}
