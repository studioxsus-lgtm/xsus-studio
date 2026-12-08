export function createReservationRuntimeClient(channel,host=window){
 if(typeof channel!=="string"||channel.length<32||host.parent===host)throw new TypeError("Invalid runtime channel");
 const pending=new Map();
 let closed=false;
 const allowed=new Set(["resources","reservations","createResource","reserve","cancel"]);
 function receive(event){
  const m=event.data;
  if(event.source!==host.parent||!m||m.protocol!=="xsus-reservation-v1"||m.channel!==channel||!pending.has(m.id))return;
  const entry=pending.get(m.id);pending.delete(m.id);host.clearTimeout(entry.timer);
  if(m.ok===true)entry.resolve(m.data);else entry.reject(new Error("Reservation operation failed"));
 }
 host.addEventListener("message",receive);
 function request(operation,payload={}){
  if(closed||!allowed.has(operation)||pending.size>=1)return Promise.reject(new Error("Reservation runtime unavailable"));
  return new Promise((resolve,reject)=>{
   const id=host.crypto.randomUUID();
   const timer=host.setTimeout(()=>{pending.delete(id);reject(new Error("Reservation response timed out"));},15000);
   pending.set(id,{resolve,reject,timer});
   try{host.parent.postMessage({protocol:"xsus-reservation-v1",channel,id,operation,payload},"*");}
   catch(error){host.clearTimeout(timer);pending.delete(id);reject(error);}
  });
 }
 return Object.freeze({request,close(){closed=true;host.removeEventListener("message",receive);for(const entry of pending.values()){host.clearTimeout(entry.timer);entry.reject(new Error("Reservation runtime closed"));}pending.clear();}});
}
