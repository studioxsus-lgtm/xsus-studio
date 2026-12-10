// Exact normalized comparisons only; no inferred semantic equivalence.
const key=value=>value.normalize("NFKC").trim().replace(/\s+/gu," ").toLowerCase();
export function reviewIntentContext(specification,evidence){
 if(!specification||typeof specification.intent!=="string"||!Array.isArray(specification.features))throw new TypeError("Invalid intent specification");
 const issues=[];
 const fields=["features","requirements","constraints","ambiguities","assumptions","goals"];
 const lists={};
 for(const field of fields){
  const values=specification[field]??[];
  if(!Array.isArray(values)||values.length>200||!values.every(v=>typeof v==="string"&&v.trim()&&v.length<=2000))throw new TypeError("Invalid intent field: "+field);
  lists[field]=values;
 }
 for(const value of lists.ambiguities)issues.push(Object.freeze({kind:"unresolved-ambiguity",text:value}));
 for(const value of lists.assumptions)issues.push(Object.freeze({kind:"unconfirmed-assumption",text:value}));
 for(const clause of evidence?.evidence??[]){
  if(clause.signals.includes("uncertainty"))issues.push(Object.freeze({kind:"uncertain-request",text:clause.text,index:clause.index}));
  if(clause.signals.includes("exclusion"))issues.push(Object.freeze({kind:"exclusion-review",text:clause.text,index:clause.index}));
 }
 const assumptions=new Set(lists.assumptions.map(key));
 for(const feature of lists.features){
  if(assumptions.has(key(feature)))issues.push(Object.freeze({kind:"unconfirmed-feature",text:feature}));
 }
 const constraints=new Set(lists.constraints.map(key));
 for(const feature of [...lists.features,...lists.requirements]){
  if(constraints.has(key(feature)))issues.push(Object.freeze({kind:"requirement-constraint-overlap",text:feature}));
 }
 return Object.freeze({version:"1.0.0",intent:specification.intent,issues:Object.freeze(issues),reviewRequired:issues.length>0});
}
