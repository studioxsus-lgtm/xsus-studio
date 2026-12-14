import {createReservationDatabaseAdapter} from "./reservation-database-adapter.js";
export function attachReservationRuntimeBridge({client,projectId,frame,channel,target=window}){
 if(!frame||typeof channel!=="string"||channel.length<32)throw new TypeError("Invalid runtime binding");
 const adapter=createReservationDatabaseAdapter(client,projectId);
 let active=true,busy=false;
 const operations={resources:()=>adapter.listResources(),reservations:()=>adapter.listReservations(),createResource:p=>adapter.createResource(p),reserve:p=>adapter.reserve(p),cancel:p=>adapter.cancel(p.id)};
 async function receive(event){
  const source=frame.contentWindow;
  const m=event.data;
  if(!active||!source||event.source!==source||!m||m.protocol!=="xsus-reservation-v1"||m.channel!==channel||typeof m.id!=="string"||m.id.length>100||!Object.hasOwn(operations,m.operation))return;
  const reply=(result)=>{if(active&&frame.contentWindow===source)source.postMessage({protocol:"xsus-reservation-v1",channel,id:m.id,...result},"*");};
  if(busy){reply({ok:false,error:"busy"});return;}
  busy=true;
  try{const data=await operations[m.operation](m.payload??{});reply({ok:true,data});}
  catch{reply({ok:false,error:"operation_failed"});}
  finally{busy=false;}
 }
 target.addEventListener("message",receive);
 return ()=>{active=false;target.removeEventListener("message",receive);};
}
