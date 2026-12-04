/**
 * XSUS App browser controller. Keeps App Engine and XSUS AI Core separate.
 * All architecture and intelligence requests use the App Engine bridge.
 */
import {processXsusAppRequest,getXsusAppBridgeStatus} from "./xsus-app-bridge.js";

export function createXsusAppController({
  documentRef=globalThis.document,
  processApp=processXsusAppRequest,
  getStatus=getXsusAppBridgeStatus
}={}){
  const find=id=>documentRef.getElementById(id);
  const form=find("app-form"),prompt=find("prompt"),platform=find("platform");
  const button=find("generate-button"),result=find("result"),message=find("message");
  const dot=find("status-dot"),statusText=find("status-text"),metric=find("bridge-metric");
  if([form,prompt,platform,button,result,message,dot,statusText,metric].some(x=>!x))
    throw new TypeError("XSUS App interface is incomplete.");
  let busy=false;
  function status(){
    try{
      const state=getStatus();
      const connected=state?.connected===true;
      dot.className=connected?"xsus-status-dot xsus-status-active":"xsus-status-dot";
      statusText.textContent=connected?"XSUS App Engine connected.":"XSUS App Engine not connected.";
      metric.textContent=connected?"Connected":"Inactive";
    }catch{
      dot.className="xsus-status-dot";
      statusText.textContent="Bridge status unavailable.";
      metric.textContent="Unavailable";
    }
  }
  async function submit(event){
    event?.preventDefault?.();
    if(busy)return;
    const text=prompt.value.trim();
    if(!text){message.textContent="Please enter an application description.";return;}
    busy=true;button.disabled=true;button.textContent="Processing...";
    message.textContent="Building architecture with XSUS App Engine...";
    try{
      const app=await processApp({
        prompt:text,platform:platform.value,useIntelligence:true,retrieveKnowledge:true
      });
      const intelligence=app?.data?.modules?.intelligence;
      const ai=intelligence?.success===true
        ? {status:"completed",response:intelligence}
        : {status:"unavailable"};
      result.textContent=JSON.stringify({app,ai},null,2);
      if(app?.success===true){
        message.textContent="XSUS App architecture and intelligence completed.";
      }else if(app?.data?.architecture){
        message.textContent="Architecture available; one or more App modules failed.";
      }else{
        message.textContent="XSUS App Engine could not complete the request.";
      }
    }catch{
      result.textContent=JSON.stringify({success:false,error:{code:"APP_REQUEST_FAILED"}},null,2);
      message.textContent="XSUS App Engine request failed.";
    }finally{
      busy=false;button.disabled=false;
      button.textContent="Generate Application Architecture →";
      status();
    }
  }
  form.addEventListener("submit",submit);
  status();
  return Object.freeze({dispose(){form.removeEventListener("submit",submit);}});
}
if(typeof document!=="undefined" && document.getElementById("app-form"))
  createXsusAppController();
