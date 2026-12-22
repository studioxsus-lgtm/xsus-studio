import {it,expect} from "vitest";
import {createHash} from "node:crypto";
import {reviewAndroidSnapshot} from "../../src/platform/xsus-app/hyper-android-review-route.js";

function request(features, options=["bottom_navigation"], database=[]){
 const specification={application:{action:"create",features,platform:"android"},database,design:{options},project_id:"test",revision:2,security:null};
 return {schema_version:"1.0",operation:"project.review",source:"future-xsus-core",destination:"hyper-xsus-core",execution_authorized:false,project_id:"test",revision:2,specification,snapshot_digest:createHash("sha256").update(JSON.stringify(specification)).digest("hex")};
}
for(const profile of ["hotel_bookings","shop_inventory","gym_memberships","salon_appointments","garage_orders"]){
 it("reviews only the standalone bottom-navigation profile "+profile,()=>{
  const valid=request([profile]);
  expect(reviewAndroidSnapshot(valid).status).toBe("accepted");
  expect(reviewAndroidSnapshot(request([profile],[])).status).toBe("needs_changes");
  expect(reviewAndroidSnapshot(request([profile,"payments"])).status).toBe("needs_changes");
  expect(reviewAndroidSnapshot(request([profile],undefined,["remote"])).status).toBe("needs_changes");
  valid.specification.application.features.push("search");
  expect(()=>reviewAndroidSnapshot(valid)).toThrow();
 });
}
it("keeps legacy task and restaurant review and rejects unknown profiles",()=>{
 for(const profile of ["restaurant_orders","task_management"]) expect(reviewAndroidSnapshot(request([profile],[])).status).toBe("accepted");
 expect(reviewAndroidSnapshot(request(["unknown"])).status).toBe("needs_changes");
});

it("reviews combinations without accepting duplicates, mixed tasks or extra features",()=>{
 const check=features=>reviewAndroidSnapshot(request(features));
 expect(check(["hotel_bookings","shop_inventory"]).status).toBe("accepted");
 expect(check(["salon_appointments","gym_memberships","shop_inventory"]).status).toBe("accepted");
 for(const bad of ["payments","task_management","restaurant_orders","hotel_bookings"])
  expect(check(["hotel_bookings",bad]).status).toBe("needs_changes");
});

it("reviews only valid standalone forms",()=>{
 const check=features=>reviewAndroidSnapshot(request(features));
 const profile="forms_v1:Libra(Titulli:text,Autori:text,Kopje:number);Huazime(Lexuesi:text,Libri:text,Afati:date)";
 expect(check([profile]).status).toBe("accepted");
 for(const bad of [[profile,"shop_inventory"],["forms_v1:X(a:code)"],["forms_v1:A(X:text,x:text)"]])
  expect(check(bad).status).toBe("needs_changes");
});
