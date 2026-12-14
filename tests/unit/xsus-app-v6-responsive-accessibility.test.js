import {describe,it,expect} from "vitest";
import {createAccessibilityPlan as plan} from "../../src/xsus-app-build-engine/architecture/responsive-accessibility.js";
import {generateStaticApp} from "../../src/xsus-app-build-engine/generator/code-generator.js";
const project={name:"Demo",slug:"demo",modules:[{id:"home",kind:"page"}],routes:[{id:"home",path:"/",moduleId:"home"}]};
const file=(options,path)=>generateStaticApp(project,options).files.find(f=>f.path===path).content;
describe("responsive accessibility",()=>{
 it.each(["en","sq","fr"])("supports %s",language=>expect(file({accessibility:{language}},"index.html")).toContain('lang="'+language+'"'));
 it("rejects unsupported language",()=>expect(()=>plan({language:"constructor"})).toThrow());
 it.each(["overflow-x:auto","prefers-reduced-motion","min-height:44px",":focus-visible","overflow-wrap:anywhere"])("includes %s",token=>expect(file({accessibility:{}},"styles.css")).toContain(token));
 it("renders skip link and focus target",()=>{const html=file({accessibility:{}},"index.html");expect(html).toContain('href="#page"');expect(html).toContain('tabindex="-1"');});
 it("preserves route when skipping",()=>expect(file({accessibility:{}},"main.js")).toContain("event.preventDefault();page.focus()"));
 it("preserves legacy output",()=>expect(file({},"index.html")).not.toContain("skip-link"));
 it("does not certify accessibility",()=>expect(plan()).toMatchObject({browserVerified:false,wcagCertified:false}));
});
