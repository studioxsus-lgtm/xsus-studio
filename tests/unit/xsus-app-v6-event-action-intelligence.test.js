import {describe,it,expect} from "vitest";
import {compileEventActions as compile,planEventActions as plan} from "../../src/xsus-app-build-engine/architecture/event-action-intelligence.js";
const binding={event:"submit",rules:[{id:"activeRule",effect:"allow",conditions:[{field:"active",operator:"eq",value:true}]}],actions:[{id:"save",kind:"createRecord",target:"orders"}]};
const run=(record={active:true},event="submit")=>plan([binding],{event,record});
describe("V6.5 event actions",()=>{
 it.each(["createRecord","updateRecord","transitionWorkflow","notify","calculate"])("supports %s",kind=>expect(compile([{...binding,actions:[{id:"action",kind,target:"orders"}]}])[0].actions[0].kind).toBe(kind));
 it("plans allowed actions",()=>expect(run().actions).toEqual(binding.actions));
 it("blocks denied actions",()=>expect(run({active:false}).actions).toEqual([]));
 it("blocks unresolved rules",()=>expect(run({}).allowed).toBe(false));
 it("blocks unknown events",()=>expect(run({},"unknown").reason).toBe("unknown-event"));
 it("rejects duplicate events",()=>expect(()=>compile([binding,binding])).toThrow());
 it("rejects duplicate actions",()=>expect(()=>compile([{...binding,actions:[binding.actions[0],binding.actions[0]]}])).toThrow());
 it("rejects arbitrary action types",()=>expect(()=>compile([{...binding,actions:[{id:"action",kind:"eval",target:"orders"}]}])).toThrow());
 it("rejects unsafe target",()=>expect(()=>compile([{...binding,actions:[{id:"action",kind:"notify",target:"constructor"}]}])).toThrow());
 it("never claims execution",()=>expect(run()).toMatchObject({executed:false,requiresApproval:true,authorizationVerified:false}));
 it("freezes planned actions",()=>expect(Object.isFrozen(run().actions[0])).toBe(true));
});
