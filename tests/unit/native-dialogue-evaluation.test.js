import {describe,it,expect} from "vitest";
import {evaluateNativeDialogueOutput,evaluateNativeDialogueCheckpoint} from "../../src/runtime/native/dialogue-evaluation.js";
describe("Independent XSUS native dialogue evaluation",()=>{
  it("accepts relevant Albanian answer",()=>{
    const r=evaluateNativeDialogueOutput({language:"sq",prompt:"Analizo Android",answer:"Arkitektura Android duhet të përfshijë kalendar, njoftime dhe menaxhimin e detyrave për përdoruesit.",expectedTerms:["android","kalendar","njoftime","detyrave"]});
    expect(r.passed).toBe(true);
  });
  it("rejects off-topic JavaScript snippets",()=>{
    const r=evaluateNativeDialogueOutput({language:"sq",prompt:"Analizo Android",answer:"Array ruan elementet. Promise është asinkron dhe try catch përdoret për trajtimin e gabimeve.",expectedTerms:["android","kalendar","njoftime","detyrave"]});
    expect(r.passed).toBe(false);
  });
  it("rejects short and repeated outputs",()=>{
    expect(evaluateNativeDialogueOutput({language:"en",prompt:"Explain",answer:"OK",expectedTerms:["explain"]}).passed).toBe(false);
    const repeated="Android calendar notifications task management ".repeat(5);
    expect(evaluateNativeDialogueOutput({language:"en",prompt:"Explain",answer:repeated,expectedTerms:["android","calendar"]}).passed).toBe(false);
  });
  it("does not claim production readiness even when every sample passes",async()=>{
    const r=await evaluateNativeDialogueCheckpoint(async({language})=>({text:language==="sq"?"Android dhe kalendar me njoftime për detyrave dhe përdoruesit.":"Architecture calendar notifications security and tasks management are required."}),{cases:[{id:"one",language:"en",prompt:"Explain",expectedTerms:["architecture","calendar"]}]});
    expect(r.passed).toBe(true);
    expect(r.productionReady).toBe(false);
  });
  it("fails closed on generation errors",async()=>{
    const r=await evaluateNativeDialogueCheckpoint(async()=>{throw Error("unavailable")},{cases:[{id:"failure",language:"fr",prompt:"Explique",expectedTerms:["architecture"]}]});
    expect(r.passed).toBe(false);
    expect(r.results[0].error).toBe("generation_failed");
  });
});