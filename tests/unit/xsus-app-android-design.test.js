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

it("builds a drawer, chart and table, or puts the catalog first",()=>{
 const view=build("gold.dark.serif.side.table.round.insights.normal")[2].content;
 expect(view).toContain("NavigationDrawerItem");
 expect(view).toContain("Gjithë periudha");
 expect(view).toContain('Text("Gjendja"');
 const catalog=build("ruby.light.sans.top.grid.flat.catalog.compact")[2].content;
 expect(catalog.indexOf('Text(sheets[3].title+')).toBeLessThan(catalog.indexOf('if(hotel||clinic){',catalog.indexOf("private fun Overview(")));
});
