import {validateUnifiedAppSpec} from "../build-worker/unified-app-spec.js";
const uuid=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export function createReviewedSpecRepository({query}={}){
 if(typeof query!=="function")throw new TypeError("Database query required");
 return Object.freeze({async readReviewedSpec({ownerId,projectId}){
  if(!uuid(ownerId)||!uuid(projectId))return null;
  const result=await query("SELECT owner_id, project_id, status, spec FROM public.xsus_relational_reviewed_specs WHERE owner_id=$1 AND project_id=$2 AND status='approved'",[ownerId,projectId]);
  if(result.rows.length!==1)return null;
  const row=result.rows[0];
  if(row.owner_id!==ownerId||row.project_id!==projectId||row.status!=="approved")return null;
  const spec=validateUnifiedAppSpec(row.spec);
  if(!spec.relations?.length)return null;
  return Object.freeze({ownerId,projectId,status:"approved",spec});
 }});
}
