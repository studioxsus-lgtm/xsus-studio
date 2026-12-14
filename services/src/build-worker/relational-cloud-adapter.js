const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function createRelationalCloudAdapter({ownerId,projectId,repository}){
 if(typeof ownerId!=="string"||!uuid.test(ownerId)||typeof projectId!=="string"||!uuid.test(projectId))throw new TypeError("Invalid identity");
 if(typeof repository?.readOwnedSnapshot!=="function"||typeof repository?.compareAndSwapOwnedSnapshot!=="function")throw new TypeError("Atomic repository required");
 const scope=Object.freeze({ownerId,projectId});
 return Object.freeze({
  async read(){
   const row=await repository.readOwnedSnapshot(scope);
   if(!row||row.ownerId!==ownerId||row.projectId!==projectId)throw new Error("Snapshot unavailable");
   return structuredClone(row.snapshot);
  },
  async compareAndSwap(revision,next){
   if(!Number.isSafeInteger(revision)||revision<0||!Number.isSafeInteger(next?.revision)||next.revision!==revision+1)throw new TypeError("Invalid revision");
   const result=await repository.compareAndSwapOwnedSnapshot({...scope,expectedRevision:revision,snapshot:structuredClone(next)});
   if(result!==true&&result!==false)throw new Error("Invalid persistence result");
   return result;
  }
 });
}
