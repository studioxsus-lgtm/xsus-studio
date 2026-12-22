import {it,expect} from "vitest";
import {createHash} from "node:crypto";
import {reviewAndroidSnapshot} from "../../src/platform/xsus-app/hyper-android-review-route.js";
function review(features,options=["bottom_navigation"]){
 const specification={application:{action:"create",features,platform:"android"},database:[],design:{options},project_id:"demo",revision:1,security:null};
 return reviewAndroidSnapshot({schema_version:"1.0",operation:"project.review",source:"future-xsus-core",destination:"hyper-xsus-core",execution_authorized:false,project_id:"demo",revision:1,specification,snapshot_digest:createHash("sha256").update(JSON.stringify(specification)).digest("hex")});
}
it("reviews standalone business profiles only",()=>{
 for(const profile of ["hotel_bookings","shop_inventory","gym_memberships","salon_appointments","garage_orders","restaurant_orders"]){
  expect(review([profile]).status).toBe("accepted");
  expect(review([profile],[]).status).toBe("needs_changes");
  expect(review([profile,"payments"]).status).toBe("needs_changes");
 }
});
