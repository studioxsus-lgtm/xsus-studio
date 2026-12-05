import {describe,it,expect,vi} from "vitest";
import {createAppGateway} from "../../src/platform/xsus-app/app-gateway.js";
function setup(options={}){
 let release;
 const processRequest=vi.fn(()=>new Promise(resolve=>{release=resolve;}));
 const gateway=createAppGateway({verifyUser:async userId=>({userId}),processRequest,retrieveKnowledge:async()=>({success:true}),maxConcurrent:1,maxConcurrentPerUser:1,...options});
 return {processRequest,release:()=>release({success:true}),call:authorization=>gateway({authorization,body:{operation:"intelligence.process",input:{query:"test"}}})};
}
describe("Gateway runtime protection",()=>{
 it("blocks concurrent requests from same user",async()=>{const f=setup();const pending=f.call("a");await vi.waitFor(()=>expect(f.processRequest).toHaveBeenCalledTimes(1));expect((await f.call("a")).status).toBe(429);f.release();expect((await pending).status).toBe(200);});
 it("bounds global concurrency",async()=>{const f=setup();const pending=f.call("a");await vi.waitFor(()=>expect(f.processRequest).toHaveBeenCalledTimes(1));expect((await f.call("b")).status).toBe(503);f.release();await pending;});
 it("retains capacity until timed-out work settles",async()=>{const f=setup({timeoutMs:10});expect((await f.call("a")).status).toBe(504);expect((await f.call("b")).status).toBe(503);f.release();await vi.waitFor(async()=>{f.processRequest.mockResolvedValue({success:true});expect((await f.call("b")).status).toBe(200);});});
 it("rejects oversized serialized responses",async()=>{const f=setup({maxResponseBytes:32});f.processRequest.mockResolvedValue({success:true,answer:"ë".repeat(32)});expect(await f.call("a")).toEqual({status:502,body:{success:false,error:{code:"RESPONSE_TOO_LARGE"}}});});
 it("releases capacity after rejection",async()=>{const f=setup();f.processRequest.mockRejectedValueOnce(new Error("internal")).mockResolvedValueOnce({success:true});expect((await f.call("a")).status).toBe(503);expect((await f.call("b")).status).toBe(200);});
});
