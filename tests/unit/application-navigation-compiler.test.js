import {describe,it,expect} from "vitest";
import {compileNavigationDraft} from "../../assets/js/xsus-app/application-navigation-compiler.js";
const spec={language:"en",pages:[{id:"a",title:"Orders"},{id:"b",title:"Dashboard",kind:"dashboard"},{id:"c",title:"Clients"}]};
describe("navigation compiler",()=>{
 it("defaults to dashboard and covers every page",()=>{const d=compileNavigationDraft("",spec);expect(d.homePageId).toBe("b");expect(d.groups[0].pageIds).toEqual(["a","b","c"]);});
 for(const [language,goal] of [["en","Home: Orders\nNavigation: Sales: Orders, Clients"],["sq","Kreu: Orders\nNavigim: Shitje: Orders, Clients"],["fr","Accueil: Orders\nNavigation: Ventes: Orders, Clients"]])it("groups "+language,()=>{const d=compileNavigationDraft(goal,{...spec,language});expect(d.homePageId).toBe("a");expect(d.groups.map(g=>g.pageIds)).toEqual([["a","c"],["b"]]);expect(d.executable).toBe(false);});
 it("rejects ambiguous or duplicate references",()=>{for(const goal of ["Home: Missing","Home: Orders\nHome: Clients","Navigation: Sales: Orders, Orders","Navigation: Sales: Missing","Navigation: Sales: Orders\nNavigation: Other: Orders"])expect(compileNavigationDraft(goal,spec)).toBeNull();});
});
