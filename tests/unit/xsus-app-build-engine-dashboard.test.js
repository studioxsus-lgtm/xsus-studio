import {it,expect} from "vitest";
import {financeBody} from "../../services/src/build-worker/android-finance.js";
it("exposes calendars, work queues and product actions in generated Compose",()=>{
 for(const marker of ["Kalendari i dhomave","Agjenda e ditës","Tavolinat dhe porositë","Punët në servis","Shporta","progress-","selected=code"]) expect(financeBody).toContain(marker);
});
