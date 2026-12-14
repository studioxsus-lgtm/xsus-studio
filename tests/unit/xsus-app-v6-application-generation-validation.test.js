import {describe,it,expect} from "vitest";
import {validateApplicationGeneration as validate} from "../../src/xsus-app-build-engine/integration/application-generation-validation.js";
describe("multi-sector generation validation",()=>{
 it("covers five sectors",()=>expect(validate().results).toHaveLength(5));
 it("passes preliminary quality gates",()=>expect(validate().passed).toBe(true));
 for(const sector of ["restaurant","hotel","retail","services","tasks"]){
  it("generates "+sector+" artifact",()=>{
   const r=validate().results.find(r=>r.sector===sector);
   expect(r.passed).toBe(true);
   expect(r.manifest.files.map(f=>f.path)).toEqual(["index.html","styles.css","main.js"]);
   for(const feature of r.features)expect(r.manifest.files.find(f=>f.path==="main.js").content).toContain("/"+feature);
  });
 }
 it("produces deterministic results",()=>expect(validate()).toEqual(validate()));
 it("reports static fixture scope",()=>expect(validate().scope).toBe("static-multi-page-fixtures"));
 it("does not claim full application verification",()=>expect(validate()).toMatchObject({naturalLanguageGenerationVerified:false,businessLogicVerified:false,databaseVerified:false,productionReady:false}));
});
