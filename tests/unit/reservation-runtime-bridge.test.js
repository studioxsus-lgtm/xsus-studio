import {describe,it,expect,vi} from "vitest";
import {attachReservationRuntimeBridge} from "../../assets/js/xsus-app/reservation-runtime-bridge.js";
function setup(){
 let receive;
 const source={postMessage:vi.fn()};
 const frame={contentWindow:source};
 const target={addEventListener:vi.fn((_,fn)=>{receive=fn}),removeEventListener:vi.fn()};
 const client={from:vi.fn(()=>({select:()=>({eq:()=>({order:async()=>({data:[],error:null})})})}))};
 const channel="a".repeat(32);
 const detach=attachReservationRuntimeBridge({client,projectId:"33333333-3333-4333-8333-333333333333",frame,channel,target});
 const send=(overrides={},sender=source)=>receive({source:sender,data:{protocol:"xsus-reservation-v1",channel,id:"1",operation:"resources",...overrides}});
 return {source,frame,target,client,send,detach};
}
describe("reservation runtime bridge",()=>{
 it("returns project-scoped resources",async()=>{const s=setup();await s.send();expect(s.client.from).toHaveBeenCalledWith("xsus_app_resources");expect(s.source.postMessage).toHaveBeenCalledWith(expect.objectContaining({ok:true,data:[]}),"*");});
 it("rejects foreign source",async()=>{const s=setup();await s.send({},{});expect(s.client.from).not.toHaveBeenCalled();});
 it("rejects wrong channel",async()=>{const s=setup();await s.send({channel:"wrong"});expect(s.client.from).not.toHaveBeenCalled();});
 it("rejects inherited operations",async()=>{const s=setup();await s.send({operation:"constructor"});expect(s.client.from).not.toHaveBeenCalled();});
 it("rejects wrong protocol",async()=>{const s=setup();await s.send({protocol:"other"});expect(s.client.from).not.toHaveBeenCalled();});
 it("stops after detach",async()=>{const s=setup();s.detach();await s.send();expect(s.client.from).not.toHaveBeenCalled();expect(s.target.removeEventListener).toHaveBeenCalled();});
});
