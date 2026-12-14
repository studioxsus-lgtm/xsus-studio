import {createProjectDataSync} from "./project-data-sync.js";
import {attachProjectDataRuntimeBridge} from "./project-data-runtime-bridge.js";
// Call only after a trusted generated preview has loaded. Channel must be
// embedded in that preview by the trusted host before navigation.
export async function openProjectDataPreviewSession({frame,projectId,revision,channel,onState}){
 if(!frame?.sandbox?.contains("allow-scripts")||frame.sandbox.contains("allow-same-origin"))throw new TypeError("Opaque preview sandbox required");
 if(typeof channel!=="string"||!/^[a-f0-9]{32}$/i.test(channel))throw new TypeError("Invalid channel");
 const sync=createProjectDataSync({projectId,onState});
 let bridge,closed=false;
 const close=()=>{if(closed)return;closed=true;frame.removeEventListener("load",close);bridge?.close();sync.close();};
 frame.addEventListener("load",close,{once:true});
 try{
  const snapshot=await sync.load(revision);
  if(closed)throw new Error("Preview changed");
  bridge=attachProjectDataRuntimeBridge({frame,sync,channel});
  return {close,revision:snapshot.revision,getPending:()=>sync.getPending()};
 }catch(error){close();throw error;}
}
export function createPreviewDataChannel(){
 return Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,"0")).join("");
}
