import {describe,it,expect,vi} from "vitest";
import {validateProjectContext} from "../../src/xsus-app-build-engine/adapters/project-context.js";
import {createFutureLanguageAdapter} from "../../src/xsus-app-build-engine/adapters/future-language-adapter.js";
const snapshot={projectId:"project-0001",revision:3,existingFeatures:[" Notes ","Notes"],confirmedRequirements:["Offline"],previousDecisions:["Local storage"]};
describe("V6.1 project context",()=>{
 it("normalizes and freezes context",()=>{const r=validateProjectContext(snapshot,snapshot.projectId);expect(r.existingFeatures).toEqual(["Notes"]);expect(Object.isFrozen(r)).toBe(true);expect(Object.isFrozen(r.existingFeatures)).toBe(true);});
 it("rejects cross-project context",()=>expect(()=>validateProjectContext(snapshot,"project-0002")).toThrow("identity"));
 it.each([-1,1.5,NaN,"3"])("rejects invalid revision %#",revision=>expect(()=>validateProjectContext({...snapshot,revision},snapshot.projectId)).toThrow("revision"));
 it.each([[""],[42],Array(101).fill("a"),["x".repeat(1001)]])("rejects invalid context list %#",existingFeatures=>expect(()=>validateProjectContext({...snapshot,existingFeatures},snapshot.projectId)).toThrow("existingFeatures"));
 it("rejects excessive aggregate context",()=>expect(()=>validateProjectContext({...snapshot,existingFeatures:Array.from({length:100},(_,i)=>i+"x".repeat(900))},snapshot.projectId)).toThrow("too large"));
 it("does not forward unknown fields",()=>expect(validateProjectContext({...snapshot,secret:"private"},snapshot.projectId)).not.toHaveProperty("secret"));
 it("forwards validated context to language engine",async()=>{const interpret=vi.fn(async()=>({intent:"edit_app",features:["Notes"]}));await createFutureLanguageAdapter({engine:{interpret}}).normalize({prompt:"Add export",projectId:snapshot.projectId,projectContext:snapshot});expect(interpret).toHaveBeenCalledWith(expect.objectContaining({projectContext:expect.objectContaining({revision:3,existingFeatures:["Notes"]})}),expect.any(Object));});
 it("rejects mismatched context before engine call",async()=>{const interpret=vi.fn();await expect(createFutureLanguageAdapter({engine:{interpret}}).normalize({prompt:"Add export",projectId:"other",projectContext:snapshot})).rejects.toThrow("identity");expect(interpret).not.toHaveBeenCalled();});
});
