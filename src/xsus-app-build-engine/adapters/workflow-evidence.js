export function reviewWorkflowEvidence(evidence,intent,moduleReview){
 if(!Array.isArray(evidence?.evidence)||!Array.isArray(intent?.actions)||!Array.isArray(intent?.roles)||!Array.isArray(moduleReview?.matches))throw new TypeError("Invalid workflow evidence");
 const steps=[];
 for(const clause of evidence.evidence){
  if(clause.signals.includes("exclusion")||clause.signals.includes("uncertainty"))continue;
  const ids=items=>[...new Set(items.filter(x=>x.clauseIndex===clause.index&&x.status==="mentioned").map(x=>x.id??x.module))];
  const actions=ids(intent.actions),roles=ids(intent.roles),modules=ids(moduleReview.matches);
  if(!actions.length||!modules.length)continue;
  steps.push(Object.freeze({clauseIndex:clause.index,actions:Object.freeze(actions),roles:Object.freeze(roles),modules:Object.freeze(modules),ambiguous:actions.length!==1||roles.length!==1||modules.length!==1,requiresApproval:true}));
 }
 return Object.freeze({version:"1.0.0",method:"clause-cooccurrence",advisory:true,executionOrderVerified:false,steps:Object.freeze(steps)});
}
