import {it,expect} from "vitest";
import {dynamicScreen} from "../../services/src/build-worker/android-dynamic-screen.js";
import {serviceProfiles} from "../../services/src/build-worker/android-finance.js";
it("validates the booking or order before a single invoice write",()=>{
 for(const profile of serviceProfiles){
 const screen=dynamicScreen("com.xsus.test",profile);
 expect(screen).toContain("Regjistro dhe faturo");
 expect(screen).toContain("it.first<end && start<it.second");
 expect(screen.indexOf("try { report(next)")).toBeLessThan(screen.indexOf("file.startWrite()"));
 expect(dynamicScreen("com.xsus.test",profile.replace("Pagesa","Tjera"))).not.toContain("Regjistro dhe faturo");
 }
});
