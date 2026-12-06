export function attachProjectPageRuntimeBridge({frame,sync,channel,host=window}){
 if(!frame?.contentWindow||!frame.sandbox?.contains("allow-scripts")||frame.sandbox.contains("allow-same-origin")||!sync||typeof channel!=="string"||!/^[a-f0-9]{32}$/i.test(channel))throw new TypeError("Invalid preview bridge");
 const source=frame.contentWindow,busy=new Set();
 let closed=false;
 function send(m,status,payload={}){
  if(!closed&&frame.contentWindow===source)source.postMessage({protocol:"xsus-page-data-v1",channel,requestId:m.requestId,pageId:m.pageId,status,...payload},"*");
 }
 async function receive(event){
  if(closed||event.source!==source||event.origin!=="null")return;
  const m=event.data;
  if(!m||m.protocol!=="xsus-page-data-v1"||m.channel!==channel||typeof m.requestId!=="string"||!/^[a-zA-Z0-9-]{1,64}$/.test(m.requestId)||typeof m.pageId!=="string"||!/^[a-z][a-z0-9-]{0,39}$/.test(m.pageId)||!["read","save"].includes(m.operation))return;
  if(busy.has(m.pageId)){send(m,"busy");return;}
  if(busy.size>=12){send(m,"busy");return;}
  busy.add(m.pageId);
  try{
   if(m.operation==="read"){
    const snapshot=await sync.open(m.pageId);
    send(m,"ok",{rows:snapshot.rows,revision:snapshot.revision});return;
   }
   const snapshot=sync.snapshot(m.pageId),rows=m.rows;
   if(!snapshot||m.revision!==snapshot.revision||!Array.isArray(rows)||rows.length>1000||!rows.every(r=>Array.isArray(r)&&r.length===snapshot.fields.length&&r.every(v=>typeof v==="string"&&v.length<=2000))||new TextEncoder().encode(JSON.stringify(rows)).length>60000){send(m,"invalid");return;}
   await sync.save(m.pageId,rows);
   send(m,"ok",{revision:sync.snapshot(m.pageId).revision});
  }catch(error){send(m,error?.code==="migration_required"?"migration_required":error?.status===409?"conflict":"unavailable");}
  finally{busy.delete(m.pageId);}
 }
 function close(){if(closed)return;closed=true;host.removeEventListener("message",receive);frame.removeEventListener("load",close);sync.close();}
 host.addEventListener("message",receive);
 frame.addEventListener("load",close,{once:true});
 return {close};
}
