import {compileBusinessRules,evaluateBusinessRules} from "./dynamic-business-rules.js";
import {compileWorkflow,evaluateWorkflowTransition} from "./workflow-execution.js";
import {compileEventActions,planEventActions} from "./event-action-intelligence.js";
import {previewCalculationAutomation} from "./calculation-intelligence.js";
export function verifyBusinessLogic({rules=[],workflow,eventBindings=[],targets={},scenarios=[]}={}){
 compileBusinessRules(rules);
 if(workflow)compileWorkflow(workflow);
 const bindings=compileEventActions(eventBindings);
 if(!Array.isArray(scenarios)||scenarios.length>200)throw new TypeError("Invalid scenarios");
 const blockers=[];
 for(const binding of bindings)for(const action of binding.actions){
  const allowed=Object.hasOwn(targets,action.kind)?targets[action.kind]:null;
  if(!Array.isArray(allowed)||!allowed.includes(action.target))blockers.push(Object.freeze({code:"unknown-action-target",event:binding.event,action:action.id}));
 }
 const results=scenarios.map((s,index)=>{
  if(!s||typeof s.expectedAllowed!=="boolean")throw new TypeError("Invalid scenario");
  let result;
  switch(s.kind){
   case "rule":result=evaluateBusinessRules(rules,s.record);break;
   case "workflow":result=evaluateWorkflowTransition(workflow,{state:s.state,event:s.event,record:s.record});break;
   case "event":result=planEventActions(eventBindings,{event:s.event,record:s.record});break;
   case "calculation":result=previewCalculationAutomation({rules,expression:s.expression,record:s.record});break;
   default:throw new TypeError("Unknown scenario kind");
  }
  const passed=result.allowed===s.expectedAllowed&&(!Object.hasOwn(s,"expectedState")||result.nextState===s.expectedState)&&(!Object.hasOwn(s,"expectedResult")||Object.is(result.result,s.expectedResult));
  if(!passed)blockers.push(Object.freeze({code:"scenario-mismatch",index}));
  return Object.freeze({index,kind:s.kind,passed});
 });
 const coverage=Object.freeze(["rule","workflow","event","calculation"].filter(kind=>results.some(r=>r.kind===kind)));
 return Object.freeze({version:"1.0.0",results:Object.freeze(results),coverage,blockers:Object.freeze(blockers),scenarioValidationPassed:results.length>0&&blockers.length===0,productionReady:false,authorizationVerified:false,executed:false,requiresApproval:true});
}
