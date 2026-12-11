import {evaluateBusinessRules} from "./dynamic-business-rules.js";
const valid=x=>typeof x==="string"&&/^[a-z][a-zA-Z0-9_]{0,62}$/.test(x)&&!["constructor","prototype","__proto__"].includes(x);
const finite=x=>typeof x==="number"&&Number.isFinite(x);
export function calculateFormula(expression,record){
 if(!record||typeof record!=="object"||![Object.prototype,null].includes(Object.getPrototypeOf(record)))throw new TypeError("Invalid record");
 let nodes=0;
 function visit(n,depth){
  if(++nodes>256||depth>16||!n||typeof n!=="object")throw new TypeError("Invalid formula");
  if(n.kind==="literal"&&finite(n.value))return n.value;
  if(n.kind==="field"&&valid(n.name)){
   const d=Object.getOwnPropertyDescriptor(record,n.name);
   if(!d||!Object.hasOwn(d,"value")||!finite(d.value))throw new TypeError("Invalid numeric field");
   return d.value;
  }
  if(n.kind!=="operation"||!["add","subtract","multiply","divide","min","max","percent"].includes(n.operator)||!Array.isArray(n.args)||n.args.length!==2)throw new TypeError("Invalid operation");
  const a=visit(n.args[0],depth+1),b=visit(n.args[1],depth+1);
  let result;
  switch(n.operator){
   case "add":result=a+b;break;
   case "subtract":result=a-b;break;
   case "multiply":result=a*b;break;
   case "divide":if(b===0)throw new RangeError("Division by zero");result=a/b;break;
   case "min":result=Math.min(a,b);break;
   case "max":result=Math.max(a,b);break;
   case "percent":result=a*(b/100);break;
  }
  if(!finite(result))throw new RangeError("Nonfinite result");
  return result;
 }
 return visit(expression,0);
}
export function previewCalculationAutomation({rules,expression,record}){
 const decision=evaluateBusinessRules(rules,record);
 return Object.freeze({allowed:decision.allowed,result:decision.allowed?calculateFormula(expression,record):null,decision,requiresApproval:true,executed:false,persisted:false,financialPrecisionVerified:false});
}
