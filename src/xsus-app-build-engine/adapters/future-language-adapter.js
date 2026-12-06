import {validateProjectContext} from "./project-context.js";
import {assertLanguageAdapter} from "./contracts.js";
export const LANGUAGE_SPEC_VERSION="1.0.0";
const SUPPORTED_LANGUAGES=Object.freeze(["en","sq","fr"]);
const DETAIL_FIELDS=Object.freeze(["goals","requirements","constraints","entities","relationships","userRoles","workflows","ambiguities","assumptions","acceptanceCriteria"]);
function validateDetails(spec) {
  const details={};
  for(const field of DETAIL_FIELDS){
    if(!Object.hasOwn(spec,field)) continue;
    const values=spec[field];
    if(!Array.isArray(values)||values.length>200||!values.every(v=>typeof v==="string"&&v.trim()&&v.length<=2000)) throw new TypeError("Invalid language specification field: "+field);
    details[field]=Object.freeze([...new Set(values.map(v=>v.trim()))]);
  }
  if(Object.hasOwn(spec,"dependencies")){
    if(!Array.isArray(spec.dependencies)||spec.dependencies.length>1000)throw new TypeError("Invalid dependencies");
    details.dependencies=Object.freeze(spec.dependencies.map(edge=>{
      if(!edge||!["feature","requires"].every(k=>typeof edge[k]==="string"&&edge[k].trim()&&edge[k].length<=2000))throw new TypeError("Invalid dependency edge");
      return Object.freeze({feature:edge.feature,requires:edge.requires});
    }));
  }
  return details;
}
function validateSpec(spec) {
  if (!spec || typeof spec!=="object" || Array.isArray(spec)) throw new TypeError("Language engine must return an object");
  if (typeof spec.intent!=="string" || !spec.intent.trim() || spec.intent.length>4000) throw new TypeError("Language spec requires intent");
  if (!Array.isArray(spec.features) || spec.features.length>200 || !spec.features.every(x=>typeof x==="string" && x.trim().length>0 && x.length<=2000)) throw new TypeError("Language spec requires string features");
  return Object.freeze({version:LANGUAGE_SPEC_VERSION,intent:spec.intent.trim(),features:Object.freeze([...spec.features]),language:spec.language??"en",...validateDetails(spec)});
}
export function createFutureLanguageAdapter({engine,timeoutMs=10000}={}) {
  if (!engine || typeof engine.interpret!=="function") throw new TypeError("Future XSUS language engine must implement interpret");
  if (!Number.isSafeInteger(timeoutMs) || timeoutMs<1 || timeoutMs>120000) throw new RangeError("Invalid adapter timeout");
  return assertLanguageAdapter(Object.freeze({
    async normalize(input,{signal}={}) {
      if (!input || typeof input.prompt!=="string" || !input.prompt.trim() || input.prompt.length>50000) throw new TypeError("Valid prompt required");
      if (signal?.aborted) throw new Error("Language normalization cancelled");
      const projectContext=input.projectContext===undefined?null:validateProjectContext(input.projectContext,input.projectId);
      const controller=new AbortController();
      const onAbort=()=>controller.abort();
      signal?.addEventListener?.("abort",onAbort,{once:true});
      const timer=setTimeout(()=>controller.abort(),timeoutMs);
      try {
        const spec=await new Promise((resolve,reject)=>{
          const abort=()=>reject(new Error("Language normalization aborted or timed out"));
          controller.signal.addEventListener("abort",abort,{once:true});
          Promise.resolve().then(()=>engine.interpret({text:input.prompt,allowedLanguages:SUPPORTED_LANGUAGES,...(projectContext?{projectContext}:{})},{signal:controller.signal})).then(resolve,reject).finally(()=>controller.signal.removeEventListener("abort",abort));
          if(controller.signal.aborted) abort();
        });
        if (controller.signal.aborted) throw new Error("Language normalization aborted or timed out");
        const validated=validateSpec(spec);
        if (!SUPPORTED_LANGUAGES.includes(validated.language)) throw new TypeError("Unsupported language");
        return Object.freeze({...input,specification:validated});
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener?.("abort",onAbort);
      }
    }
  }));
}
