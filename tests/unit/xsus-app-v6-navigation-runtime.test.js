import {describe,it,expect} from "vitest";
import {runInNewContext} from "node:vm";
import {generateStaticApp} from "../../src/xsus-app-build-engine/generator/code-generator.js";
import {planDynamicArchitecture} from "../../src/xsus-app-build-engine/architecture/dynamic-architecture-planner.js";
function setup(hash=""){
 const architecture=planDynamicArchitecture({name:"Business",slug:"business",selectedFeatures:["orders","customers"]}).architecture;
 const code=generateStaticApp(architecture).files.find(f=>f.path==="main.js").content;
 const links=[],page={},events={},location={hash,pathname:"/preview/"};
 const list={append(){},querySelectorAll:()=>links};
 const document={getElementById:id=>id==="routes"?list:page,createElement:tag=>{
 if(tag==="li")return {append(){}};
 const attrs={};const link={setAttribute:(k,v)=>attrs[k]=v,removeAttribute:k=>delete attrs[k],getAttribute:k=>k==="href"?link.href:attrs[k]};links.push(link);return link;
 }};
 runInNewContext(code,{document,location,window:{addEventListener:(name,fn)=>events[name]=fn}});
 return {links,page,location,events};
}
describe("V6.3 generated navigation runtime",()=>{
 it("renders root from nested preview",()=>expect(setup().page.textContent).toBe("Page: home"));
 it("renders deep link",()=>expect(setup("#/orders").page.textContent).toBe("Page: orders"));
 it("updates page and active navigation on hash change",()=>{const s=setup();s.location.hash="#/customers";s.events.hashchange();expect(s.page.textContent).toBe("Page: customers");expect(s.links[2].getAttribute("aria-current")).toBe("page");expect(s.links[0].getAttribute("aria-current")).toBeUndefined();});
 it("uses portable links",()=>expect(setup().links.map(x=>x.href)).toEqual(["#/","#/orders","#/customers"]));
 it("falls back safely for unknown route",()=>expect(setup("#/unknown").page.textContent).toBe("Page: home"));
});
