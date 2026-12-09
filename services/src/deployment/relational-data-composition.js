import {createRelationalDataHandler} from "./relational-data-handler.js";
import {createRelationalSnapshotService} from "../build-worker/relational-snapshot-service.js";
import {createRelationalPostgresRepository} from "../build-worker/relational-postgres-repository.js";
import {createRelationalCloudAdapter} from "../build-worker/relational-cloud-adapter.js";
import {validateUnifiedAppSpec} from "../build-worker/unified-app-spec.js";
export function composeRelationalDataHandler({query,resolveOwnedProject,createUserClient}){
 if(typeof resolveOwnedProject!=="function"||typeof createUserClient!=="function")throw new TypeError("Ownership and authentication dependencies required");
 const repository=createRelationalPostgresRepository({query});
 const execute=createRelationalSnapshotService({
  async resolveOwnedProject(identity,requestClient){
   const project=await resolveOwnedProject(identity,requestClient);
   if(!project||project.ownerId!==identity.ownerId||project.projectId!==identity.projectId)return null;
   const spec=validateUnifiedAppSpec(project.spec);
   if(!spec.relations?.length)throw new Error("Relational specification required");
   const records=Object.fromEntries(spec.pages.filter(p=>p.fields.length>0).map(p=>[p.id,[]]));
   await repository.initializeOwnedSnapshot({...identity,snapshot:{revision:0,records}});
   return {...project,spec};
  },
  createAdapter:identity=>createRelationalCloudAdapter({...identity,repository})
 });
 return createRelationalDataHandler({createUserClient,execute});
}
