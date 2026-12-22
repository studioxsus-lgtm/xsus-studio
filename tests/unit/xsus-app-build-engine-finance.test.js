import {it,expect} from "vitest";
import {dynamicScreen} from "../../services/src/build-worker/android-dynamic-screen.js";
import {financeProfile} from "../../services/src/build-worker/android-finance.js";
it("limits financial rules to the complete contract",()=>{
 const screen=p=>dynamicScreen("com.xsus.test",p);
 expect(screen(financeProfile)).toContain("longValueExact()");
 expect(screen(financeProfile)).toContain("application/pdf");
 expect(screen(financeProfile.replace("Pagesa","Tjera"))).not.toContain("finance-v1");
});
