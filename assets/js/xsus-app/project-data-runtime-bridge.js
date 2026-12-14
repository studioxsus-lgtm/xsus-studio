// Attach only to a trusted generated preview with an opaque sandbox origin.
export function attachProjectDataRuntimeBridge({frame,sync,channel,host=window}){
 if(!frame?.contentWindow||!sync||typeof channel!=="string"||!/^[a-f0-9]{32}$/i.test(channel))throw new TypeError("Invalid runtime bridge");
 const source=frame.contentWindow;
 let closed=false,busy=false;
 const send=(requestId,status,payload={})=>{if(!closed&&frame.contentWindow===source)source.postMessage({protocol:"xsus-data-v1",channel,requestId,status,...payload},"*");};
 async function receive(event){
  if(closed||event.source!==source||event.origin!=="null")return;
  const m=event.data;
  if(!m||m.protocol!=="xsus-data-v1"||m.channel!==channel||typeof m.requestId!=="string"||!/^[a-zA-Z0-9-]{1,64}$/.test(m.requestId))return;
  if(busy){send(m.requestId,"busy");return;}
  if(m.operation==="read"){
   const snapshot=sync.getSnapshot();
   send(m.requestId,snapshot?"ok":"unavailable",snapshot?{rows:snapshot.rows,revision:snapshot.revision}:{});return;
  }
  if(m.operation!=="save")return;
  const rows=m.rows,snapshot=sync.getSnapshot();
  if(!snapshot||m.revision!==snapshot.revision||!Array.isArray(rows)||rows.length>1000||!rows.every(r=>Array.isArray(r)&&r.length===snapshot.fields.length&&r.every(v=>typeof v==="string"&&v.length<=2000))||new TextEncoder().encode(JSON.stringify(rows)).length>60000){send(m.requestId,"invalid");return;}
  busy=true;
  try{await sync.save(rows);send(m.requestId,"ok",{revision:sync.getSnapshot().revision});}
  catch(e){send(m.requestId,e?.status===409?"conflict":"unsaved");}
  finally{busy=false;}
 }
 host.addEventListener("message",receive);
 const close=()=>{closed=true;host.removeEventListener("message",receive);frame.removeEventListener("load",close);};
 frame.addEventListener("load",close,{once:true});
 return {close};
}
