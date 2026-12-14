import {compileBusinessRules,evaluateBusinessRules} from "./dynamic-business-rules.js";
const id=x=>typeof x==="string"&&/^[a-z][a-zA-Z0-9_]{0,62}$/.test(x)&&!["constructor","prototype","__proto__"].includes(x);
const kinds=new Set(["createRecord","updateRecord","transitionWorkflow","notify","calculate"]);
export function compileEventActions(input){
 if(!Array.isArray(input)||input.length>200)throw new TypeError("Invalid event bindings");
 const events=new Set();
 return Object.freeze(input.map(b=>{
  if(!b||!id(b.event)||events.has(b.event)||!Array.isArray(b.actions)||!b.actions.length||b.actions.length>20)throw new TypeError("Invalid event binding");
  events.add(b.event);
  const ids=new Set();
  const actions=b.actions.map(a=>{
   if(!a||!id(a.id)||ids.has(a.id)||!kinds.has(a.kind)||!id(a.target))throw new TypeError("Invalid action");
   ids.add(a.id);
   return Object.freeze({id:a.id,kind:a.kind,target:a.target});
  });
  return Object.freeze({event:b.event,rules:compileBusinessRules(b.rules),actions:Object.freeze(actions)});
 }));
}
export function planEventActions(input,{event,record}={}){
 if(!id(event))throw new TypeError("Invalid event");
 const binding=compileEventActions(input).find(b=>b.event===event);
 const decision=binding?evaluateBusinessRules(binding.rules,record):null;
 const allowed=decision?.allowed===true;
 return Object.freeze({event,allowed,reason:!binding?"unknown-event":allowed?"rules-allowed":"rules-denied",actions:allowed?binding.actions:Object.freeze([]),decision,requiresApproval:true,executed:false,authorizationVerified:false});
}
