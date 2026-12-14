import {runInNewContext} from "node:vm";
import {generateStaticApp} from "../generator/code-generator.js";
import {createProjectArchitecture} from "./project-architect.js";
export function testGeneratedApplication(input){
 const architecture=createProjectArchitecture(input.architecture);
 const artifact=generateStaticApp(architecture,input.options);
 const source=artifact.files.find(f=>f.path==="main.js").content;
 const links=[],handlers={},checks=[];
 const page={textContent:"",innerHTML:"",focus(){},scrollIntoView(){}};
 const location={hash:"",pathname:"/"};
 const list={append(li){links.push(li.child);},querySelectorAll(){return links;}};
 const document={getElementById(id){return id==="routes"?list:page;},createElement(){return {attrs:{},append(child){this.child=child;},setAttribute(k,v){this.attrs[k]=v;},removeAttribute(k){delete this.attrs[k];},getAttribute(k){return k==="href"?this.href:this.attrs[k];}};},querySelector(){return {addEventListener(){}};}};
 const context={document,location,window:{addEventListener(event,fn){handlers[event]=fn;}}};
 const check=(id,passed)=>checks.push({id,passed:!!passed});
 try{
  runInNewContext(source,context,{timeout:1000,contextCodeGeneration:{strings:false,wasm:false}});
  check("navigation-count",links.length===architecture.routes.length);
  check("hashchange-handler",typeof handlers.hashchange==="function");
  for(const route of architecture.routes){
   location.hash="#"+route.path;
   page.textContent="";page.innerHTML="";
   runInNewContext("window.dispatchHashChange()",{window:{dispatchHashChange:()=>handlers.hashchange()}},{timeout:1000});
   check("active:"+route.id,links.filter(a=>a.attrs["aria-current"]==="page").length===1&&links.some(a=>a.href===location.hash&&a.attrs["aria-current"]==="page"));
   check("content:"+route.id, input.options?.components?.[route.moduleId]!==undefined?page.innerHTML.length>0||input.options.components[route.moduleId].length===0:page.textContent==="Page: "+route.moduleId);
  }
  location.hash="#/unknown-test-route";
  handlers.hashchange();
  const fallback=architecture.routes.find(r=>r.path==="/")??architecture.routes[0];
  check("fallback",!!fallback&&links.some(a=>a.href==="#"+fallback.path&&a.attrs["aria-current"]==="page"));
 }catch{check("execution",false);}
 return {checks,passed:checks.length>0&&checks.every(c=>c.passed),environment:"node-dom-double",browserVerified:false,productionReady:false};
}
