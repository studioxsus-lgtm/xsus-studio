import {migrateApplicationRows} from "./unified-app-data-migration.js";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function prepareDataRevision({snapshot,nextFields,expectedRevision}){
 if(!snapshot||typeof snapshot.artifactId!=="string"||!uuid.test(snapshot.artifactId)||!Number.isSafeInteger(snapshot.revision)||snapshot.revision<1||snapshot.revision>=Number.MAX_SAFE_INTEGER||snapshot.revision!==expectedRevision)throw new TypeError("Invalid or stale snapshot");
 const migration=migrateApplicationRows({previousFields:snapshot.fields,nextFields,rows:snapshot.rows});
 return {previous:structuredClone(snapshot),next:{artifactId:snapshot.artifactId,revision:snapshot.revision+1,fields:structuredClone(nextFields),rows:migration.rows},archived:migration.archived,requiresReview:migration.requiresReview};
}
// Storage adapter must atomically compare the revision and preserve the previous snapshot.
export async function commitDataRevision({snapshot,nextFields,expectedRevision,approved=false,storage}){
 const proposal=prepareDataRevision({snapshot,nextFields,expectedRevision});
 if(proposal.requiresReview&&approved!==true)return {status:"review_required",proposal};
 if(typeof storage?.compareAndSwap!=="function")throw new TypeError("Missing atomic storage adapter");
 const committed=await storage.compareAndSwap({artifactId:proposal.next.artifactId,expectedRevision,previous:proposal.previous,next:proposal.next,archived:proposal.archived});
 if(committed!==true)return {status:"conflict"};
 return {status:"committed",revision:proposal.next.revision};
}
