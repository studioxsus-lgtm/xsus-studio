import {createProjectArchitecture} from "../architecture/project-architect.js";
import {renderDesignCss} from "../architecture/dynamic-design-system.js";
import {createLayoutPlan} from "../architecture/intelligent-layout.js";
import {renderPageComponents} from "../architecture/adaptive-ui-components.js";
import {createAccessibilityPlan} from "../architecture/responsive-accessibility.js";
export const CODE_GENERATOR_VERSION="0.1.0";
const escapeHtml=value=>String(value).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");
function makeFile(path,content) {
  if(typeof path!=="string" || !/^[a-zA-Z0-9_./-]+$/.test(path) || path.startsWith("/") || path.split("/").some(part=>part===".." || part==="." || !part)) throw new TypeError("Unsafe generated file path");
  if(typeof content!=="string" || content.length>500000) throw new TypeError("Invalid generated file content");
  return Object.freeze({path,content});
}
export function generateStaticApp(architecture, {design,layout,components,accessibility}={}) {
  const project=createProjectArchitecture(architecture);
  const pages=project.modules.filter(module=>module.kind==="page");
  if(pages.length===0) throw new TypeError("At least one page module is required");
  const rendered=Object.create(null);
  if(components!==undefined){
    if(!components||typeof components!=="object"||Array.isArray(components))throw new TypeError("Invalid page components");
    for(const [key,value] of Object.entries(components)){
      if(!pages.some(p=>p.id===key))throw new TypeError("Unknown component page");
      rendered[key]=renderPageComponents(value);
    }
  }
  const a11y=accessibility===undefined?null:createAccessibilityPlan(accessibility);
  const files=[
    makeFile("index.html",`<!doctype html>
<html lang="${a11y?.language??"en"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escapeHtml(project.name)}</title><link rel="stylesheet" href="./styles.css"></head><body>${a11y?`<a class="skip-link" href="#page">${escapeHtml(a11y.skipLabel)}</a>`:""}<main id="app"><h1>${escapeHtml(project.name)}</h1><nav aria-label="${escapeHtml(a11y?.navigationLabel??"Pages")}"><ul id="routes"></ul></nav><section id="page" aria-live="polite"${a11y?' tabindex="-1"':""}></section></main><script type="module" src="./main.js"></script></body></html>
`),
    makeFile("styles.css",(design===undefined?`:root{font-family:system-ui,sans-serif;color-scheme:light dark}body{max-width:960px;margin:0 auto;padding:2rem}nav a{display:inline-block;padding:.5rem}a:focus-visible{outline:3px solid currentColor}`:renderDesignCss(design))+(layout===undefined?"":"\n"+createLayoutPlan(layout).css)+(a11y?"\n"+a11y.css:"")),
    makeFile("main.js",`const routes=${JSON.stringify(project.routes.map(route=>({path:route.path,moduleId:route.moduleId})))};
const components=${JSON.stringify(rendered)};
const list=document.getElementById("routes");
const page=document.getElementById("page");
for(const route of routes){const li=document.createElement("li");const a=document.createElement("a");a.href="#"+route.path;a.textContent=route.moduleId;li.append(a);list.append(li);}
function renderPage(){
 const path=location.hash.slice(1)||location.pathname;
 const current=routes.find(route=>route.path===path)||routes.find(route=>route.path==="/")||routes[0];
 if(current&&Object.hasOwn(components,current.moduleId))page.innerHTML=components[current.moduleId];
 else page.textContent=current?"Page: "+current.moduleId:"No route configured";
 for(const link of list.querySelectorAll("a")){
  if(current&&link.getAttribute("href")==="#"+current.path)link.setAttribute("aria-current","page");
  else link.removeAttribute("aria-current");
 }
}
${a11y?`document.querySelector(".skip-link").addEventListener("click",event=>{event.preventDefault();page.focus();page.scrollIntoView();});`:""}
window.addEventListener("hashchange",renderPage);
renderPage();
`)
  ];
  return Object.freeze({version:CODE_GENERATOR_VERSION,project:project.slug,files:Object.freeze(files),requiresReview:true});
}
