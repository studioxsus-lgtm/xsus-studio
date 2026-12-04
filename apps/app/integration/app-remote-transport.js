/**
 * App-owned HTTP transport for explicitly configured production gateways.
 * No Core imports, implicit fallback, or caller-selected destination.
 */
export function createAppRemoteTransport({endpoint,allowedOrigin,fetchImpl=globalThis.fetch,timeoutMs=15000}={}) {
  const url=new URL(endpoint);
  const origin=new URL(allowedOrigin);
  if(url.protocol!=="https:" || url.origin!==origin.origin ||
     url.username || url.password || url.search || url.hash ||
     origin.href!==origin.origin+"/")
    throw new TypeError("Invalid production gateway configuration.");
  if(typeof fetchImpl!=="function" || !Number.isInteger(timeoutMs) || timeoutMs<1 || timeoutMs>120000)
    throw new TypeError("Invalid transport options.");
  return Object.freeze({
    async request(payload,{token,signal}={}) {
      if(typeof token!=="string" || !token.trim() || /[\s]/.test(token))
        throw new TypeError("Access token required.");
      if(signal?.aborted) throw new Error("APP_REMOTE_CANCELLED");
      const body=JSON.stringify(payload);
      if(typeof body!=="string" || new TextEncoder().encode(body).length>65536)
        throw new TypeError("Invalid request payload.");
      const controller=new AbortController();
      let timer, onAbort;
      const cancellation=new Promise((_,reject)=>{
        onAbort=()=>{controller.abort();reject(new Error("APP_REMOTE_CANCELLED"));};
        signal?.addEventListener("abort",onAbort,{once:true});
        timer=setTimeout(()=>{controller.abort();reject(new Error("APP_REMOTE_TIMEOUT"));},timeoutMs);
      });
      try {
        return await Promise.race([cancellation,(async()=>{
          const response=await fetchImpl(url.href,{
            method:"POST",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},
            body,credentials:"omit",cache:"no-store",redirect:"error",signal:controller.signal
          });
          if(!response?.ok) throw new Error("APP_REMOTE_UNAVAILABLE");
          const result=await response.json();
          if(!result || typeof result!=="object" || Array.isArray(result) || typeof result.success!=="boolean")
            throw new Error("APP_REMOTE_INVALID_RESPONSE");
          return result;
        })()]);
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener("abort",onAbort);
      }
    }
  });
}
