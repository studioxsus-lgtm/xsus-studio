import {createSupabaseRestReviewClient} from "./supabase-rest-review-client.js";
import {createApplicationFileStorage} from "../build-worker/unified-app-file-storage.js";
import {createOwnerScopedStorage} from "../build-worker/unified-app-owner-storage.js";
// Project UUID is the storage identity; never accept an independent artifact ID from a browser.
export function createUnifiedProjectStorage({url,publishableKey,root,fetchImpl=fetch}){
 return function forRequest(authorization,pageId){
  const storage=createApplicationFileStorage(root,{pageId});
  const token=typeof authorization==="string"?/^Bearer ([A-Za-z0-9._~+/-]+=*)$/.exec(authorization)?.[1]:null;
  if(!token||token.length<16||token.length>8192)throw Object.assign(new Error("Authentication required"),{statusCode:401});
  const client=createSupabaseRestReviewClient({url,publishableKey,accessToken:token,fetchImpl});
  return createOwnerScopedStorage({storage,
   async verifyUser(header){
    if(header!==authorization)return null;
    const result=await client.auth.getUser(token);
    return result.error?null:{userId:result.data?.user?.id};
   },
   async ownsArtifact({userId,artifactId}){
    const {data,error}=await client.from("xsus_builder_projects").select("id,owner_id").eq("id",artifactId).eq("owner_id",userId).maybeSingle();
    return !error&&data?.id===artifactId&&data?.owner_id===userId;
   }
  });
 };
}
