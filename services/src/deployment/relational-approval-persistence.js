import {validateUnifiedAppSpec} from "../build-worker/unified-app-spec.js";
const uuid=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export function createRelationalApprovalPersistence({connect}={}){
 if(typeof connect!=="function")throw new TypeError("Dedicated approval connection required");
 function check(scope){if(![scope.ownerId,scope.projectId,scope.reviewerId,scope.reviewId].every(uuid))throw new TypeError("Invalid approval scope");}
 async function atomic(scope,operation,mutate){
  const client=await connect();
  let discard=false;
  try{
   await client.query("BEGIN");
   await client.query("INSERT INTO public.xsus_relational_approval_audit(review_id,reviewer_id,owner_id,project_id,operation) VALUES ($1,$2,$3,$4,$5)",[scope.reviewId,scope.reviewerId,scope.ownerId,scope.projectId,operation]);
   const result=await mutate((sql,params)=>client.query(sql,params));
   await client.query("COMMIT");
   return result;
  }catch(error){
   try{await client.query("ROLLBACK");}catch{discard=true;throw new Error("Approval transaction failed");}
   throw error;
  }finally{client.release(discard);}
 }
 return Object.freeze({
 async approve(scope){
  check(scope);
  const spec=validateUnifiedAppSpec(scope.spec);
  if(!spec.relations?.length)throw new TypeError("Relational specification required");
  return atomic(scope,"approve",async query=>{
  const result=await query("INSERT INTO public.xsus_relational_reviewed_specs(owner_id,project_id,status,spec) VALUES ($1,$2,'approved',$3::jsonb) ON CONFLICT (owner_id,project_id) DO NOTHING RETURNING project_id",[scope.ownerId,scope.projectId,JSON.stringify(spec)]);
  if(result.rowCount!==1)throw new Error("Existing specification requires explicit migration");
  return Object.freeze({status:"approved",projectId:scope.projectId});
  });
 },
 async revoke(scope){
  check(scope);
  return atomic(scope,"revoke",async query=>{
  const result=await query("UPDATE public.xsus_relational_reviewed_specs SET status='revoked',reviewed_at=now() WHERE owner_id=$1 AND project_id=$2 AND status='approved' RETURNING project_id",[scope.ownerId,scope.projectId]);
  if(result.rowCount!==1)throw new Error("Approved specification unavailable");
  return Object.freeze({status:"revoked",projectId:scope.projectId});
  });
 }
 });
}
