import {numericArity,hasNumericFunctions,extendedRuntime} from './numeric-functions.mjs?v=155';
import {parseInertSource} from './preview-isolation.mjs?v=152';
import {hasTypedTransfer,transferScriptV2,validTransferDefinitions} from './typed-transfer-runtime.mjs?v=124';
import {runTypedPrograms,compiledInputDomains,programScriptV2,hasTypedInputs,validProgramInput} from './program-input-domain.mjs?v=120';
export {hasNumericFunctions};
export const programScriptV3=extendedRuntime(programScriptV2);
export {programScriptV2,hasTypedInputs} from './program-input-domain.mjs?v=120';
import {transferScript} from './program-transfer-preview.mjs?v=152';
// Exact mirror of the trusted XSUS program runtime and numeric source emitter.
function runPrograms(compiled){
 const limit=1e12,checked=n=>{if(!Number.isFinite(n)||Math.abs(n)>limit)throw Error();return n};
 function evaluate(tokens,values){
  if(!Array.isArray(tokens)||!tokens.length||tokens.length>160)throw Error();
  const stack=[];for(const t of tokens){if(typeof t==='number'){stack.push(checked(t));continue}if(typeof t==='string'&&t.startsWith('$')&&values.has(t.slice(1))){stack.push(checked(values.get(t.slice(1))));continue}if(stack.length<2||!['+','-','*','/'].includes(t))throw Error();const b=stack.pop(),a=stack.pop();stack.push(checked(t==='+'?a+b:t==='-'?a-b:t==='*'?a*b:a/b))}if(stack.length!==1)throw Error();return stack[0];
 }
 function predicate(c,values){
  const a=checked(values.get(c.field)),b=checked(c.threshold);
  switch(c.compare){case '>=':return a>=b;case '<=':return a<=b;case '>':return a>b;case '<':return a<b;case '==':return a===b;case '!=':return a!==b;default:throw Error()}
 }
 for(const box of document.querySelectorAll('section[data-xs-program]')){
  let graph;try{graph=JSON.parse(box.getAttribute('data-xs-program'));if(!Array.isArray(graph.inputs)||!Array.isArray(graph.outputs)||graph.inputs.length>8||graph.outputs.length>6)continue}catch{continue}
  const fields=[...box.querySelectorAll('input[data-xs-program-input]')],outputs=[...box.querySelectorAll('output[data-xs-program-output]')];
  const byInput=new Map(fields.map(e=>[e.getAttribute('data-xs-program-input'),e])),byOutput=new Map(outputs.map(e=>[e.getAttribute('data-xs-program-output'),e]));
  if(fields.length!==graph.inputs.length||outputs.length!==graph.outputs.length||byInput.size!==fields.length||byOutput.size!==outputs.length)continue;
  function update(){
   const values=new Map();
   for(const f of graph.inputs){const el=byInput.get(f.key);if(!el||el.value.trim()===''||!Number.isFinite(el.valueAsNumber)||Math.abs(el.valueAsNumber)>limit){for(const out of outputs)out.textContent=box.getAttribute('data-xs-program-empty');return}values.set(f.key,el.valueAsNumber)}
   const pending=[...graph.outputs];
   // Each iteration can expose newly available derived values. Undefined
   // outputs do not invalidate independent branches of the graph.
   for(let pass=0;pass<graph.outputs.length&&pending.length;pass++){
    for(let i=pending.length-1;i>=0;i--){
     const n=pending[i],p=n.program;if(!byOutput.has(n.key))continue;
     const tokens=Array.isArray(p)?p:[...(p.yes??[]),...(p.no??[]),...(p.version===2?p.conditions??[]:[p]).map(c=>'$'+c.field)];
     if(tokens.some(t=>typeof t==='string'&&t.startsWith('$')&&!values.has(t.slice(1))))continue;
     let value;try{const matches=Array.isArray(p)?null:p.version===2?p.conditions.map(c=>predicate(c,values)):[predicate(p,values)];const selected=Array.isArray(p)?p:((p.mode==='any'?matches.some(Boolean):matches.every(Boolean))?p.yes:p.no);value=compiled?compiled[box.getAttribute('aria-labelledby')][n.key](values,checked):evaluate(selected,values)}catch{value=NaN}
     values.set(n.key,value);byOutput.get(n.key).textContent=Number.isFinite(value)?String(Number(value.toPrecision(12))):box.getAttribute('data-xs-program-bad');pending.splice(i,1);
    }
   }
   for(const n of pending)if(byOutput.has(n.key))byOutput.get(n.key).textContent=box.getAttribute('data-xs-program-bad');
  }
  for(const field of fields)field.addEventListener('input',update);update();
 }
}
export const programScript='('+runPrograms.toString()+')();';
function emitExpression(tokens){
 if(!Array.isArray(tokens)||!tokens.length||tokens.length>160)throw Error('Invalid numeric source');
 const stack=[];for(const t of tokens){
  if(typeof t==='number'){if(!Number.isFinite(t)||Math.abs(t)>1e12)throw Error('Invalid literal');stack.push(String(t))}
  else if(typeof t==='string'&&/^\$[a-z][a-z0-9_]{0,23}$/u.test(t))stack.push('check(values.get('+JSON.stringify(t.slice(1))+'))');
  else if(numericArity(t)){if(stack.length<numericArity(t))throw Error('Invalid function arity');const args=stack.splice(stack.length-numericArity(t));stack.push('check(Math.'+t+'('+args.join(',')+'))')}
  else {if(!['+','-','*','/'].includes(t)||stack.length<2)throw Error('Unsupported operator');const b=stack.pop(),a=stack.pop();stack.push('check(('+a+')'+t+'('+b+'))')}
 }
 if(stack.length!==1)throw Error('Invalid numeric source');return stack[0];
}
function emitPredicate(c){return '(check(values.get('+JSON.stringify(c.field)+'))'+({'==':'===','!=':'!=='}[c.compare]??c.compare)+String(c.threshold)+')'}
function emitNode(p){if(Array.isArray(p))return emitExpression(p);
 const condition=p.version===2?p.conditions.map(emitPredicate).join(p.mode==='all'?'&&':'||'):emitPredicate(p);
 return '(('+condition+')?('+emitExpression(p.yes)+'):('+emitExpression(p.no)+'))';
}
// Original JS source for offline export. Only validated numeric AST nodes
// participate; labels, descriptions and raw prompt text are never executable.
export function compileProgramArtifact(records){
 const bodies=records.map(({id,graph})=>{
  return JSON.stringify(id)+':{'+graph.outputs.map(n=>JSON.stringify(n.key)+':(values,check)=>check('+emitNode(n.program)+')').join(',\n')+'}';
 });
 const typed=records.some(r=>hasTypedInputs(r.graph));
 return '('+(typed?runTypedPrograms:runPrograms).toString()+')({\n'+bodies.join(',\n')+'\n}'+(typed?','+JSON.stringify(compiledInputDomains(records)):'')+');'+(records.some(r=>r.graph.link)?'\n'+(hasTypedTransfer(records)?transferScriptV2:transferScript):'');
}

// Only the checked interpreter is executed in the sandbox; never project JS.
export function validProgramArtifact(document,files){
 try{
  const records=[];
  for(const path of Object.keys(files).filter(p=>p.endsWith('.html')).sort()){
   const page=parseInertSource(document,files[path]);
   const boxes=[...page.querySelectorAll('section[data-xs-program]')];if(boxes.length>4)return false;if(boxes.length){const src='../'.repeat(path.split('/').length-1)+'xs-program.js';if(![...page.querySelectorAll('script[src]')].some(s=>s.getAttribute('src')===src&&s.hasAttribute('defer')))return false;}
   for(const box of boxes){const id=box.getAttribute('aria-labelledby'),graph=JSON.parse(box.getAttribute('data-xs-program'));if(!/^xs-program-[1-9][0-9]*$/.test(id)||!Array.isArray(graph.inputs)||graph.inputs.length>8||graph.inputs.some(f=>!validProgramInput(f))||!Array.isArray(graph.outputs)||graph.outputs.length>6||graph.outputs.some(n=>typeof n.key!=='string'||!Array.isArray(n.program)&&typeof n.program!=='object'))return false;records.push({id,path,graph})}
  }
  return records.length>0&&records.length<=4&&new Set(records.map(r=>r.id)).size===records.length&&validTransferDefinitions(records)&&files['xs-program.js']===compileProgramArtifact(records);
 }catch{return false}
}
