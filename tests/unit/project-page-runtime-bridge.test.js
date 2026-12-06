import {describe,it,expect,vi} from "vitest";
import {attachProjectPageRuntimeBridge} from "../../assets/js/xsus-app/project-page-runtime-bridge.js";
function setup(){
 const host=new EventTarget(),frame=new EventTarget(),source={postMessage:vi.fn()};
 frame.contentWindow=source;frame.sandbox={contains:k=>k==="allow-scripts"};
 const snapshot={revision:1,fields:[{id:"name"}],rows:[["test"]]};
 const sync={open:vi.fn(async()=>snapshot),snapshot:vi.fn(()=>snapshot),save:vi.fn(async()=>{}),close:vi.fn()};
 const channel="a".repeat(32),bridge=attachProjectPageRuntimeBridge({frame,sync,channel,host});
 async function send(overrides={},origin="null",sender=source){
 const event=new Event("message");
 Object.assign(event,{origin,source:sender,data:{protocol:"xsus-page-data-v1",channel,requestId:"req-1",pageId:"page-one",operation:"read",...overrides}});
 host.dispatchEvent(event);await Promise.resolve();await Promise.resolve();
 }
 return {send,source,sync,bridge,frame};
}
describe("isolated page runtime",()=>{
 it("reads only through the page synchronization service",async()=>{const x=setup();await x.send();expect(x.sync.open).toHaveBeenCalledWith("page-one");expect(x.source.postMessage.mock.calls[0][0]).toMatchObject({status:"ok",revision:1,rows:[["test"]]});});
 it("rejects foreign source, origin and channel",async()=>{const x=setup();await x.send({},"https://example.com");await x.send({},"null",{});await x.send({channel:"b".repeat(32)});expect(x.sync.open).not.toHaveBeenCalled();});
 it("rejects stale revisions and malformed rows",async()=>{const x=setup();await x.send({operation:"save",revision:0,rows:[["new"]]});await x.send({operation:"save",revision:1,rows:[[42]]});expect(x.sync.save).not.toHaveBeenCalled();});
 it("commits valid rows to the named page",async()=>{const x=setup();await x.send({operation:"save",revision:1,rows:[["new"]]});expect(x.sync.save).toHaveBeenCalledWith("page-one",[["new"]]);});
 it("closes on frame navigation",async()=>{const x=setup();x.frame.dispatchEvent(new Event("load"));await x.send();expect(x.sync.close).toHaveBeenCalledOnce();expect(x.sync.open).not.toHaveBeenCalled();});
});
