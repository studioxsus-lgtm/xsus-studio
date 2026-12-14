// Use the existing authenticated Supabase client; never a service-role key.
export function createReservationDatabaseAdapter(client,projectId){
 if(!client||typeof client.from!=="function"||typeof projectId!=="string"||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(projectId))throw new TypeError("Invalid project");
 const resources="xsus_app_resources", reservations="xsus_app_reservations";
 async function read(query){const {data,error}=await query;if(error)throw new Error("Reservation database operation failed");return data;}
 return Object.freeze({
  listResources:()=>read(client.from(resources).select("id,label,capacity").eq("project_id",projectId).order("id")),
  listReservations:()=>read(client.from(reservations).select("id,resource_id,customer,party,starts_at,ends_at").eq("project_id",projectId).order("starts_at")),
  async createResource({label,capacity}){
   if(typeof label!=="string"||!label.trim()||label.trim().length>120||!Number.isInteger(capacity)||capacity<1||capacity>100)throw new TypeError("Invalid resource");
   return read(client.from(resources).insert({project_id:projectId,label:label.trim(),capacity}).select("id,label,capacity").single());
  },
  async reserve({resourceId,customer,party,start,end}){
   if(typeof resourceId!=="string"||typeof customer!=="string"||!customer.trim()||customer.trim().length>120||!Number.isInteger(party)||party<1||party>100||!Number.isSafeInteger(start)||!Number.isSafeInteger(end)||start>=end)throw new TypeError("Invalid reservation");
   const {data,error}=await client.from(reservations).insert({project_id:projectId,resource_id:resourceId,customer:customer.trim(),party,starts_at:new Date(start).toISOString(),ends_at:new Date(end).toISOString()}).select("id,resource_id,customer,party,starts_at,ends_at").single();
   if(error?.code==="23P01")return {status:"conflict"};
   if(error?.code==="23514")return {status:"invalid_capacity_or_interval"};
   if(error)throw new Error("Reservation database operation failed");
   return {status:"confirmed",booking:data};
  },
  async cancel(id){
   if(typeof id!=="string"||!id)throw new TypeError("Invalid reservation ID");
   const rows=await read(client.from(reservations).delete().eq("project_id",projectId).eq("id",id).select("id"));
   return {status:rows?.length===1?"cancelled":"not_found"};
  }
 });
}
