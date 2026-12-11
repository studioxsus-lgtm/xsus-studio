import {describe,it,expect} from "vitest";
import {modifyApplicationDraft as modify} from "../../src/xsus-app-build-engine/architecture/targeted-application-modification.js";
const card={id:"info",kind:"card",title:"Info",text:"Hello"};
const input=()=>({architecture:{name:"Demo",slug:"demo",modules:[{id:"home",kind:"page"},{id:"orders",kind:"page"}],routes:[{id:"home",path:"/",moduleId:"home"},{id:"orders",path:"/orders",moduleId:"orders"}]},options:{components:{home:[card],orders:[card]},design:{palette:"neutral"}}});
describe("targeted application modification",()=>{
 it("adds a page and route",()=>expect(modify(input(),[{kind:"addPage",id:"clients",path:"/clients"}]).architecture.routes).toContainEqual({id:"clients",moduleId:"clients",path:"/clients"}));
 it("removes page and components",()=>{const r=modify(input(),[{kind:"removePage",id:"orders"}]);expect(r.options.components.orders).toBeUndefined();expect(r.architecture.modules.map(m=>m.id)).toEqual(["home"]);});
 it("protects root",()=>expect(()=>modify(input(),[{kind:"removePage",id:"home"}])).toThrow());
 it("protects dependencies",()=>expect(()=>modify({...input(),dependencies:[{from:"home",to:"orders"}]},[{kind:"removePage",id:"orders"}])).toThrow());
 it("rejects duplicate page",()=>expect(()=>modify(input(),[{kind:"addPage",id:"orders",path:"/new"}])).toThrow());
 it("rejects duplicate route",()=>expect(()=>modify(input(),[{kind:"addPage",id:"clients",path:"/orders"}])).toThrow());
 it("replaces only selected page components",()=>{const r=modify(input(),[{kind:"replaceComponents",pageId:"orders",components:[]}]);expect(r.options.components.home).toEqual([card]);expect(r.options.components.orders).toEqual([]);});
 it("generates updated CSS",()=>expect(modify(input(),[{kind:"updateDesign",design:{palette:"midnight"}}]).artifact.files.find(f=>f.path==="styles.css").content).toContain("#111827"));
 it("rejects unknown operation",()=>expect(()=>modify(input(),[{kind:"execute"}])).toThrow());
 it("preserves original on success",()=>{const p=input(),before=structuredClone(p);modify(p,[{kind:"removePage",id:"orders"}]);expect(p).toEqual(before);});
 it("preserves original on failure",()=>{const p=input(),before=structuredClone(p);expect(()=>modify(p,[{kind:"removePage",id:"orders"},{kind:"removePage",id:"home"}])).toThrow();expect(p).toEqual(before);});
 it("rejects invalid design",()=>expect(()=>modify(input(),[{kind:"updateDesign",design:{palette:"invalid"}}])).toThrow());
 it("requires approval",()=>expect(modify(input(),[{kind:"updateDesign",design:{palette:"ocean"}}])).toMatchObject({requiresApproval:true,persisted:false,published:false}));
});
