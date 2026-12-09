import {validateUnifiedAppSpec} from "../build-worker/unified-app-spec.js";
const uuid=v=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
export function createRelationalSpecApproval({authorizeReviewer,readOwnedProject,readReviewDecision,repository}={}){
 if([authorizeReviewer,readOwnedProject,readReviewDecision,repository?.approve,repository?.revoke].some(fn=>typeof fn!=="function"))throw new TypeError("Trusted approval dependencies required");
 return async ({reviewerId,ownerId,projectId,reviewId,operation}={})=>{
  if(![reviewerId,ownerId,projectId,reviewId].every(uuid)||!["approve","revoke"].includes(operation))throw new TypeError("Invalid approval request");
  const scope={reviewerId,ownerId,projectId,reviewId,operation};
  if(await authorizeReviewer(scope)!==true)throw new Error("Approval denied");
  const project=await readOwnedProject({ownerId,projectId});
  if(project?.ownerId!==ownerId||project?.projectId!==projectId)throw new Error("Approval denied");
  const decision=await readReviewDecision(scope);
  if(decision?.reviewId!==reviewId||decision?.ownerId!==ownerId||decision?.projectId!==projectId||decision?.reviewerId!==reviewerId||decision?.operation!==operation||decision?.authorized!==true)throw new Error("Approval denied");
  if(operation==="revoke")return repository.revoke(scope);
  const spec=validateUnifiedAppSpec(decision.spec);
  if(!spec.relations?.length)throw new TypeError("Relational specification required");
  return repository.approve({...scope,spec});
 };
}
