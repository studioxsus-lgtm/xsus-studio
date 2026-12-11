import {createProjectArchitecture} from "./project-architect.js";
export function createMultiPageArchitecture(input){
 const architecture=createProjectArchitecture(input);
 const pages=architecture.modules.filter(m=>m.kind==="page");
 const pageIds=new Set(pages.map(m=>m.id));
 if(!pages.length)throw new TypeError("At least one page required");
 if(architecture.routes.some(r=>!pageIds.has(r.moduleId)))throw new TypeError("Route must target a page");
 const byPage=new Map();
 for(const route of architecture.routes){
  if(byPage.has(route.moduleId))throw new TypeError("Multiple routes for page");
  byPage.set(route.moduleId,route);
 }
 if(pages.some(p=>!byPage.has(p.id)))throw new TypeError("Page missing route");
 const home=architecture.routes.find(r=>r.path==="/");
 if(!home)throw new TypeError("Root page required");
 const navigation=Object.freeze(pages.map(p=>Object.freeze({pageId:p.id,path:byPage.get(p.id).path,href:"#"+byPage.get(p.id).path,isHome:p.id===home.moduleId})));
 return Object.freeze({version:"1.0.0",architecture,homePageId:home.moduleId,navigation,requiresApproval:true,verified:false});
}
