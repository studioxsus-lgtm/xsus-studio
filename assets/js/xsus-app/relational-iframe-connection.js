import {createRelationalPreviewBridge} from "./relational-preview-bridge.js";
export function attachRelationalIframe({iframe,projectId,client}){
 if(!iframe||iframe.tagName!=="IFRAME"||!iframe.contentWindow||!iframe.hasAttribute("sandbox")||iframe.sandbox.contains("allow-same-origin")||!iframe.sandbox.contains("allow-scripts"))throw new TypeError("Isolated preview iframe required");
 const channel=new MessageChannel();
 let bridge;
 try{
  bridge=createRelationalPreviewBridge({projectId,port:channel.port1,...(client?{client}:{})});
  // Sandboxed srcdoc has an opaque origin; transfer only to this exact frame.
  iframe.contentWindow.postMessage({protocol:"xsus-relational-v1",operation:"connect"},"*",[channel.port2]);
 }catch(error){bridge?.close();channel.port1.close();channel.port2.close();throw error;}
 let closed=false;
 function close(){if(closed)return;closed=true;iframe.removeEventListener("load",close);bridge.close();}
 iframe.addEventListener("load",close,{once:true});
 return Object.freeze({close});
}
