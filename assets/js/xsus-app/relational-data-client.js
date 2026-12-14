import {getUserAccessToken} from "./auth-session.js";
const endpoint="https://xsus-app-build-api-staging.onrender.com/api/projects/relational-data";
export function createRelationalDataClient(projectId){
 if(typeof projectId!=="string"||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(projectId))throw new TypeError("Invalid project identity");
 async function request(operation,command,signal){
  const body=JSON.stringify({projectId,operation,...(command===undefined?{}:{command})});
  if(new TextEncoder().encode(body).length>65536)throw new RangeError("Request too large");
  const token=await getUserAccessToken();
  if(!token)throw new Error("Authentication required");
  const response=await fetch(endpoint,{method:"POST",mode:"cors",cache:"no-store",credentials:"omit",redirect:"error",headers:{authorization:"Bearer "+token,"content-type":"application/json"},body,signal:signal?AbortSignal.any([signal,AbortSignal.timeout(20000)]):AbortSignal.timeout(20000)});
  if(response.status===409)throw Object.assign(new Error("Revision conflict"),{code:"revision_conflict",status:409});
  if(!response.ok)throw Object.assign(new Error("Relational data unavailable"),{status:response.status});
  const {snapshot}=await response.json();
  if(!snapshot||!Number.isSafeInteger(snapshot.revision)||snapshot.revision<0||!snapshot.records||typeof snapshot.records!=="object"||Array.isArray(snapshot.records))throw new Error("Invalid snapshot");
  if(command&&snapshot.revision!==command.expectedRevision+1)throw new Error("Unexpected revision");
  return snapshot;
 }
 return Object.freeze({read:signal=>request("snapshot.read",undefined,signal),commit:(command,signal)=>{
  if(!command||!Number.isSafeInteger(command.expectedRevision)||command.expectedRevision<0||!["insert","update","delete"].includes(command.operation))throw new TypeError("Invalid transaction");
  return request("transaction.commit",command,signal);
 }});
}
