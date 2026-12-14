import {createRelationalDataClient} from "./relational-data-client.js";
export function createRelationalPreviewBridge({projectId,port,client=createRelationalDataClient(projectId)}){
 if(!port||typeof port.postMessage!=="function"||typeof port.addEventListener!=="function")throw new TypeError("Dedicated message port required");
 const controller=new AbortController();
 let closed=false,busy=false;
 const send=message=>{if(!closed)port.postMessage(message)};
 async function receive(event){
  const m=event.data;
  if(closed||!m||typeof m!=="object"||Array.isArray(m)||m.protocol!=="xsus-relational-v1"||typeof m.id!=="string"||!/^[a-zA-Z0-9_-]{1,80}$/.test(m.id))return;
  const reply=payload=>send({protocol:"xsus-relational-v1",id:m.id,...payload});
  if(busy){reply({ok:false,error:"busy"});return;}
  if(Object.keys(m).some(k=>!["protocol","id","operation","command"].includes(k))||!["snapshot.read","transaction.commit"].includes(m.operation)||(m.operation==="snapshot.read"&&m.command!==undefined)){reply({ok:false,error:"invalid_request"});return;}
  busy=true;
  try{
   const snapshot=m.operation==="snapshot.read"?await client.read(controller.signal):await client.commit(m.command,controller.signal);
   reply({ok:true,snapshot});
  }catch(error){reply({ok:false,error:error?.status===409?"revision_conflict":"request_failed"});}
  finally{busy=false;}
 }
 port.addEventListener("message",receive);
 port.start?.();
 return Object.freeze({close(){if(closed)return;closed=true;controller.abort();port.removeEventListener("message",receive);port.close();}});
}
