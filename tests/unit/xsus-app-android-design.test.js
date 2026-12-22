import {expect,it} from "vitest";
import {generatePersistentAndroidTasks as generate} from "../../services/src/build-worker/android-persistent-task-generator.js";
import {serviceProfiles} from "../../services/src/build-worker/android-finance.js";
const build=design=>generate({applicationId:"com.xsus.stay",displayName:"Stay"},{navigation:"bottom_bar",profile:serviceProfiles[0],minSdk:26,design});
it("styles the same native ledger without changing storage",()=>{
 const files=build("gold.dark.serif.top.list.round");
 expect(files[1].content).toContain("darkColorScheme");
 expect(files[2].content).toContain("0xFFEBC671");
 expect(files[2].content).toContain("Scaffold(topBar");
 expect(files[2].content).toContain("chunked(1)");
 expect(files[2].content).toContain('AtomicFile(File(context.filesDir');
 expect(()=>build("gold.dark.serif.top.list.round;")).toThrow();
});
