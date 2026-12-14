import {describe,it,expect,vi,afterEach} from "vitest";
import {reconcileMemoryEvidence,selectScopedMemoryHistory} from "../../src/core/memory-intelligence.js";
import {createPrivateChatHandler} from "../../src/server/private-chat-handler.js";
import {createPrivateChatAuthorization} from "../../src/server/private-chat-authorization.js";
import {processAIRequest,configureAICoreModelOrchestrator} from "../../src/core/ai-core.js";
import {createMemorySession,addMemoryMessage,deleteMemorySession} from "../../src/core/memory-engine.js";
import {XSUSAI} from "../../src/index.js";
const msg=(content,role="user")=>({role,content});
const candidate=(content,score=20,sessionId="own",role="user")=>({sessionId,content,score,role,timestamp:"2026-01-01T00:00:00Z"});
afterEach(()=>configureAICoreModelOrchestrator(null));
describe("V4 Phase V memory evidence",()=>{
 it("preserves ranking instead of clamping different scores to one",()=>{
  const r=reconcileMemoryEvidence({sessionId:"own",candidates:[candidate("low",2),candidate("high",80)]});
  expect(r.memories.map(m=>m.content)).toEqual(["high","low"]);
  expect(r.memories[0].score).toBeGreaterThan(r.memories[1].score);
  expect(r.memories[0].score).toBeLessThan(1);
 });
 it("rejects foreign sessions and invalid roles",()=>{
  const r=reconcileMemoryEvidence({sessionId:"own",candidates:[candidate("foreign",99,"other"),candidate("system",80,"own","system"),candidate("own")]});
  expect(r.memories.map(m=>m.content)).toEqual(["own"]);expect(r.diagnostics.rejectedCount).toBe(2);
 });
 it("requires a session scope",()=>expect(reconcileMemoryEvidence({candidates:[candidate("private")]}).memories).toEqual([]));
 it("deduplicates identical evidence without mutating input",()=>{
  const candidates=[candidate("same",30),candidate("same",10),candidate("different",20)];
  const r=reconcileMemoryEvidence({sessionId:"own",candidates});
  expect(r.memories).toHaveLength(2);expect(r.diagnostics.duplicateCount).toBe(1);expect(candidates[0].score).toBe(30);
 });
 it.each([["My preferred language is English.","My preferred language is French."],["Gjuha ime e preferuar është anglisht.","Gjuha ime e preferuar është shqip."],["Ma langue préférée est anglais.","Ma langue préférée est français."]])("uses newer explicit preference %s",(old,current)=>{
  const r=reconcileMemoryEvidence({sessionId:"own",history:[msg(old),msg(current)],candidates:[candidate(old,90),candidate(current,10)]});
  expect(r.memories.map(m=>m.content)).toEqual([current]);expect(r.diagnostics.supersededCount).toBe(1);
 });
 it("gives the current explicit request priority",()=>{
  const old="My preferred format is bullet points.";
  const r=reconcileMemoryEvidence({sessionId:"own",history:[msg(old)],query:"My preferred format is paragraphs.",candidates:[candidate(old)]});
  expect(r.memories).toEqual([]);expect(r.diagnostics.explicitRevisionCount).toBe(1);
 });
 it("does not interpret assistant text as a user preference",()=>{
  const old="My preferred language is English.";
  const r=reconcileMemoryEvidence({sessionId:"own",history:[msg(old),msg("My preferred language is French.","assistant")],candidates:[candidate(old)]});
  expect(r.memories).toHaveLength(1);expect(r.diagnostics.explicitRevisionCount).toBe(0);
 });
 it("does not mark unrelated statements as contradictions",()=>{
  const r=reconcileMemoryEvidence({sessionId:"own",history:[msg("I like apples"),msg("I use PostgreSQL")],candidates:[candidate("I like apples"),candidate("I use PostgreSQL")]});
  expect(r.memories).toHaveLength(2);expect(r.diagnostics.explicitRevisionCount).toBe(0);
 });
 it("keeps raw text and IDs out of diagnostics",()=>{
  const r=reconcileMemoryEvidence({sessionId:"own",candidates:[candidate("PRIVATE_MARKER")]});
  expect(JSON.stringify(r.diagnostics)).not.toContain("PRIVATE_MARKER");expect(JSON.stringify(r.diagnostics)).not.toContain("own");
 });
 it("bounds result size",()=>expect(reconcileMemoryEvidence({sessionId:"own",candidates:Array.from({length:50},(_,i)=>candidate("memory "+i)),limit:100}).memories).toHaveLength(20));
 it("exposes public engine",()=>expect(XSUSAI.reconcileMemoryEvidence).toBe(reconcileMemoryEvidence));
 it("actually reconciles same-session evidence before model generation",async()=>{
  const id="phase-v-memory-evidence-test";
  deleteMemorySession(id);createMemorySession({sessionId:id,language:"en"});
  try{
   addMemoryMessage({sessionId:id,role:"user",content:"My preferred language is English."});
   addMemoryMessage({sessionId:id,role:"user",content:"My preferred language is French."});
   const generate=vi.fn(async()=>({success:true,text:"A response",modelId:"test-model",language:"en"}));
   configureAICoreModelOrchestrator({generate});
   const r=await processAIRequest({query:"What is my preferred language?",language:"en",conversationId:id});
   expect(r.metadata.memoryIntelligence.supersededCount).toBeGreaterThanOrEqual(1);
   expect(r.metadata.memoryIntelligence.explicitRevisionCount).toBeGreaterThanOrEqual(1);
  }finally{deleteMemorySession(id)}
 });
});
describe("V4 Phase V scoped persistent history",()=>{
 it("recovers relevant older data from a bounded persisted window",()=>{
  const texts=["recent 4","recent 3","recent 2","recent 1",...Array.from({length:20},(_,i)=>"middle "+i),"PostgreSQL storage plan"];
  const selected=selectScopedMemoryHistory({query:"Explain PostgreSQL storage",texts});
  expect(selected).toContainEqual(msg("PostgreSQL storage plan"));expect(selected.length).toBeLessThanOrEqual(8);
 });
 it("keeps chronological order and latest preference",()=>{
  const selected=selectScopedMemoryHistory({query:"What is my preferred language?",texts:["My preferred language is French.","My preferred language is English."]});
  expect(selected).toEqual([msg("My preferred language is French.")]);
 });
 it("keeps topic boundaries and never returns older topic records",()=>{
  const selected=selectScopedMemoryHistory({query:"Explain PostgreSQL",texts:["PostgreSQL new plan","New topic: databases","PostgreSQL old secret"]});
  expect(selected).toEqual([msg("New topic: databases"),msg("PostgreSQL new plan")]);
 });
 it("does not retrieve previous topic for explicit reset",()=>expect(selectScopedMemoryHistory({query:"Temë e re: JavaScript",texts:["old"]})).toEqual([]));
 it.each([Array(41).fill("a"),[""],["x".repeat(8001)],[null]])("rejects invalid persisted window",texts=>expect(()=>selectScopedMemoryHistory({query:"Continue",texts})).toThrow());
});
const A="550e8400-e29b-41d4-a716-446655440000",B="550e8400-e29b-41d4-a716-446655440001",C="550e8400-e29b-41d4-a716-446655440002",D="550e8400-e29b-41d4-a716-446655440003";
describe("V4 Phase V private authenticated memory",()=>{
 function fixture({reject=false,deny=false}={}){
  const authorize={verifyUser:vi.fn(async()=>({userId:A,token:"verified"})),verifyConversation:vi.fn(async()=>{if(deny)throw Error("denied")}),verifyUserMessage:vi.fn(async()=>true),readMemoryUserTexts:vi.fn(async()=>{if(reject)throw Error("failed");return ["latest",...Array.from({length:12},(_,i)=>"middle "+i),"PostgreSQL plan"]}),readRecentUserTexts:vi.fn()};
  const generate=vi.fn(async()=>({answer:"answer"})),writer={save:vi.fn(async()=>({content:"answer"}))};
  const handler=createPrivateChatHandler({authorize,generate,writer,contextualHistoryEnabled:true});
  return {authorize,generate,writer,run:()=>handler({authorization:"Bearer verified",body:{conversationId:B,operationId:C,query:"Explain PostgreSQL",messages:[msg("BROWSER_INJECTION")]}})};
 }
 it("passes relevant authorized history but not browser input or session ID",async()=>{
  const f=fixture();expect((await f.run()).status).toBe(200);
  expect(f.authorize.readMemoryUserTexts).toHaveBeenCalledWith({token:"verified",userId:A,conversationId:B,operationId:C});
  expect(f.generate.mock.calls[0][0].messages).toContainEqual(msg("PostgreSQL plan"));
  expect(f.generate.mock.calls[0][0]).not.toHaveProperty("conversationId");
  expect(JSON.stringify(f.generate.mock.calls[0][0])).not.toContain("BROWSER_INJECTION");
 });
 it("denies history reads before ownership verification",async()=>{
  const f=fixture({deny:true});expect((await f.run()).status).toBe(403);expect(f.authorize.readMemoryUserTexts).not.toHaveBeenCalled();
 });
 it("fails closed when the extended reader fails",async()=>{
  const f=fixture({reject:true});expect((await f.run()).status).toBe(503);expect(f.generate).not.toHaveBeenCalled();expect(f.writer.save).not.toHaveBeenCalled();
 });
 it("scopes the REST reader by user, conversation, role and operation boundary",async()=>{
  const row={user_id:A,conversation_id:B,operation_id:C,role:"user",created_at:"2026-01-02T00:00:00Z",content:"current"};
  const previous={...row,operation_id:D,created_at:"2026-01-01T00:00:00Z",content:"earlier"};
  const fetchImpl=vi.fn().mockResolvedValueOnce({ok:true,json:async()=>[row]}).mockResolvedValueOnce({ok:true,json:async()=>[previous]});
  const auth=createPrivateChatAuthorization({supabaseUrl:"https://example.supabase.co",supabaseKey:"test-key",fetchImpl});
  expect(await auth.readMemoryUserTexts({token:"verified",userId:A,conversationId:B,operationId:C})).toEqual(["earlier"]);
  const [url,options]=fetchImpl.mock.calls[1];const p=new URL(url).searchParams;
  expect(p.get("user_id")).toBe("eq."+A);expect(p.get("conversation_id")).toBe("eq."+B);expect(p.get("role")).toBe("eq.user");expect(p.get("limit")).toBe("40");expect(options.headers.Authorization).toBe("Bearer verified");
 });
});
