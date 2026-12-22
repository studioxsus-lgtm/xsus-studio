import {it,expect} from "vitest";
import {generateAndroidGradleProject} from "../../services/src/build-worker/android-gradle-generator.js";
const target={applicationId:"com.xsus.business",displayName:"XSUS"};
for(const [profile,marker] of [["hotel_bookings","start < it.end"],["shop_inventory","stock-1"],["gym_memberships","plusMonths(1)"],["salon_appointments","start < it.finish && it.start < finish"],["garage_orders","it.b == plate && it.count < 3"]]){
 it("builds "+profile+" with its own local store and controls",()=>{
  const files=generateAndroidGradleProject(target,{navigation:"bottom_bar",profile});
  const screen=files.find(f=>f.path.endsWith("/AppScreen.kt")).content;
  expect(screen).toContain(marker);
  expect(screen).toContain(profile+"-v1.json");
  expect(screen).not.toContain("TaskStore");
  expect(()=>generateAndroidGradleProject(target,{profile,navigation:"single_screen"})).toThrow();
  expect(()=>generateAndroidGradleProject(target,{profile,navigation:"bottom_bar",minSdk:25})).toThrow();
 });
}
