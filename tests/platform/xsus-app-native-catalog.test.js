import {describe,it,expect} from "vitest";
import {createXsusAICoreAdapter} from "../../apps/app/adapters/xsus-ai-core-adapter.js";
import {createAppCatalogHyperAdapter} from "../../apps/app/adapters/hyper-xsus-core-adapter.js";
describe("Native App integration contracts",()=>{
 it("normalizes native successful AI response without success flag",async()=>{
  const adapter=createXsusAICoreAdapter({processRequest:async()=>({requestId:"native-1",answer:"Valid answer",language:"en",source:"xsus-ai-core",version:"1.2.0"})});
  expect(await adapter.processRequest({query:"hello"})).toMatchObject({success:true,answer:"Valid answer"});
 });
 it("does not promote native error responses",async()=>{
  const adapter=createXsusAICoreAdapter({processRequest:async()=>({answer:"",error:"failure"})});
  expect(await adapter.processRequest({query:"hello"})).toMatchObject({success:false});
 });
 it("retrieves existing Albanian JavaScript knowledge with provenance",()=>{
  const adapter=createAppCatalogHyperAdapter();
  try {
   const result=adapter.retrieve("JavaScript",{language:"sq",limit:20});
   expect(result.count).toBeGreaterThan(0);
   expect(result.results.every(item=>item.metadata.language==="sq"&&item.source.startsWith("xsus-builtin-"))).toBe(true);
  } finally {adapter.close();}
 });
});
