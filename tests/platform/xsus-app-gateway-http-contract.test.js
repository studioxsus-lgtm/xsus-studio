import {describe,it,expect} from "vitest";
import {readFileSync} from "node:fs";
import {resolve} from "node:path";
const source=readFileSync(resolve(process.cwd(),"server.js"),"utf8");
const start=source.indexOf('if (pathname === "/api/xsus-app/intelligence")');
const end=source.indexOf('if (pathname === "/api/private-chat")',start);
const route=source.slice(start,end);
describe("App gateway HTTP architecture guards",()=>{
 it("registers dedicated route before private chat",()=>{
  expect(start).toBeGreaterThan(-1);
  expect(end).toBeGreaterThan(start);
 });
 it("requires explicit opt-in",()=>{
  expect(source).toContain('process.env.XSUS_APP_INTELLIGENCE_GATEWAY_ENABLED === "true"');
  expect(route).toContain('503, {success:false,error:{code:"GATEWAY_DISABLED"}}');
 });
 it("requires POST and JSON",()=>{
  expect(route).toContain('req.method !== "POST"');
  expect(route).toContain("INVALID_CONTENT_TYPE");
 });
 it("forwards authorization header to authenticated composition",()=>{
  expect(route).toContain("appIntelligenceGateway({authorization:req.headers.authorization,body})");
  expect(source).toContain("verifyUser: createPrivateChatAuthorization({");
 });
 it("uses bounded body reader",()=>{
  expect(route).toContain("await readJSONBody(req)");
  expect(source).toContain("const MAX_BODY_BYTES = 32 * 1024;");
 });
 it("preserves gateway status and sanitizes parsing errors",()=>{
  expect(route).toContain("sendJSON(res,result.status,result.body)");
  expect(route).toContain('code:"INVALID_REQUEST"');
 });
});
