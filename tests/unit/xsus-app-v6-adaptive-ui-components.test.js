import {describe,it,expect} from "vitest";
import {renderPageComponents as render} from "../../src/xsus-app-build-engine/architecture/adaptive-ui-components.js";
import {generateStaticApp} from "../../src/xsus-app-build-engine/generator/code-generator.js";
const card={id:"info",kind:"card",title:"Information",text:"Hello"};
const project={name:"Demo",slug:"demo",modules:[{id:"home",kind:"page"}],routes:[{id:"home",path:"/",moduleId:"home"}]};
describe("adaptive UI",()=>{
 it("renders card",()=>expect(render([card])).toContain("<article>"));
 it("escapes untrusted text",()=>expect(render([{...card,text:"<script>alert(1)</script>"}])).toContain("&lt;script&gt;"));
 it("renders native details",()=>expect(render([{...card,kind:"details"}])).toContain("<summary>Information</summary>"));
 it("renders semantic table",()=>expect(render([{id:"data",kind:"table",title:"Orders",columns:["Name"],rows:[["One"]]}])).toContain('<th scope="col">Name</th>'));
 it("rejects malformed rows",()=>expect(()=>render([{id:"data",kind:"table",title:"Orders",columns:["Name"],rows:[[]]}])).toThrow());
 it("rejects duplicate IDs",()=>expect(()=>render([card,card])).toThrow());
 it("rejects unsupported kinds",()=>expect(()=>render([{...card,kind:"script"}])).toThrow());
 it("rejects excessive components",()=>expect(()=>render(Array(51).fill(card))).toThrow());
 it("integrates generated page content",()=>expect(generateStaticApp(project,{components:{home:[card]}}).files.find(f=>f.path==="main.js").content).toContain("<article>"));
 it("rejects unknown pages",()=>expect(()=>generateStaticApp(project,{components:{unknown:[card]}})).toThrow());
});
