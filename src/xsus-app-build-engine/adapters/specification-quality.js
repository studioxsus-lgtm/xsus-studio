const fields=Object.freeze(["goals","requirements","constraints","entities","userRoles","workflows","acceptanceCriteria"]);
export function assessSpecificationQuality(specification,{intentReview,requirementResolution,dependencyReview}={}){
 if(!specification||typeof specification.intent!=="string"||!specification.intent.trim()||!Array.isArray(specification.features))throw new TypeError("Invalid specification");
 const missing=fields.filter(field=>!Array.isArray(specification[field])||!specification[field].length);
 const blockers=[];
 if(!specification.features.length)blockers.push("no-proposed-features");
 if(intentReview?.reviewRequired)blockers.push("intent-review");
 if(requirementResolution?.reviewRequired)blockers.push("requirement-review");
 if(dependencyReview?.reviewRequired)blockers.push("dependency-review");
 return Object.freeze({version:"1.0.0",status:blockers.length?"review-required":missing.length?"incomplete":"structurally-complete",missingFields:Object.freeze(missing),reviewSignals:Object.freeze(blockers),verified:false});
}
