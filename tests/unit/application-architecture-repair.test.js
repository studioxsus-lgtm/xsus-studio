import {describe,it,expect} from "vitest";
import {repairApplicationArchitecture as repair} from "../../assets/js/xsus-app/application-architecture-repair.js";
import {compileApplicationSpec} from "../../assets/js/xsus-app/application-spec-compiler.js";
import {compileNavigationDraft} from "../../assets/js/xsus-app/application-navigation-compiler.js";
const spec=compileApplicationSpec("Title: Shop\nModule: Orders: Status(text)!\nModule: Clients: Name(text)!");
const navigation=compileNavigationDraft("",spec);
describe("architecture repair",()=>{
 it("restores missing navigation without mutating input",()=>{
 const input={spec,navigation:{...navigation,groups:[{label:"Sales",pageIds:[spec.pages[0].id]}]}};
 const result=repair(input);
 expect(result.status).toBe("repaired");expect(result.verification.valid).toBe(true);
 expect(result.draft.spec).toEqual(spec);expect(input.navigation.groups).toHaveLength(1);
 expect(result.changes).toEqual([{operation:"restore_navigation_page",pageId:spec.pages[1].id}]);
 });
 it("preserves valid drafts",()=>expect(repair({spec,navigation}).status).toBe("unchanged"));
 it("does not discard invalid relations",()=>{const input={spec:{...spec,relations:[{sourcePage:"missing"}]},navigation};const result=repair(input);expect(result.status).toBe("review_required");expect(result.draft).toBe(input);});
 it("does not guess missing home",()=>expect(repair({spec,navigation:{...navigation,homePageId:"missing"}}).status).toBe("review_required"));
});
