import {createRelationalPreviewBridge} from "./relational-preview-bridge.js";
// Call from the trusted host only, after the reviewed srcdoc has loaded.
export function attachRelationalIframe({iframe,projectId,client,expectedSource}){
 if(!iframe||iframe.tagName!=="IFRAME"||!iframe.contentWindow||!iframe.hasAttribute("sandbox")||iframe.sandbox.contains("allow-same-origin")||!iframe.sandbox.contains("allow-scripts"))throw new TypeError("Isolated preview iframe required");
 if(typeof expectedSource!=="string"||!expectedSource||iframe.srcdoc!==expectedSource||iframe.hasAttribute("src"))throw new TypeError("Reviewed preview source required");
 const channel=new MessageChannel();
 let bridge;
 try{
  bridge=createRelationalPreviewBridge({projectId,port:channel.port1,...(client?{client}:{})});
  // Sandboxed srcdoc has an opaque origin; transfer only to this exact frame.
  iframe.contentWindow.postMessage({protocol:"xsus-relational-v1",operation:"connect"},"*",[channel.port2]);
 }catch(error){bridge?.close();channel.port1.close();channel.port2.close();throw error;}
 let closed=false;
 function close(){if(closed)return;closed=true;iframe.removeEventListener("load",close);observer.disconnect();bridge.close();}
 const observer=new MutationObserver(close);
 observer.observe(iframe,{attributes:true,attributeFilter:["src","srcdoc","sandbox"]});
 iframe.addEventListener("load",close,{once:true});
 return Object.freeze({close});
}
