import {describe,it,expect,vi} from "vitest";
import {createFutureLanguageAdapter} from "../../src/xsus-app-build-engine/adapters/future-language-adapter.js";
describe("Future XSUS language adapter contract",()=>{
  const input={prompt:"Build a dashboard"};
  it("normalizes a structured language specification",async()=>{
    const engine={interpret:vi.fn(async()=>({intent:"create_app",features:["dashboard","reports"],language:"en"}))};
    const result=await createFutureLanguageAdapter({engine}).normalize(input);
    expect(result.specification).toEqual({version:"1.0.0",intent:"create_app",features:["dashboard","reports"],language:"en"});
    expect(engine.interpret).toHaveBeenCalledOnce();
  });
  it("rejects malformed engine responses",async()=>{
    const adapter=createFutureLanguageAdapter({engine:{interpret:async()=>({features:[]})}});
    await expect(adapter.normalize(input)).rejects.toThrow("intent");
  });
  it("rejects unsupported languages",async()=>{
    const adapter=createFutureLanguageAdapter({engine:{interpret:async()=>({intent:"create_app",features:[],language:"xx"})}});
    await expect(adapter.normalize(input)).rejects.toThrow("Unsupported");
  });
  it("validates dependencies and inputs",async()=>{
    expect(()=>createFutureLanguageAdapter({})).toThrow();
    expect(()=>createFutureLanguageAdapter({engine:{interpret:async()=>({})},timeoutMs:0})).toThrow();
    await expect(createFutureLanguageAdapter({engine:{interpret:async()=>({})}}).normalize({prompt:""})).rejects.toThrow();
  });
  it("does not invoke engine when caller cancelled",async()=>{
    const interpret=vi.fn();
    const adapter=createFutureLanguageAdapter({engine:{interpret}});
    await expect(adapter.normalize(input,{signal:{aborted:true}})).rejects.toThrow("cancelled");
    expect(interpret).not.toHaveBeenCalled();
  });
});

describe("V6.1 advanced interpretation contract",()=>{
  const make=(spec,timeoutMs=1000)=>createFutureLanguageAdapter({engine:{interpret:async()=>spec},timeoutMs});
  const base={intent:"create_app",features:["inventory"],language:"en"};
  it.each([["en","Build an inventory app"],["sq","Krijo aplikacion inventari"],["fr","Créer une application de stock"]])("preserves %s interpretation",async(language,prompt)=>{
    const result=await make({...base,language,goals:[" Track stock ","Track stock"],entities:["Product"],relationships:["Product belongs to category"],userRoles:["Manager"],workflows:["Receive stock"],requirements:["Audit changes"],constraints:["Offline"],ambiguities:["Tax rules"],assumptions:["Single warehouse"],acceptanceCriteria:["Stock survives reload"]}).normalize({prompt});
    expect(result.specification.language).toBe(language);
    expect(result.specification.goals).toEqual(["Track stock"]);
    expect(result.specification.entities).toEqual(["Product"]);
    expect(result.specification.acceptanceCriteria).toEqual(["Stock survives reload"]);
    expect(Object.isFrozen(result.specification.goals)).toBe(true);
    expect(Object.isFrozen(result.specification)).toBe(true);
  });
  it.each([null,"invalid",[42],[" "],Array(201).fill("x"),["x".repeat(2001)]])("rejects malformed technical details %#",async goals=>{
    await expect(make({...base,goals}).normalize({prompt:"Build app"})).rejects.toThrow("goals");
  });
  it("rejects oversized prompts before calling engine",async()=>{
    const interpret=vi.fn();
    await expect(createFutureLanguageAdapter({engine:{interpret}}).normalize({prompt:"x".repeat(50001)})).rejects.toThrow();
    expect(interpret).not.toHaveBeenCalled();
  });
  it("enforces deadline even when engine ignores abort",async()=>{
    const adapter=createFutureLanguageAdapter({engine:{interpret:()=>new Promise(()=>{})},timeoutMs:10});
    await expect(adapter.normalize({prompt:"Build app"})).rejects.toThrow("timed out");
  });
  it("honors caller cancellation while engine is pending",async()=>{
    const controller=new AbortController();
    const adapter=createFutureLanguageAdapter({engine:{interpret:()=>new Promise(()=>{})}});
    const pending=adapter.normalize({prompt:"Build app"},{signal:controller.signal});
    controller.abort();
    await expect(pending).rejects.toThrow("aborted");
  });
  it("does not invent optional semantic information",async()=>{
    const result=await make(base).normalize({prompt:"Build app"});
    expect(result.specification).not.toHaveProperty("goals");
    expect(result.specification).not.toHaveProperty("entities");
  });
});
