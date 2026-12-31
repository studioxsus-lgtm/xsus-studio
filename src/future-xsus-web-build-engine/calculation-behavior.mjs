import {numericArity} from './numeric-functions.mjs';
import {hasTypedInputs,validProgramValue} from './program-input-domain.mjs';
import {collectionPageState} from './collection-source.mjs';
import {programState,programOrder} from './program-source.mjs';
// Private browser QA: deterministic synthetic input vectors and an independent
// server-side arithmetic oracle. This is not a test of every possible input,
// arbitrary JS or a backend workflow. Only aggregate counts leave the iframe.
import {calculationEvidence} from './calculation-edits.mjs';
import {validCalculationProgram,predicates} from './source-synthesis.mjs';
const limit=1e12;
// Build a small expression tree from the saved verified postfix program, then
// evaluate it recursively, independently from the DOM interpreter's stack loop.
function predicateMatches(program,values){
 const n=values[program.field],threshold=program.threshold;if(!Number.isFinite(n)||!Number.isFinite(threshold))return null;
 switch(program.compare){case '>=':return n>=threshold;case '>':return n>threshold;case '<=':return n<=threshold;case '<':return n<threshold;case '==':return n===threshold;case '!=':return n!==threshold;default:return null}
}
function ruleMatches(program,values){const answers=predicates(program).map(c=>predicateMatches(c,values));if(answers.includes(null))return null;return program.mode==='any'?answers.some(Boolean):answers.every(Boolean)}
export function evaluateCalculationOracle(program,values,{raw=false}={}){
 if(!Array.isArray(program)){
  if(!validCalculationProgram(program))return null;
  const matched=ruleMatches(program,values);if(matched===null)return null;
  return evaluateCalculationOracle(matched?program.yes:program.no,values,{raw});
 }
 const stack=[];for(const token of program){if(typeof token==='number')stack.push({literal:token});else if(token.startsWith('$'))stack.push({field:token.slice(1)});else if(numericArity(token)===1){if(!stack.length)return null;stack.push({operator:token,left:stack.pop()})}else{if(stack.length<2||!['+','-','*','/','min','max'].includes(token))return null;const right=stack.pop(),left=stack.pop();stack.push({operator:token,left,right})}}
 if(stack.length!==1)return null;
 const evaluate=node=>{let v;if(Object.hasOwn(node,'literal'))v=node.literal;else if(Object.hasOwn(node,'field'))v=values[node.field];else{const a=evaluate(node.left);if(a===null)return null;if(numericArity(node.operator)===1){const value=node.operator==='abs'?Math.abs(a):node.operator==='round'?Math.round(a):node.operator==='ceil'?Math.ceil(a):Math.floor(a);return Number.isFinite(value)&&Math.abs(value)<=limit?value:null}const b=evaluate(node.right);if(b===null||node.operator==='/'&&b===0)return null;switch(node.operator){case 'min':v=Math.min(a,b);break;case 'max':v=Math.max(a,b);break;case '+':v=a+b;break;case '-':v=a-b;break;case '*':v=a*b;break;case '/':v=a/b;break;default:return null}}return Number.isFinite(v)&&Math.abs(v)<=limit?v:null};
 const result=evaluate(stack[0]);return result===null?null:raw?result:String(Number(result.toPrecision(12)));
}
export function createCalculationBehaviorPlan(files,path){
 const evidence=calculationEvidence(files,path),records=[];let sourceProblems=evidence.total-evidence.records.length,inconclusive=0,ruleCases=0;
 for(const r of evidence.records){if(!r.runtimeLinked)sourceProblems++;
  const vectors=[i=>i+2,i=>2*i+7,i=>i+.5,i=>-(i+3),i=>i===0?0:i+1,i=>i===1?0:i+5,i=>0,i=>i*3+13];
  const all=vectors.map(fn=>{const values=Object.fromEntries(r.fields.map((k,i)=>[k,fn(i)]));return {values,expected:evaluateCalculationOracle(r.formula,values)}});
  const valid=all.filter(x=>x.expected!==null);if(Array.isArray(r.formula)&&valid.length<2)inconclusive++;
  let picked=[...valid.slice(0,2),all[6]];
  if(!Array.isArray(r.formula)){
   // Boundary vectors exercise both branches, even for equality/inequality.
   const grouped=new Map();
   for(const {field,threshold} of predicates(r.formula)){const delta=Math.max(.000001,Math.abs(threshold)*Number.EPSILON*4);grouped.set(field,[...new Set([...(grouped.get(field)??[]),threshold-delta,threshold,threshold+delta])]);}
   if(grouped.size===1&&r.formula.version===2){const [field,ns]=[...grouped][0];const [a,b]=r.formula.conditions.map(c=>c.threshold);grouped.set(field,[...new Set([...ns,(a+b)/2])]);}
   let combinations=[Object.fromEntries(r.fields.map((k,i)=>[k,i+2]))];
   for(const [field,ns] of grouped)combinations=combinations.flatMap(values=>ns.map(n=>({...values,[field]:n})));
   picked=combinations.map(values=>({values,expected:evaluateCalculationOracle(r.formula,values),...(r.formula.show?{visible:ruleMatches(r.formula,values)}:{})}));
   if(r.formula.version===2){
    ruleCases+=picked.length-3;
    // Refuse to certify a contradictory or tautological condition as an
    // adjustment: both reachable outcomes must have numeric proof.
    const matched=new Set(picked.filter(x=>x.expected!==null).map(x=>ruleMatches(r.formula,x.values)));
    if(matched.size!==2)inconclusive++;
   }
   // The general vectors above might miss an equality rule; the boundary
   // measurements are required and no undefined-only rule passes.
   if(r.formula.version!==2&&picked.filter(x=>x.expected!==null).length<2)inconclusive++;
  }
  const cases=[{kind:'empty',...(r.formula.show?{visible:true}:{})},...picked.map(x=>({kind:x.expected===null?'undefined':'number',values:x.values,...(x.expected!==null?{expected:x.expected}:{}),...(x.visible!==undefined?{visible:x.visible}:{})}))];
  records.push({id:r.id,fields:r.fields,cases,...(r.formula.show?{show:r.formula.show}:{})});
 }
 const state=programState(files,path);
 if(!state.ok)sourceProblems+=Math.max(1,state.total);
 for(const {id,graph} of state.records){
  const fields=graph.inputs.map(f=>f.key),outputs=graph.outputs.map(n=>n.key),order=programOrder(graph);
  const vectors=[i=>i+2,i=>2*i+7,i=>i+.5,i=>-(i+3),i=>i===0?0:i+1,i=>i===1?0:i+5,i=>0];
  const typed=hasTypedInputs(graph),cases=[{kind:'empty'}];
  // Six valid vectors cover all choice values (at most six) and both
  // endpoints of every bounded range; one negative probe verifies rejection.
  for(const [j,vector] of vectors.entries()){
   const values=Object.fromEntries(graph.inputs.map((f,i)=>{
    const d=f.domain;if(!typed||!d)return [f.key,vector(i)];
    if(d.kind==='choice')return [f.key,d.options[j%d.options.length].value];
    const midpoint=d.kind==='integer'?Math.floor((d.min+d.max)/2):(d.min+d.max)/2;
    return [f.key,[d.min,d.max,midpoint,d.max,d.min,midpoint][j%6]];
   }));
   if(typed&&j===6){const f=graph.inputs.find(f=>f.domain),d=f.domain;values[f.key]=d.kind==='choice'?1000000001:d.min-1;cases.push({kind:'invalid',values});continue}
   if(graph.inputs.some(f=>!validProgramValue(f,values[f.key])))throw Error('Invalid QA vector');
   const known=Object.assign(Object.create(null),values);
   const expected=Object.create(null);
   for(const node of order){const answer=evaluateCalculationOracle(node.program,known);expected[node.key]=answer;
    // The oracle returns rounded display strings; use its full-precision
    // counterpart for downstream values to avoid rounding intermediate results.
    known[node.key]=evaluateCalculationOracle(node.program,known,{raw:true})??NaN;
   }
   cases.push({kind:'program',values,expected});
  }
  if(outputs.some(k=>!cases.some(c=>c.kind==='program'&&c.expected[k]!==null)))inconclusive++;
  records.push({id,fields,outputs,cases});
 }
 const collectionState=collectionPageState(files[path]),requests=collectionState.records.filter(r=>r.schema.access==='requests');
 for(const {id,schema} of requests)records.push({collection:id,schema,cases:['structure','invalid','valid','private']});
 return {summary:{version:1,calculators:evidence.total,...(requests.length?{collectionForms:requests.length,collectionCases:requests.length*4}:{}),...(state.total?{programs:state.total,programCases:state.records.length*8}:{}),...(ruleCases?{ruleCases}:{}),caseCount:records.reduce((n,r)=>n+r.cases.length,0),sourceProblems,inconclusive},records};
}
// Runs only when the owner launches the batch quality audit, never in the
// normal interactive preview or public website. Use the actual known script's
// event listeners and output; do not call its internal implementation.
export function browserCalculationProbe(records){
 let passed=0,failed=0,measured=0;const diagnostics=[];
  // One bounded structured diagnostic per failed case, never raw DOM text,
  // submitted fields, exception messages or stack traces.
  const fail=(record,kind,index,code,field)=>{failed++;if(diagnostics.length<80)diagnostics.push({kind,id:record.collection?'xs-collection-'+record.collection:record.id,caseIndex:index,code,...(field?{field}:{})})};
  for(const record of records){
   if(record.collection){
    const box=document.getElementById('xs-collection-'+record.collection),form=box?.querySelector('form'),controls=form?[...form.querySelectorAll('input,select')]:[],consent=form?.querySelector('input[name="consent"]'),button=form?.querySelector('button[type="submit"]'),fields=record.schema.fields.filter(f=>!['computed','lookup'].includes(f.type));
    const get=f=>controls.find(el=>el.name==='f_'+f.key),before=fields.map(f=>get(f)?.value),consentBefore=consent?.checked;
    let caseIndex=0;const check=fn=>{const index=caseIndex++;measured++;let ok=false;try{ok=!!fn()}catch{}if(ok)passed++;else fail(record,'collection',index,['collection_structure','collection_invalid_acceptance','collection_valid_rejection','collection_private_safety'][index])};
    check(()=>!!form&&controls.length===fields.length+1&&fields.every(f=>{const el=get(f);return !!el&&el.required===f.required&&(f.type==='choice'?el.tagName==='SELECT'&&JSON.stringify([...el.options].slice(1).map(o=>o.value))===JSON.stringify(f.options):el.type===(['integer','decimal'].includes(f.type)?'number':f.type)&&(!['integer','decimal'].includes(f.type)||Number(el.min)===f.min&&Number(el.max)===f.max&&el.step===(f.type==='integer'?'1':'any')))}));
    check(()=>{consent.checked=false;for(const f of fields)get(f).value='';return !form.checkValidity()});
    check(()=>{consent.checked=true;for(const f of fields)get(f).value=f.type==='email'?'qa@example.invalid':f.type==='date'?'2030-01-02':f.type==='choice'?f.options[0]:['integer','decimal'].includes(f.type)?String(f.min):'QA';return form.checkValidity()});
    check(()=>!!button?.disabled&&form.getAttribute('action')==='#'&&consent?.required&&!form.elements.namedItem('release')&&!form.elements.namedItem('requestId'));
    try{for(let i=0;i<fields.length;i++)get(fields[i]).value=before[i]??'';consent.checked=consentBefore}catch{}continue;
   }
   if(record.outputs){
    const box=document.getElementById(record.id)?.closest('[data-xs-program]'),inputs=box?[...box.querySelectorAll('input[data-xs-program-input],select[data-xs-program-input]')]:[],outputs=box?[...box.querySelectorAll('output[data-xs-program-output]')]:[];
    const byInput=new Map(inputs.map(el=>[el.getAttribute('data-xs-program-input'),el])),byOutput=new Map(outputs.map(el=>[el.getAttribute('data-xs-program-output'),el])),before=inputs.map(el=>el.value);
    const usable=inputs.length===record.fields.length&&outputs.length===record.outputs.length&&record.fields.every(k=>byInput.has(k))&&record.outputs.every(k=>byOutput.has(k));
    for(const [i,c] of record.cases.entries()){measured++;if(!usable){fail(record,'program',i,'program_controls_missing');continue}try{
     for(const k of record.fields){const el=byInput.get(k);el.value=c.kind==='empty'?'':String(c.values[k]);el.dispatchEvent(new Event('input',{bubbles:true}))}
     const mismatch=record.outputs.find(k=>byOutput.get(k).textContent!==((c.kind==='empty'||c.kind==='invalid')?box.getAttribute('data-xs-program-empty'):c.expected[k]===null?box.getAttribute('data-xs-program-bad'):c.expected[k]));
     if(!mismatch)passed++;else fail(record,'program',i,c.kind==='empty'||c.kind==='invalid'?'program_input_validation':'program_output_mismatch',mismatch);
    }catch{fail(record,'program',i,'probe_exception')}}
    try{for(let i=0;i<inputs.length;i++){inputs[i].value=before[i];inputs[i].dispatchEvent(new Event('input',{bubbles:true}))}}catch{}
    continue;
   }
   const heading=document.getElementById(record.id),box=heading?.closest('[data-xs-calculator="1"]'),output=box?.querySelector('[data-xs-calculation]'),inputs=box?[...box.querySelectorAll('input[data-xs-number]')]:[];const fields=new Map(inputs.map(el=>[el.getAttribute('data-xs-number'),el]));const before=inputs.map(el=>el.value);const usable=!!output&&inputs.length===record.fields.length&&fields.size===inputs.length&&record.fields.every(k=>fields.has(k));
   for(const [i,c] of record.cases.entries()){measured++;if(!usable){fail(record,'calculator',i,'calculator_controls_missing');continue}try{for(const key of record.fields){const el=fields.get(key);el.value=c.kind==='empty'?'':String(c.values[key]);el.dispatchEvent(new Event('input',{bubbles:true}))}const expected=c.kind==='empty'?output.getAttribute('data-xs-empty'):c.kind==='undefined'?output.getAttribute('data-xs-undefined'):c.expected;let visibility=true;if(record.show){const section=document.getElementById(record.show.id)?.closest('[data-xs-component]');visibility=!!section&&section.getAttribute('data-xs-component')===record.show.kind&&section.hidden===!c.visible&&((getComputedStyle(section).display!=='none')===c.visible)}if(expected!==null&&output.textContent===expected&&visibility)passed++;else fail(record,'calculator',i,!visibility?'calculator_visibility_mismatch':c.kind==='empty'||c.kind==='undefined'?'calculator_input_validation':'calculator_output_mismatch')}catch{fail(record,'calculator',i,'probe_exception')}}
   // Restore the original saved input defaults even though this frame is disposable.
   try{for(let i=0;i<inputs.length;i++){inputs[i].value=before[i];inputs[i].dispatchEvent(new Event('input',{bubbles:true}))}}catch{}
  }
 return {passed,failed,measured,...(diagnostics.length?{diagnostics}:{})};
}
function browserCalculationWrapper(plan,probe){
 let sent=false;function run(){if(sent)return;sent=true;const {passed,failed,measured,diagnostics}=probe(plan.records);parent.postMessage({type:'xsus-behavior-v1',behaviorVersion:1,caseCount:measured,passed,failed,ready:true,...(diagnostics?.length?{diagnosticCases:diagnostics}:{})},'*')}
 if(document.readyState==='complete')run();else addEventListener('load',run,{once:true});
}
export const privateCalculationScript=plan=>'('+browserCalculationWrapper.toString()+')('+JSON.stringify({records:plan.records}).replace(/</g,'\\u003c')+','+browserCalculationProbe.toString()+');';
