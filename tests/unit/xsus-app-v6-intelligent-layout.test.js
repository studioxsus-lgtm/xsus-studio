import {describe,it,expect} from "vitest";
import {createLayoutPlan} from "../../src/xsus-app-build-engine/architecture/intelligent-layout.js";
import {generateStaticApp} from "../../src/xsus-app-build-engine/generator/code-generator.js";
const project={name:"Demo",slug:"demo",modules:[{id:"home",kind:"page"}],routes:[{id:"home",path:"/",moduleId:"home"}]};
describe("V6.6 layout generation",()=>{
 it.each([["dashboard","dashboard"],["administration","sidebar"],["commerce","catalog"],["restaurant","catalog"],["reservations","workspace"],["education","workspace"],["portfolio","editorial"]])("maps %s",(purpose,layout)=>expect(createLayoutPlan({purpose}).layout).toBe(layout));
 it("supports explicit override",()=>expect(createLayoutPlan({purpose:"commerce",layout:"sidebar"}).layout).toBe("sidebar"));
 it("rejects unknown purpose",()=>expect(()=>createLayoutPlan({purpose:"constructor"})).toThrow());
 it("rejects arbitrary CSS",()=>expect(()=>createLayoutPlan({layout:"body{}"})).toThrow());
 it("generates distinct layouts",()=>expect(new Set(["dashboard","sidebar","catalog","workspace","editorial"].map(layout=>createLayoutPlan({layout}).css)).size).toBe(5));
 it("integrates responsive sidebar",()=>expect(generateStaticApp(project,{layout:{purpose:"administration"}}).files.find(f=>f.path==="styles.css").content).toContain("@media(min-width:768px)"));
 it("combines design and layout",()=>{const css=generateStaticApp(project,{design:{palette:"midnight"},layout:{purpose:"portfolio"}}).files.find(f=>f.path==="styles.css").content;expect(css).toContain("#111827");expect(css).toContain("clamp(");});
 it("preserves default CSS",()=>expect(generateStaticApp(project).files.find(f=>f.path==="styles.css").content).not.toContain("grid-template-columns"));
 it("does not claim visual verification",()=>expect(createLayoutPlan().visualVerificationPassed).toBe(false));
});
