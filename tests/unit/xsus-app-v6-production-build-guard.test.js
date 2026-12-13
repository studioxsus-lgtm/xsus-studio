import {describe,it,expect} from "vitest";
import {createProductionBuildGuard as guard} from "../../src/xsus-app-build-engine/integration/production-build-guard.js";
const req=(n=1,ownerId="owner001")=>({ownerId,projectId:"project01",executionId:"execution"+n,operationId:"operation"+n});
const pending=()=>{let release;const promise=new Promise(r=>{release=r;});return {promise,release};};
describe("production build guard",()=>{
 it("delegates build",async()=>expect(await guard({bridge:{build:async()=>42}}).build(req())).toBe(42));
 it("rejects invalid identity",async()=>expect(guard({bridge:{build:async()=>42}}).build({})).rejects.toThrow("identity"));
 it("rejects missing bridge",()=>expect(()=>guard()).toThrow());
 it("rejects invalid limits",()=>expect(()=>guard({bridge:{build:async()=>42},maxConcurrent:1,maxPerOwner:2})).toThrow());
 it("rejects duplicate active operation",async()=>{const p=pending(),g=guard({bridge:{build:()=>p.promise}}),a=g.build(req());await expect(g.build(req())).rejects.toThrow("already active");p.release();await a;});
 it("enforces owner capacity",async()=>{const p=pending(),g=guard({bridge:{build:()=>p.promise},maxPerOwner:1}),a=g.build(req());await expect(g.build(req(2))).rejects.toThrow("capacity");p.release();await a;});
 it("enforces global capacity",async()=>{const p=pending(),g=guard({bridge:{build:()=>p.promise},maxConcurrent:1,maxPerOwner:1}),a=g.build(req());await expect(g.build(req(2,"owner002"))).rejects.toThrow("capacity");p.release();await a;});
 it("allows independent owners",async()=>{const p=pending(),g=guard({bridge:{build:()=>p.promise},maxPerOwner:1}),a=g.build(req()),b=g.build(req(1,"owner002"));expect(g.status().active).toBe(2);p.release();await Promise.all([a,b]);expect(g.status().active).toBe(0);});
 it("releases capacity after failure",async()=>{const g=guard({bridge:{build:async()=>{throw new Error("failed");}}});await expect(g.build(req())).rejects.toThrow("failed");expect(g.status().active).toBe(0);});
 it("releases capacity after success",async()=>{const g=guard({bridge:{build:async()=>true}});await g.build(req());expect(g.status().active).toBe(0);});
 it("rejects cancelled request",async()=>{const c=new AbortController();c.abort();const g=guard({bridge:{build:async()=>true}});await expect(g.build({...req(),signal:c.signal})).rejects.toThrow("cancelled");expect(g.status().active).toBe(0);});
 it("reports single process scope",()=>expect(guard({bridge:{build:async()=>true}}).status()).toMatchObject({scope:"single-process",distributedProtectionVerified:false}));
});
