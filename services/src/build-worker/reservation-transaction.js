import {availableResources} from "./resource-scheduling.js";
// Server-side transaction contract. The repository implementation MUST serialize
// transactions for the same owner/project, including across server processes.
export async function reserveResource(repository,scope,request){
 if(!scope||typeof scope.ownerId!=="string"||!scope.ownerId||typeof scope.projectId!=="string"||!scope.projectId||!request||typeof request.resourceId!=="string"||typeof request.customer!=="string"||!request.customer.trim()||request.customer.length>120)throw new TypeError("Invalid reservation");
 const {resourceId,start,end,party,customer}=request;
 return repository.withProjectTransaction({ownerId:scope.ownerId,projectId:scope.projectId},async tx=>{
  const resources=await tx.listResources();
  const bookings=await tx.listBookings();
  if(!availableResources(resources,bookings,{start,end,party}).includes(resourceId))return {status:"conflict"};
  const booking=await tx.insertBooking({resourceId,start,end,party,customer:customer.trim()});
  return {status:"confirmed",booking};
 });
}
