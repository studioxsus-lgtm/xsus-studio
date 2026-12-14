export function validateProjectContext(snapshot,projectId){
 if(!snapshot||typeof snapshot!=="object"||Array.isArray(snapshot)||typeof projectId!=="string"||!projectId||snapshot.projectId!==projectId)throw new TypeError("Project context identity mismatch");
 if(!Number.isSafeInteger(snapshot.revision)||snapshot.revision<0)throw new TypeError("Invalid project context revision");
 const result={projectId,revision:snapshot.revision};
 for(const field of ["existingFeatures","confirmedRequirements","constraints","previousDecisions"]){
  const values=snapshot[field]??[];
  if(!Array.isArray(values)||values.length>100||!values.every(v=>typeof v==="string"&&v.trim()&&v.length<=1000))throw new TypeError("Invalid project context field: "+field);
  result[field]=Object.freeze([...new Set(values.map(v=>v.trim()))]);
 }
 if(JSON.stringify(result).length>50000)throw new RangeError("Project context too large");
 return Object.freeze(result);
}
