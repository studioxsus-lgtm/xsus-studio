import {createAppRemoteTransport} from "./app-remote-transport.js";

/** Explicit remote mode. Credentials are obtained per request, never persisted. */
export function createRemoteAppIntelligence({ai,hyper,getAccessToken}={}) {
  if(typeof getAccessToken!=="function") throw new TypeError("Token provider required.");
  const aiTransport=createAppRemoteTransport(ai);
  const hyperTransport=createAppRemoteTransport(hyper);
  const lifecycle=new AbortController();
  let closed=false;
  async function send(transport,payload){
    if(closed) throw new Error("APP_INTELLIGENCE_CLOSED");
    const token=await getAccessToken();
    if(closed) throw new Error("APP_INTELLIGENCE_CLOSED");
    return transport.request(payload,{token,signal:lifecycle.signal});
  }
  return Object.freeze({
    processRequest(input={}){
      if(!input || typeof input!=="object" || Array.isArray(input)) throw new TypeError("Invalid AI request.");
      if(typeof input.query!=="string"||!input.query.trim()||input.query.length>8000) throw new TypeError("Invalid AI query.");
      const language=input.language==="auto"?undefined:input.language;
      return send(aiTransport,{operation:"intelligence.process",input:{query:input.query,...(language===undefined?{}:{language})}});
    },
    retrieveKnowledge(query,options={}){
      if(typeof query!=="string" || !query.trim()) throw new TypeError("Nonempty query required.");
      if(query.length>8000||!options||typeof options!=="object"||Array.isArray(options)) throw new TypeError("Invalid retrieval request.");
      return send(hyperTransport,{operation:"knowledge.retrieve",query:query.trim(),options:{...(options.limit===undefined?{}:{limit:options.limit}),...(options.language===undefined||options.language==="auto"?{}:{language:options.language}),...(options.includeRelated===undefined?{}:{includeRelated:options.includeRelated})}});
    },
    getStatus(){
      return Object.freeze({mode:"remote",configured:!closed,connected:false,verification:"not_probed",knowledgeIntegration:false});
    },
    close(){if(!closed){closed=true;lifecycle.abort();}}
  });
}
