import {validateUnifiedAppSpec} from "../build-worker/unified-app-spec.js";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function createRelationalProjectResolver({readOwnedProject,readReviewedSpec}={}){
 if(typeof readOwnedProject!=="function"||typeof readReviewedSpec!=="function")throw new TypeError("Trusted project sources required");
 return async ({ownerId,projectId},requestClient)=>{
  if(!uuid.test(ownerId)||!uuid.test(projectId))return null;
  const project=await readOwnedProject({ownerId,projectId},requestClient);
  if(!project||project.ownerId!==ownerId||project.projectId!==projectId)return null;
  const reviewed=await readReviewedSpec({ownerId,projectId});
  if(!reviewed||reviewed.ownerId!==ownerId||reviewed.projectId!==projectId||reviewed.status!=="approved")return null;
  const spec=validateUnifiedAppSpec(reviewed.spec);
  if(!spec.relations?.length)return null;
  return Object.freeze({ownerId,projectId,spec});
 };
}
