import {describe,it,expect} from "vitest";
import {createDesignSystem,renderDesignCss} from "../../src/xsus-app-build-engine/architecture/dynamic-design-system.js";
import {generateStaticApp} from "../../src/xsus-app-build-engine/generator/code-generator.js";
const project={name:"Demo",slug:"demo",modules:[{id:"home",kind:"page"}],routes:[{id:"home",path:"/",moduleId:"home"}]};
describe("V6.6 dynamic design",()=>{
 it.each(["neutral","ocean","forest","midnight","plum"])("renders palette %s",palette=>expect(renderDesignCss({palette})).toContain(createDesignSystem({palette}).background));
 it.each(["compact","comfortable","spacious"])("supports density %s",density=>expect(createDesignSystem({density}).spacing).toBeGreaterThan(0));
 it.each(["system","editorial","technical"])("supports typography %s",typography=>expect(createDesignSystem({typography}).fontFamily).toBeTruthy());
 it("rejects arbitrary CSS",()=>expect(()=>renderDesignCss({palette:"red;"})).toThrow());
 it("rejects inherited keys",()=>expect(()=>createDesignSystem({palette:"constructor"})).toThrow());
 it("integrates optional generated CSS",()=>expect(generateStaticApp(project,{design:{palette:"midnight"}}).files.find(f=>f.path==="styles.css").content).toContain("#111827"));
 it("preserves default generator",()=>expect(generateStaticApp(project).files.find(f=>f.path==="styles.css").content).toContain("color-scheme:light dark"));
});
