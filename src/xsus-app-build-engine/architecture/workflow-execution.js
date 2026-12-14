import {compileBusinessRules,evaluateBusinessRules} from "./dynamic-business-rules.js";
const valid=x=>typeof x==="string"&&/^[a-z][a-zA-Z0-9_]{0,62}$/.test(x)&&!["constructor","prototype","__proto__"].includes(x);
export function compileWorkflow(input){
 if(!input||!Array.isArray(input.states)||!input.states.length||input.states.length>100||!Array.isArray(input.transitions)||input.transitions.length>500)throw new TypeError("Invalid workflow");
 const states=new Set(input.states);
 if(states.size!==input.states.length||input.states.some(s=>!valid(s))||!states.has(input.initial))throw new TypeError("Invalid states");
 const keys=new Set();
 const transitions=input.transitions.map(t=>{
  if(!t||!states.has(t.from)||!states.has(t.to)||!valid(t.event)||t.from===t.to)throw new TypeError("Invalid transition");
  const key=t.from+":"+t.event;
  if(keys.has(key))throw new TypeError("Ambiguous transition");
  keys.add(key);
  return Object.freeze({from:t.from,to:t.to,event:t.event,rules:compileBusinessRules(t.rules)});
 });
 return Object.freeze({initial:input.initial,states:Object.freeze([...states]),transitions:Object.freeze(transitions)});
}
export function evaluateWorkflowTransition(input,{state,event,record}={}){
 const workflow=compileWorkflow(input);
 if(!workflow.states.includes(state)||!valid(event))throw new TypeError("Invalid workflow event");
 const transition=workflow.transitions.find(t=>t.from===state&&t.event===event);
 const decision=transition?evaluateBusinessRules(transition.rules,record):null;
 const allowed=decision?.allowed===true;
 return Object.freeze({allowed,previousState:state,nextState:allowed?transition.to:state,reason:!transition?"transition-not-found":allowed?"rules-allowed":"rules-denied",decision,persisted:false,executed:false,authorizationVerified:false});
}
