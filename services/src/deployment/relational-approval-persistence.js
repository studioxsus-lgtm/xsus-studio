import {validateUnifiedAppSpec} from "../build-worker/unified-app-spec.js";
const uuid=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export function createRelationalApprovalPersistence({query}={}){
 if(typeof query!=="function")throw new TypeError("Dedicated approval query required");
 function check(scope){if(![scope.ownerId,scope.projectId,scope.reviewerId,scope.reviewId].every(uuid))throw new TypeError("Invalid approval scope");}
 return Object.freeze({
 async approve(scope){
  check(scope);
  const spec=validateUnifiedAppSpec(scope.spec);
  if(!spec.relations?.length)throw new TypeError("Relational specification required");
  const result=await query("INSERT INTO public.xsus_relational_reviewed_specs(owner_id,project_id,status,spec) VALUES ($1,$2,'approved',$3::jsonb) ON CONFLICT (owner_id,project_id) DO NOTHING RETURNING project_id",[scope.ownerId,scope.projectId,JSON.stringify(spec)]);
  if(result.rowCount!==1)throw new Error("Existing specification requires explicit migration");
  return Object.freeze({status:"approved",projectId:scope.projectId});
 },
 async revoke(scope){
  check(scope);
  const result=await query("UPDATE public.xsus_relational_reviewed_specs SET status='revoked',reviewed_at=now() WHERE owner_id=$1 AND project_id=$2 AND status='approved' RETURNING project_id",[scope.ownerId,scope.projectId]);
  if(result.rowCount!==1)throw new Error("Approved specification unavailable");
  return Object.freeze({status:"revoked",projectId:scope.projectId});
 }
 });
}
