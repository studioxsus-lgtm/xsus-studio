import {describe,it,expect,vi,afterEach} from "vitest";
import {selectConversationContext,summarizeContextSelection} from "../../src/core/contextual-intelligence.js";
import {processAIRequest,configureAICoreKnowledgeAdapter,configureAICoreModelOrchestrator} from "../../src/core/ai-core.js";
import {XSUSAI} from "../../src/index.js";
import {createPrivateChatHandler} from "../../src/server/private-chat-handler.js";
const msg=(content,role="user")=>({role,content});
afterEach(()=>{configureAICoreKnowledgeAdapter(null);configureAICoreModelOrchestrator(null)});
describe("XSUS AI V4 Phase IV contextual intelligence",()=>{
 it.each([["en","New topic: JavaScript"],["sq","Temë e re: JavaScript"],["fr","Nouveau sujet : JavaScript"]])("isolates explicit new topic %s",(language,query)=>{
  const r=selectConversationContext({query,language,history:[msg("PRIVATE_OLD")]});
  expect(r).toMatchObject({mode:"new_topic",topicBoundary:true,selectedCount:0});
 });
 it("keeps context only after the latest explicit topic boundary",()=>{
  const history=[msg("old private content"),msg("New topic: JavaScript"),msg("JavaScript syntax","assistant")];
  const r=selectConversationContext({query:"Continue",language:"en",history,cognitive:{intent:"follow_up"}});
  expect(r.messages).toEqual(history.slice(1));expect(r.topicBoundary).toBe(true);
 });
 it("uses only recent bounded history for explicit continuations",()=>{
  const history=Array.from({length:10},(_,i)=>msg("message "+i));
  expect(selectConversationContext({query:"Vazhdo",language:"sq",history,cognitive:{intent:"follow_up"}}).messages).toEqual(history.slice(-4));
 });
 it("retains a relevant older message alongside recent context",()=>{
  const history=[msg("We chose PostgreSQL for storage"),msg("unrelated middle 1"),msg("unrelated middle 2"),msg("unrelated middle 3"),msg("recent 1"),msg("recent 2")];
  const r=selectConversationContext({query:"Compare PostgreSQL storage approaches",language:"en",history});
  expect(r.mode).toBe("relevant_and_recent");expect(r.messages).toContainEqual(history[0]);expect(r.selectedCount).toBeLessThanOrEqual(4);
 });
 it("does not inject unrelated history into independent requests",()=>{
  const r=selectConversationContext({query:"What is JavaScript?",language:"en",history:[msg("Cooking recipes")],cognitive:{retrievalMode:"current_query"}});
  expect(r.mode).toBe("independent");expect(r.messages).toEqual([]);
 });
 it("retains matching context for independent requests",()=>{
  const relevant=msg("JavaScript was used in our app");
  const r=selectConversationContext({query:"What is JavaScript?",language:"en",history:[relevant,msg("Cooking recipes")],cognitive:{retrievalMode:"current_query"}});
  expect(r.messages).toEqual([relevant]);
 });
 it("filters invalid and unauthorized roles",()=>{
  const r=selectConversationContext({query:"Continue",language:"en",history:[msg("bad","system"),msg("bad","tool"),msg("x".repeat(8001)),null,msg("valid")]});
  expect(r.messages).toEqual([msg("valid")]);expect(r.availableCount).toBe(1);
 });
 it("bounds input, output and characters",()=>{
  const r=selectConversationContext({query:"Continue",language:"en",history:Array.from({length:30},()=>msg("x".repeat(7000))),cognitive:{intent:"follow_up"}});
  expect(r.availableCount).toBe(20);expect(r.selectedCharacters).toBeLessThanOrEqual(12000);
 });
 it("returns private-data-free diagnostics",()=>{
  const s=summarizeContextSelection(selectConversationContext({query:"Explain",language:"en",history:[msg("PRIVATE_MARKER")]}));
  expect(s).not.toHaveProperty("messages");expect(JSON.stringify(s)).not.toContain("PRIVATE_MARKER");
 });
 it("exposes the public context API",()=>expect(XSUSAI.selectConversationContext).toBe(selectConversationContext));
 it("actually sends relevant older context to the retrieval adapter",async()=>{
  let received;configureAICoreKnowledgeAdapter({retrieve:async q=>{received=q;return []}});
  const r=await processAIRequest({query:"Explain PostgreSQL storage",language:"en",messages:[msg("PostgreSQL storage plan"),msg("middle one"),msg("middle two"),msg("middle three"),msg("recent one"),msg("recent two")]});
  expect(received).toContain("PostgreSQL storage plan");expect(r.metadata.contextual.mode).toBe("relevant_and_recent");
 });
 it("does not repeat history in the model prompt or pass excluded history in context",async()=>{
  const generate=vi.fn(async()=>({success:true,text:"A response",modelId:"test-model",language:"en"}));
  configureAICoreModelOrchestrator({generate});
  await processAIRequest({query:"Continue",language:"en",context:{history:[msg("HISTORY_MARKER")]}});
  const request=generate.mock.calls[0][0];
  expect(request.prompt.split("HISTORY_MARKER").length-1).toBe(1);
  expect(request.context.messages).toEqual([msg("HISTORY_MARKER")]);
 });
 it("actually isolates a new topic in retrieval and model context",async()=>{
  const retrieve=vi.fn(async()=>[]),generate=vi.fn(async()=>({success:true,text:"A response",modelId:"test-model",language:"en"}));
  configureAICoreKnowledgeAdapter({retrieve});configureAICoreModelOrchestrator({generate});
  const r=await processAIRequest({query:"New topic: JavaScript",language:"en",context:{history:[msg("PRIVATE_OLD")]}});
  expect(retrieve.mock.calls[0][0]).toBe("New topic: JavaScript");
  expect(generate.mock.calls[0][0].prompt).not.toContain("PRIVATE_OLD");
  expect(generate.mock.calls[0][0].context.history).toEqual([]);
  expect(r.metadata.contextual.mode).toBe("new_topic");
 });
});
const A="550e8400-e29b-41d4-a716-446655440000",B="550e8400-e29b-41d4-a716-446655440001",C="550e8400-e29b-41d4-a716-446655440002";
function fixture({texts=["latest","earlier"],reject=false,future=null,deny=false}={}){
 const authorize={verifyUser:vi.fn(async()=>({userId:A,token:"verified"})),verifyConversation:vi.fn(async()=>{if(deny)throw Error("denied")}),verifyUserMessage:vi.fn(async()=>true),readRecentUserTexts:vi.fn(async()=>{if(reject)throw Error("failed");return texts})};
 const generate=vi.fn(async()=>({answer:"answer"})),writer={save:vi.fn(async()=>({content:"answer"}))};
 const handler=createPrivateChatHandler({authorize,generate,writer,futureGenerate:async()=>future,contextualHistoryEnabled:true});
 return {authorize,generate,writer,run:()=>handler({authorization:"Bearer verified",body:{conversationId:B,operationId:C,query:"Continue",messages:[msg("BROWSER_INJECTION")]}})};
}
describe("V4 Phase IV private authenticated context",()=>{
 it("passes only scoped server history in chronological order",async()=>{
  const f=fixture();expect((await f.run()).status).toBe(200);
  expect(f.authorize.readRecentUserTexts).toHaveBeenCalledWith({token:"verified",userId:A,conversationId:B,operationId:C});
  expect(f.generate).toHaveBeenCalledWith({query:"Continue",messages:[msg("earlier"),msg("latest")]});
 });
 it("does not read history for denied ownership",async()=>{
  const f=fixture({deny:true});expect((await f.run()).status).toBe(403);
  expect(f.authorize.readRecentUserTexts).not.toHaveBeenCalled();expect(f.generate).not.toHaveBeenCalled();
 });
 it("fails closed when the scoped reader fails",async()=>{
  const f=fixture({reject:true});expect((await f.run()).status).toBe(503);
  expect(f.generate).not.toHaveBeenCalled();expect(f.writer.save).not.toHaveBeenCalled();
 });
 it.each([[[""]],[["x".repeat(8001)]],[Array(7).fill("a")]])("rejects malformed or oversized history",async texts=>{
  const f=fixture({texts});expect((await f.run()).status).toBe(503);expect(f.generate).not.toHaveBeenCalled();
 });
 it("preserves a completed Future Core route without reading native history",async()=>{
  const f=fixture({future:{answer:"future"}});expect((await f.run()).status).toBe(200);
  expect(f.generate).not.toHaveBeenCalled();expect(f.authorize.readRecentUserTexts).not.toHaveBeenCalled();
 });
});
