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

it("emits only selected modules, with isolated storage and no extra pages",()=>{
 const ids=["hotel_bookings","shop_inventory","gym_memberships","salon_appointments","garage_orders"];
 for(let mask=1;mask<32;mask++){
  const modules=ids.filter((_,i)=>mask&(1<<i));
  if(modules.length<2)continue;
  const files=generateAndroidGradleProject(target,{navigation:"bottom_bar",profile:modules.join("+")});
  const screens=files.filter(f=>f.path.endsWith("/AppScreen.kt"));
  expect(screens).toHaveLength(modules.length+1);
  expect(new Set(files.map(f=>f.path)).size).toBe(files.length);
  for(const id of ids)expect(screens.some(f=>f.content.includes(id+"-v1.json"))).toBe(modules.includes(id));
 }
 for(const profile of ["shop_inventory+shop_inventory","hotel_bookings+unknown","salon_appointments+","shop_inventory+task_management"])
  expect(()=>generateAndroidGradleProject(target,{navigation:"bottom_bar",profile})).toThrow();
});
