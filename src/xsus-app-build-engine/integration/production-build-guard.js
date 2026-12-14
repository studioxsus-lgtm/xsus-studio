export function createProductionBuildGuard({bridge,maxConcurrent=8,maxPerOwner=2}={}){
 if(typeof bridge?.build!=="function")throw new TypeError("Trusted build bridge required");
 if(!Number.isSafeInteger(maxConcurrent)||maxConcurrent<1||!Number.isSafeInteger(maxPerOwner)||maxPerOwner<1||maxPerOwner>maxConcurrent)throw new TypeError("Invalid concurrency limits");
 const active=new Set(),owners=new Map();
 return Object.freeze({async build(request){
  const {ownerId,projectId,executionId,operationId,signal}=request??{};
  if(![ownerId,projectId,executionId,operationId].every(v=>typeof v==="string"&&/^[a-zA-Z0-9_-]{8,128}$/.test(v)))throw new TypeError("Invalid build identity");
  if(signal?.aborted)throw new Error("Build cancelled");
  const key=JSON.stringify([ownerId,projectId,operationId]);
  if(active.has(key))throw new Error("Build already active");
  const count=owners.get(ownerId)??0;
  if(active.size>=maxConcurrent||count>=maxPerOwner)throw new Error("Build capacity exceeded");
  active.add(key);owners.set(ownerId,count+1);
  try{return await bridge.build(request);}
  finally{active.delete(key);const remaining=owners.get(ownerId)-1;if(remaining)owners.set(ownerId,remaining);else owners.delete(ownerId);}
 },status(){return {active:active.size,maxConcurrent,maxPerOwner,scope:"single-process",distributedProtectionVerified:false};}});
}
