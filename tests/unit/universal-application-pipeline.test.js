import {describe,it,expect} from "vitest";
import {compileUniversalApplicationDraft as compile} from "../../assets/js/xsus-app/universal-application-pipeline.js";
const plan={plan:{dependencyGraphValid:true},safety:{executable:false,sideEffects:false}};
const goal="Title: Fleet\nModule: Vehicles: Name(text)!\nModule: Repairs: Vehicle(text)!, Status(text)!\nRelation: Repairs.Vehicle -> Vehicles.Name\nWorkflow: Repairs.Status: New -> Done\nHome: Vehicles\nNavigation: Fleet: Vehicles, Repairs";
describe("universal application pipeline",()=>{
 it("coordinates all draft contracts",()=>{const r=compile(goal,{plan});expect(r.status).toBe("draft_ready");expect(r.draft.spec.pages).toHaveLength(2);expect(r.draft.spec.relations).toHaveLength(1);expect(r.draft.workflow.workflows).toHaveLength(1);expect(r.draft.navigation.groups[0].pageIds).toHaveLength(2);expect(r.verification.valid).toBe(true);expect(r.executable).toBe(false);expect(r.requiresReview).toBe(true);});
 it("requires a safe plan even for explicit specifications",()=>expect(compile(goal).reason).toBe("invalid_plan"));
 it("does not silently discard malformed relationships",()=>expect(compile(goal.replace("Vehicles.Name","Missing.Name"),{plan}).reason).toBe("invalid_relationship"));
 it("does not silently discard malformed workflows",()=>expect(compile(goal.replace("New -> Done","New -> New"),{plan}).reason).toBe("invalid_workflow"));
 it("rejects unknown navigation targets",()=>expect(compile(goal.replace("Home: Vehicles","Home: Missing"),{plan}).reason).toBe("invalid_navigation"));
 it("preserves specialized routing",()=>expect(compile("restaurant reservations",{plan}).reason).toBe("unsupported_application"));
});
