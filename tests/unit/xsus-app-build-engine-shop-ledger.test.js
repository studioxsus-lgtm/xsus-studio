import {it,expect} from "vitest";
import {dynamicScreen} from "../../services/src/build-worker/android-dynamic-screen.js";
import {shopProfile} from "../../services/src/build-worker/android-finance.js";
it("validates the combined ledger before writing one snapshot",()=>{
 const screen=dynamicScreen("com.xsus.test",shopProfile);
 expect(screen).toContain("Shit dhe faturo");
 expect(screen).toContain("require(left>=0)");
 expect(screen.indexOf("try { report(next)")).toBeLessThan(screen.indexOf("file.startWrite()"));
 expect(dynamicScreen("com.xsus.test",shopProfile.replace("Hyrje","Tjera"))).not.toContain("Shit dhe faturo");
});
