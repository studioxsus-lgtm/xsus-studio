// Private browser QA: deterministic synthetic input vectors and an independent
// server-side arithmetic oracle. This is not a test of every possible input,
// arbitrary JS or a backend workflow. Only aggregate counts leave the iframe.
import {calculationEvidence} from './calculation-edits.mjs';
const limit=1e12;
// Build a small expression tree from the saved verified postfix program, then
// evaluate it recursively, independently from the DOM interpreter's stack loop.
export function evaluateCalculationOracle(program,values){
 const stack=[];for(const token of program){if(typeof token==='number')stack.push({literal:token});else if(token.startsWith('$'))stack.push({field:token.slice(1)});else{if(stack.length<2||!['+','-','*','/'].includes(token))return null;const right=stack.pop(),left=stack.pop();stack.push({operator:token,left,right})}}
 if(stack.length!==1)return null;
 const evaluate=node=>{let v;if(Object.hasOwn(node,'literal'))v=node.literal;else if(Object.hasOwn(node,'field'))v=values[node.field];else{const a=evaluate(node.left),b=evaluate(node.right);if(a===null||b===null||node.operator==='/'&&b===0)return null;switch(node.operator){case '+':v=a+b;break;case '-':v=a-b;break;case '*':v=a*b;break;case '/':v=a/b;break;default:return null}}return Number.isFinite(v)&&Math.abs(v)<=limit?v:null};
 const result=evaluate(stack[0]);return result===null?null:String(Number(result.toPrecision(12)));
}
export function createCalculationBehaviorPlan(files,path){
 const evidence=calculationEvidence(files,path),records=[];let sourceProblems=evidence.total-evidence.records.length,inconclusive=0;
 for(const r of evidence.records){if(!r.runtimeLinked)sourceProblems++;
  const vectors=[i=>i+2,i=>2*i+7,i=>i+.5,i=>-(i+3),i=>i===0?0:i+1,i=>i===1?0:i+5,i=>0,i=>i*3+13];
  const all=vectors.map(fn=>{const values=Object.fromEntries(r.fields.map((k,i)=>[k,fn(i)]));return {values,expected:evaluateCalculationOracle(r.formula,values)}});
  const valid=all.filter(x=>x.expected!==null);if(valid.length<2)inconclusive++;
  const picked=[...valid.slice(0,2),all[6]];const cases=[{kind:'empty'},...picked.map(x=>({kind:x.expected===null?'undefined':'number',values:x.values,...(x.expected!==null?{expected:x.expected}:{})}))];
  records.push({id:r.id,fields:r.fields,cases});
 }
 return {summary:{version:1,calculators:evidence.total,caseCount:records.reduce((n,r)=>n+r.cases.length,0),sourceProblems,inconclusive},records};
}
// Runs only when the owner launches the batch quality audit, never in the
// normal interactive preview or public website. Use the actual known script's
// event listeners and output; do not call its internal implementation.
export function browserCalculationProbe(records){
 let passed=0,failed=0,measured=0;
  for(const record of records){const heading=document.getElementById(record.id),box=heading?.closest('[data-xs-calculator="1"]'),output=box?.querySelector('[data-xs-calculation]'),inputs=box?[...box.querySelectorAll('input[data-xs-number]')]:[];const fields=new Map(inputs.map(el=>[el.getAttribute('data-xs-number'),el]));const before=inputs.map(el=>el.value);const usable=!!output&&inputs.length===record.fields.length&&fields.size===inputs.length&&record.fields.every(k=>fields.has(k));
   for(const c of record.cases){measured++;if(!usable){failed++;continue}try{for(const key of record.fields){const el=fields.get(key);el.value=c.kind==='empty'?'':String(c.values[key]);el.dispatchEvent(new Event('input',{bubbles:true}))}const expected=c.kind==='empty'?output.getAttribute('data-xs-empty'):c.kind==='undefined'?output.getAttribute('data-xs-undefined'):c.expected;if(expected!==null&&output.textContent===expected)passed++;else failed++}catch{failed++}}
   // Restore the original saved input defaults even though this frame is disposable.
   try{for(let i=0;i<inputs.length;i++){inputs[i].value=before[i];inputs[i].dispatchEvent(new Event('input',{bubbles:true}))}}catch{}
  }
 return {passed,failed,measured};
}
function browserCalculationWrapper(plan,probe){
 let sent=false;function run(){if(sent)return;sent=true;const {passed,failed,measured}=probe(plan.records);parent.postMessage({type:'xsus-behavior-v1',behaviorVersion:1,caseCount:measured,passed,failed,ready:true},'*')}
 if(document.readyState==='complete')run();else addEventListener('load',run,{once:true});
}
export const privateCalculationScript=plan=>'('+browserCalculationWrapper.toString()+')('+JSON.stringify({records:plan.records}).replace(/</g,'\\u003c')+','+browserCalculationProbe.toString()+');';
