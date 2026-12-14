import {createRelationalStorage} from "./relational-storage.js";
import {validateUnifiedAppSpec} from "./unified-app-spec.js";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function createRelationalSnapshotService({resolveOwnedProject,createAdapter}){
 if(typeof resolveOwnedProject!=="function"||typeof createAdapter!=="function")throw new TypeError("Storage dependencies required");
 return async function execute({ownerId,projectId,operation,command,requestClient}){
  if(typeof ownerId!=="string"||!uuid.test(ownerId)||typeof projectId!=="string"||!uuid.test(projectId))throw new TypeError("Invalid identity");
  if(!["snapshot.read","transaction.commit"].includes(operation))throw new TypeError("Unsupported operation");
  const project=await resolveOwnedProject({ownerId,projectId},requestClient);
  if(!project||project.ownerId!==ownerId||project.projectId!==projectId)throw new Error("Project unavailable");
  const spec=validateUnifiedAppSpec(project.spec);
  if(!spec.relations?.length)throw new Error("Relational specification required");
  const adapter=await createAdapter({ownerId,projectId});
  const storage=createRelationalStorage(spec,adapter);
  if(operation==="snapshot.read"){if(command!==undefined)throw new TypeError("Unexpected command");return storage.load()}
  if(!command||typeof command!=="object"||Array.isArray(command)||JSON.stringify(command).length>65536)throw new TypeError("Invalid command");
  return storage.transact(command);
 };
}
