import {it,expect} from "vitest";
import {dynamicScreen} from "../../services/src/build-worker/android-dynamic-screen.js";
it("selects stock rules only for matching keys, types and movement verbs",()=>{
 const profile="forms_v1:Artikuj(Kodi:text,Emri:text,Stok:number);Hyrje(Kodi:text,Sasia:number,Data:date);Dalje(Kodi:text,Sasia:number,Data:date)";
 const screen=p=>dynamicScreen("com.xsus.test",p);
 expect(screen(profile)).toContain("signs=listOf(0,1,-1)");
 expect(screen(profile.replace("Hyrje","Shitje"))).toContain("signs=listOf(0,-1,-1)");
 for(const bad of ["Kodi","Stok","Sasia","Dalje"])expect(screen(profile.replace(bad,"Tjeter"))).not.toContain("Stok i pamjaftueshëm");
});
