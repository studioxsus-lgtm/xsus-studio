import {describe,it,expect,vi} from "vitest";
import {createAppGateway} from "../../src/platform/xsus-app/app-gateway.js";
function setup(){
 let time=0;
 const processRequest=vi.fn(async()=>({success:true}));
 const handle=createAppGateway({verifyUser:async token=>token?{userId:token}:null,processRequest,retrieveKnowledge:async()=>({success:true}),rateLimit:2,windowMs:100,maxUsers:2,now:()=>time});
 return {processRequest,advance:()=>{time+=100},call:authorization=>handle({authorization,body:{operation:"intelligence.process",input:{query:"test"}}})};
}
describe("Gateway rate limits",()=>{
 it("blocks third request before execution",async()=>{const f=setup();await f.call("a");await f.call("a");expect((await f.call("a")).status).toBe(429);expect(f.processRequest).toHaveBeenCalledTimes(2);});
 it("isolates quotas by verified user",async()=>{const f=setup();await f.call("a");await f.call("a");expect((await f.call("b")).status).toBe(200);});
 it("resets expired quota",async()=>{const f=setup();await f.call("a");await f.call("a");f.advance();expect((await f.call("a")).status).toBe(200);});
 it("bounds active users and reclaims expired capacity",async()=>{const f=setup();await f.call("a");await f.call("b");expect((await f.call("c")).status).toBe(429);f.advance();expect((await f.call("c")).status).toBe(200);});
 it("does not allocate quota for unauthenticated requests",async()=>{const f=setup();expect((await f.call()).status).toBe(401);expect((await f.call("a")).status).toBe(200);expect((await f.call("b")).status).toBe(200);});
});
