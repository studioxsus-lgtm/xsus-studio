import {describe,it,expect} from "vitest";
import {reserveResource} from "../../services/src/build-worker/reservation-transaction.js";
function repository(){
 const data=new Map(), queues=new Map();
 return {withProjectTransaction(scope,fn){
  const key=JSON.stringify([scope.ownerId,scope.projectId]);
  const run=(queues.get(key)||Promise.resolve()).then(async()=>{
   const bookings=data.get(key)||[];
   return fn({listResources:async()=>[{id:"table",capacity:4}],listBookings:async()=>bookings.slice(),insertBooking:async b=>{bookings.push(b);data.set(key,bookings);return b;}});
  });
  queues.set(key,run.catch(()=>{}));return run;
 }};
}
const scope={ownerId:"owner",projectId:"project"};
const request={resourceId:"table",start:1000,end:2000,party:2,customer:"Client"};
describe("reservation transaction contract",()=>{
 it("serializes competing reservations through repository contract",async()=>{
  const repo=repository();
  const results=await Promise.all(Array.from({length:20},()=>reserveResource(repo,scope,request)));
  expect(results.filter(x=>x.status==="confirmed")).toHaveLength(1);
  expect(results.filter(x=>x.status==="conflict")).toHaveLength(19);
 });
 it("allows adjacent intervals",async()=>{
  const repo=repository();await reserveResource(repo,scope,request);
  expect((await reserveResource(repo,scope,{...request,start:2000,end:3000})).status).toBe("confirmed");
 });
 it("isolates owners and projects",async()=>{
  const repo=repository();await reserveResource(repo,scope,request);
  expect((await reserveResource(repo,{...scope,ownerId:"other"},request)).status).toBe("confirmed");
  expect((await reserveResource(repo,{...scope,projectId:"other"},request)).status).toBe("confirmed");
 });
 it("rejects capacity overflow",async()=>expect((await reserveResource(repository(),scope,{...request,party:5})).status).toBe("conflict"));
 it("rejects invalid intervals",async()=>await expect(reserveResource(repository(),scope,{...request,end:1000})).rejects.toThrow());
 it("rejects missing owner",async()=>await expect(reserveResource(repository(),{projectId:"project"},request)).rejects.toThrow());
});
