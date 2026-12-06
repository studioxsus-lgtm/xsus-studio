import {prepareDataRevision} from "../build-worker/unified-app-data-lifecycle.js";
import {migrateApplicationRows} from "../build-worker/unified-app-data-migration.js";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function createUnifiedProjectDataHandler({forRequest}){
 if(typeof forRequest!=="function")throw new TypeError("Storage composition required");
 return async function handle({authorization,body}){
  if(!body||typeof body.projectId!=="string"||!uuid.test(body.projectId))return {status:400,body:{error:"invalid_project"}};
  const id=body.projectId.toLowerCase();
  const pageId=body.pageId;
  if(pageId!==undefined&&(typeof pageId!=="string"||!/^[a-z][a-z0-9-]{0,39}$/.test(pageId)))return {status:400,body:{error:"invalid_page"}};
  try{
   const storage=forRequest(authorization,pageId);
   if(body.operation==="initialize"){
    const fields=body.fields;
    migrateApplicationRows({previousFields:fields,nextFields:fields,rows:[]});
    const ok=await storage.initialize({authorization,snapshot:{artifactId:id,revision:1,fields,rows:[]}});
    return {status:ok?201:409,body:{status:ok?"created":"conflict"}};
   }
   if(body.operation==="latest"){
    const record=await storage.latest({authorization,artifactId:id});
    return record?{status:200,body:{snapshot:record.snapshot}}:{status:404,body:{error:"revision_not_found"}};
   }
   if(!Number.isSafeInteger(body.revision)||body.revision<1)return {status:400,body:{error:"invalid_revision"}};
   if(!["read","migration.preview","migration.commit","records.commit"].includes(body.operation))return {status:400,body:{error:"unsupported_operation"}};
   const record=await storage.read({authorization,artifactId:id,revision:body.revision});
   if(!record)return {status:404,body:{error:"revision_not_found"}};
   if(body.operation==="read")return {status:200,body:{snapshot:record.snapshot}};
   if(body.operation==="records.commit"){
    const previous=record.snapshot;
    if(previous.revision!==body.revision||previous.artifactId!==id||previous.revision>=Number.MAX_SAFE_INTEGER)throw new TypeError("Invalid snapshot");
    migrateApplicationRows({previousFields:previous.fields,nextFields:previous.fields,rows:body.rows});
    for(const row of body.rows)for(let i=0;i<previous.fields.length;i++){
     const field=previous.fields[i],value=row[i];
     if(field.required===true&&!value.trim())throw new TypeError("Required field");
     if(field.type==="checkbox"&&!["true","false"].includes(value))throw new TypeError("Invalid checkbox");
     if(field.type==="number"&&value!==""&&(!value.trim()||!Number.isFinite(Number(value))))throw new TypeError("Invalid number");
    }
    const next={...previous,revision:previous.revision+1,rows:body.rows};
    const committed=await storage.compareAndSwap({authorization,transition:{artifactId:id,expectedRevision:body.revision,previous,next,archived:[]}});
    return {status:committed?200:409,body:{status:committed?"committed":"conflict",...(committed?{revision:next.revision}:{})}};
   }
   const proposal=prepareDataRevision({snapshot:record.snapshot,nextFields:body.fields,expectedRevision:body.revision});
   if(body.operation==="migration.commit"){
    if(proposal.requiresReview)return {status:409,body:{error:"review_required"}};
    const committed=await storage.compareAndSwap({authorization,transition:{artifactId:id,expectedRevision:body.revision,previous:proposal.previous,next:proposal.next,archived:proposal.archived}});
    return {status:committed?200:409,body:{status:committed?"committed":"conflict",...(committed?{revision:proposal.next.revision}:{})}};
   }
   return {status:200,body:{status:"draft",requiresReview:proposal.requiresReview,next:proposal.next,archived:proposal.archived}};
  }catch(e){const status=[401,403].includes(e?.statusCode)?e.statusCode:e instanceof TypeError?400:503;return {status,body:{error:status===503?"storage_unavailable":status===400?"invalid_request":"access_denied"}};}
 };
}
