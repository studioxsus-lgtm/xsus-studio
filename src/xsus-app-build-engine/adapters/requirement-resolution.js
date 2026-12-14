export function resolveRequirements(specification,evidence,intentReview){
 if(!specification||!Array.isArray(specification.features)||!Array.isArray(evidence?.evidence)||!Array.isArray(intentReview?.issues))throw new TypeError("Invalid requirement resolution inputs");
 const groups={mandatory:[],excluded:[],uncertain:[],unclassified:[],mixed:[]};
 for(const clause of evidence.evidence){
  const {signals,text,index}=clause;
  if(!Array.isArray(signals)||typeof text!=="string"||!Number.isSafeInteger(index))throw new TypeError("Invalid requirement evidence");
  const kind=signals.length>1?"mixed":signals.includes("mandatory")?"mandatory":signals.includes("exclusion")?"excluded":signals.includes("uncertainty")?"uncertain":"unclassified";
  groups[kind].push(Object.freeze({text,index}));
 }
 for(const kind of Object.keys(groups))Object.freeze(groups[kind]);
 const inferredSuggestions=Object.freeze([...(specification.assumptions??[])].map(text=>Object.freeze({text,source:"language-engine-assumption",requiresApproval:true})));
 const interpretedRequirements=Object.freeze([...(specification.requirements??[])]);
 const reviewRequired=inferredSuggestions.length>0||intentReview.reviewRequired===true||groups.mixed.length>0||groups.uncertain.length>0;
 return Object.freeze({version:"1.0.0",status:reviewRequired?"review-required":"no-explicit-review-signal",groups:Object.freeze(groups),interpretedRequirements,inferredSuggestions,proposedFeatures:Object.freeze([...specification.features]),reviewRequired});
}
