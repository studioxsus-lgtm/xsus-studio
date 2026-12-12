import {describe,it,expect} from "vitest";
import {testGeneratedApplication as run} from "../../src/xsus-app-build-engine/architecture/automated-application-testing.js";
const app=()=>({architecture:{name:"Demo",slug:"demo",modules:[{id:"home",kind:"page"},{id:"orders",kind:"page"}],routes:[{id:"home",moduleId:"home",path:"/"},{id:"orders",moduleId:"orders",path:"/orders"}]}});
describe("automated application testing",()=>{
 it("passes generated navigation",()=>expect(run(app()).passed).toBe(true));
 it("checks navigation count",()=>expect(run(app()).checks).toContainEqual({id:"navigation-count",passed:true}));
 it("checks hash listener",()=>expect(run(app()).checks).toContainEqual({id:"hashchange-handler",passed:true}));
 it("checks home active state",()=>expect(run(app()).checks).toContainEqual({id:"active:home",passed:true}));
 it("checks orders active state",()=>expect(run(app()).checks).toContainEqual({id:"active:orders",passed:true}));
 it("checks page content",()=>expect(run(app()).checks).toContainEqual({id:"content:orders",passed:true}));
 it("checks fallback",()=>expect(run(app()).checks).toContainEqual({id:"fallback",passed:true}));
 it("checks rendered components",()=>{const p=app();p.options={components:{orders:[{id:"info",kind:"card",title:"Orders",text:"Overview"}]}};expect(run(p).passed).toBe(true);});
 it("supports accessibility output",()=>{const p=app();p.options={accessibility:{language:"sq"}};expect(run(p).passed).toBe(true);});
 it("fails absent routes",()=>{const p=app();p.architecture.routes=[];expect(run(p).passed).toBe(false);});
 it("preserves input",()=>{const p=app(),before=structuredClone(p);run(p);expect(p).toEqual(before);});
 it("does not claim browser verification",()=>expect(run(app())).toMatchObject({environment:"node-dom-double",browserVerified:false,productionReady:false}));
});
