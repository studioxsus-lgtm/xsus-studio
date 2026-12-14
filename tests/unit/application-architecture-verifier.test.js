import {describe,it,expect} from "vitest";
import {verifyApplicationArchitecture as verify} from "../../assets/js/xsus-app/application-architecture-verifier.js";
import {compileApplicationSpec} from "../../assets/js/xsus-app/application-spec-compiler.js";
import {compileNavigationDraft} from "../../assets/js/xsus-app/application-navigation-compiler.js";
import {compileBusinessWorkflowDraft} from "../../assets/js/xsus-app/business-workflow-compiler.js";
const spec=compileApplicationSpec("Title: Shop\nModule: Orders: Status(text)!\nModule: Clients: Name(text)!");
const navigation=compileNavigationDraft("",spec);
const workflow=compileBusinessWorkflowDraft("Workflow: Orders.Status: New -> Paid",spec);
describe("architecture verification",()=>{
 it("verifies coherent contracts without authorizing execution",()=>expect(verify({spec,navigation,workflow})).toEqual({valid:true,errors:[],executable:false,requiresReview:true}));
 it("rejects missing pages",()=>expect(verify({spec,navigation:{...navigation,groups:[]}}).errors).toContain("incomplete_navigation"));
 it("rejects invalid workflow transitions",()=>expect(verify({spec,workflow:{...workflow,workflows:[{...workflow.workflows[0],transitions:[]}]}}).errors).toContain("invalid_workflow_transition"));
 it("rejects invalid relation endpoints",()=>expect(verify({spec:{...spec,relations:[{sourcePage:"missing"}]}}).errors).toContain("invalid_relation"));
 it("rejects malformed input",()=>expect(verify({spec:{pages:[null]}}).valid).toBe(false));
});
