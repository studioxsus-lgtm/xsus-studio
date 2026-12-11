import {describe,it,expect} from "vitest";
import {contrastRatio,verifyDesignQuality as verify} from "../../src/xsus-app-build-engine/architecture/design-quality-verification.js";
const project={name:"Demo",slug:"demo",modules:[{id:"home",kind:"page"}],routes:[{id:"home",path:"/",moduleId:"home"}]};
describe("design quality verification",()=>{
 it("calculates maximum contrast",()=>expect(contrastRatio("#000000","#ffffff")).toBeCloseTo(21));
 it("calculates identical contrast",()=>expect(contrastRatio("#ffffff","#ffffff")).toBe(1));
 it("rejects invalid colors",()=>expect(()=>contrastRatio("red","#ffffff")).toThrow());
 it.each(["neutral","ocean","forest","midnight","plum"])("verifies palette %s",palette=>expect(verify(project,{design:{palette}}).structuralValidationPassed).toBe(true));
 it.each(["dashboard","sidebar","catalog","workspace","editorial"])("verifies layout %s",layout=>expect(verify(project,{layout:{layout}}).structuralValidationPassed).toBe(true));
 it("checks all eight criteria",()=>expect(verify(project).checks).toHaveLength(8));
 it("supports localized output",()=>expect(verify(project,{accessibility:{language:"sq"}}).artifact.files[0].content).toContain('lang="sq"'));
 it("includes validated components",()=>expect(verify(project,{components:{home:[{id:"info",kind:"card",title:"Info",text:"Hello"}]}}).artifact.files.find(f=>f.path==="main.js").content).toContain("<article>"));
 it("does not certify production",()=>expect(verify(project)).toMatchObject({browserVerified:false,wcagCertified:false,productionReady:false,requiresReview:true}));
});
