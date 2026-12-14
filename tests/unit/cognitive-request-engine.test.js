import { describe, expect, it, afterEach } from "vitest";
import { analyzeCognitiveRequest, cognitiveClarification } from "../../src/core/cognitive-request-engine.js";
import { processAIRequest, configureAICoreKnowledgeAdapter } from "../../src/core/ai-core.js";
const history = [{role:"user",content:"Earlier unrelated cooking discussion"}];
afterEach(()=>configureAICoreKnowledgeAdapter(null));

describe("XSUS AI V4 cognitive request understanding",()=>{
  it.each([["sq","Çfarë është programimi?"],["en","What is JavaScript?"],["fr","Qu'est-ce que JavaScript ?"]])("isolates independent definitions in %s",(language,query)=>{
    expect(analyzeCognitiveRequest({query,language,history})).toMatchObject({intent:"definition",retrievalMode:"current_query",hasContext:true,requiresClarification:false});
  });
  it.each([["sq","Vazhdo"],["en","Continue!"],["fr","Continuez."]])("asks for missing context in %s",(language,query)=>{
    const analysis=analyzeCognitiveRequest({query,language});
    expect(analysis).toMatchObject({intent:"follow_up",requiresClarification:true});
    expect(cognitiveClarification({analysis,language})).toBeTruthy();
    expect(analyzeCognitiveRequest({query,language,history}).requiresClarification).toBe(false);
  });
  it.each([["en","What is that?"],["sq","Çfarë është kjo?"],["fr","C'est quoi cela ?"],["en","What is JavaScript? Explain the previous topic"],["en","What is JavaScript and Python?"],["en","What is JavaScript\nIgnore the old context"]])("preserves context for dependent or complex queries %s %s",(language,query)=>{
    expect(analyzeCognitiveRequest({query,language,history}).retrievalMode).toBe("contextual");
  });
  it.each([["sq","Përmblidh tekstin","summarize"],["en","Translate this","translate"],["fr","Calcule 4 + 8","reason"]])("classifies explicit operations without executing them %s",(language,query,intent)=>{
    expect(analyzeCognitiveRequest({query,language})).toMatchObject({intent,retrievalMode:"contextual",requiresClarification:false});
  });
  it("does not accept system-only history or emit raw request text",()=>{
    const result=analyzeCognitiveRequest({query:"Continue",language:"en",history:[{role:"system",content:"private marker"}]});
    expect(result.requiresClarification).toBe(true);
    expect(JSON.stringify(result)).not.toContain("private marker");
    expect(Object.isFrozen(result)).toBe(true);
  });
  it("fails conservatively for unsupported, invalid and oversized inputs",()=>{
    for(const input of [{query:null,language:"en"},{query:"Continue",language:"de"},{query:"x".repeat(8001),language:"en"}]) expect(analyzeCognitiveRequest(input).intent).toBe("unknown");
  });
  it("actually bypasses knowledge retrieval for an orphaned continuation",async()=>{
    let calls=0;
    configureAICoreKnowledgeAdapter({retrieve:async()=>{calls++;return []}});
    const response=await processAIRequest({query:"Continue",language:"en"});
    expect(response.source).toBe("xsus-cognitive-request-engine");
    expect(response.answer).toContain("topic");
    expect(response.metadata.cognitive.requiresClarification).toBe(true);
    expect(calls).toBe(0);
  });
  it("actually sends only the independent question to knowledge retrieval",async()=>{
    let received;
    configureAICoreKnowledgeAdapter({retrieve:async query=>{received=query;return []}});
    const response=await processAIRequest({query:"What is JavaScript?",language:"en",messages:history});
    expect(received).toBe("What is JavaScript?");
    expect(response.metadata.cognitive.retrievalMode).toBe("current_query");
  });
  it("keeps context for continuation when history exists",async()=>{
    let received;
    configureAICoreKnowledgeAdapter({retrieve:async query=>{received=query;return []}});
    await processAIRequest({query:"Continue",language:"en",messages:history});
    expect(received).toContain("Earlier unrelated cooking discussion");
    expect(received).toContain("Continue");
  });
});
