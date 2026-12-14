import {getUserAccessToken} from "./auth-session.js";
const endpoint="https://xsus-app-build-api-staging.onrender.com/api/projects/data";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
async function request(projectId,operation,{revision,fields,rows,signal,pageId}={}){
 if(typeof projectId!=="string"||!uuid.test(projectId))throw new TypeError("Invalid project identity");
 if(pageId!==undefined&&(typeof pageId!=="string"||!/^[a-z][a-z0-9-]{0,39}$/.test(pageId)))throw new TypeError("Invalid page identity");
 if(!["initialize","latest"].includes(operation)&&(!Number.isSafeInteger(revision)||revision<1))throw new TypeError("Invalid revision");
 if(!["read","latest","records.commit"].includes(operation)&&(!Array.isArray(fields)||fields.length<1||fields.length>20))throw new TypeError("Invalid fields");
 if(operation==="records.commit"&&(!Array.isArray(rows)||rows.length>1000||!rows.every(row=>Array.isArray(row)&&row.length<=20&&row.every(value=>typeof value==="string"&&value.length<=2000))))throw new TypeError("Invalid records");
 const token=await getUserAccessToken();
 if(!token)throw new Error("Authentication required");
 const body=JSON.stringify({projectId,operation,...(pageId===undefined?{}:{pageId}),...(!["initialize","latest"].includes(operation)?{revision}:{}),...(!["read","latest","records.commit"].includes(operation)?{fields}:{}),...(operation==="records.commit"?{rows}:{})});
 if(new TextEncoder().encode(body).length>65536)throw new RangeError("Request too large");
 const response=await fetch(endpoint,{method:"POST",mode:"cors",cache:"no-store",credentials:"omit",redirect:"error",headers:{authorization:"Bearer "+token,"content-type":"application/json"},body,signal:signal?AbortSignal.any([signal,AbortSignal.timeout(20000)]):AbortSignal.timeout(20000)});
 const result=await response.json();
 if(!response.ok)throw Object.assign(new Error("Project data request failed"),{status:response.status,code:typeof result?.error==="string"?result.error:"request_failed"});
 if(!result||typeof result!=="object"||Array.isArray(result))throw new Error("Invalid project data response");
 if(["read","latest"].includes(operation)&&(result.snapshot?.artifactId!==projectId.toLowerCase()||!Number.isSafeInteger(result.snapshot?.revision)||result.snapshot.revision<1||(operation==="read"&&result.snapshot.revision!==revision)))throw new Error("Unexpected snapshot identity");
 return result;
}
export const initializeProjectData=(projectId,fields,signal)=>request(projectId,"initialize",{fields,signal});
export const readProjectData=(projectId,revision,signal)=>request(projectId,"read",{revision,signal});
export const previewProjectMigration=(projectId,revision,fields,signal)=>request(projectId,"migration.preview",{revision,fields,signal});
export const commitProjectMigration=(projectId,revision,fields,signal)=>request(projectId,"migration.commit",{revision,fields,signal});

export const commitProjectRecords=(projectId,revision,rows,signal)=>request(projectId,"records.commit",{revision,rows,signal});

export const readLatestProjectData=(projectId,signal)=>request(projectId,"latest",{signal});

export function createPageDataClient(pageId){
 if(typeof pageId!=="string"||!/^[a-z][a-z0-9-]{0,39}$/.test(pageId))throw new TypeError("Invalid page identity");
 return {
  initialize:(projectId,fields,signal)=>request(projectId,"initialize",{pageId,fields,signal}),
  read:(projectId,revision,signal)=>request(projectId,"read",{pageId,revision,signal}),
  latest:(projectId,signal)=>request(projectId,"latest",{pageId,signal}),
  commit:(projectId,revision,rows,signal)=>request(projectId,"records.commit",{pageId,revision,rows,signal}),
  previewMigration:(projectId,revision,fields,signal)=>request(projectId,"migration.preview",{pageId,revision,fields,signal}),
  commitMigration:(projectId,revision,fields,signal)=>request(projectId,"migration.commit",{pageId,revision,fields,signal})
 };
}
