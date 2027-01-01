(function runTypedPrograms(compiled,compiledDomains){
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
  if(compiledDomains){
   const actual=graph.inputs.filter(f=>f.domain).map(f=>f.domain.kind==='choice'?{key:f.key,kind:'choice',values:f.domain.options.map(o=>o.value)}:{key:f.key,kind:f.domain.kind,min:f.domain.min,max:f.domain.max});
   if(JSON.stringify(actual)!==JSON.stringify(compiledDomains[box.getAttribute('aria-labelledby')]??[]))continue;
  }
  const fields=[...box.querySelectorAll('input[data-xs-program-input],select[data-xs-program-input]')],outputs=[...box.querySelectorAll('output[data-xs-program-output]')];
  const byInput=new Map(fields.map(e=>[e.getAttribute('data-xs-program-input'),e])),byOutput=new Map(outputs.map(e=>[e.getAttribute('data-xs-program-output'),e]));
  if(fields.length!==graph.inputs.length||outputs.length!==graph.outputs.length||byInput.size!==fields.length||byOutput.size!==outputs.length)continue;
  function update(){
   const values=new Map();
   for(const f of graph.inputs){
    const el=byInput.get(f.key),d=f.domain,n=el?.tagName==='SELECT'?Number(el.value):el?.valueAsNumber;
    let valid=!!el&&el.value.trim()!==''&&Number.isFinite(n)&&Math.abs(n)<=limit;
    if(valid&&d){if(d.kind==='choice')valid=el.tagName==='SELECT'&&Array.isArray(d.options)&&d.options.some(o=>String(o.value)===el.value&&o.value===n);else valid=el.tagName==='INPUT'&&['integer','decimal'].includes(d.kind)&&Number.isFinite(d.min)&&Number.isFinite(d.max)&&n>=d.min&&n<=d.max&&(d.kind==='decimal'||Number.isSafeInteger(n));}
    else if(valid)valid=el.tagName==='INPUT';
    if(!valid){for(const out of outputs)out.textContent=box.getAttribute('data-xs-program-empty');return}values.set(f.key,n)
   }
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
  for(const field of fields){field.addEventListener('input',update);if(field.tagName==='SELECT')field.addEventListener('change',update)}update();
 }
})({
"xs-program-1":{"base":(values,check)=>check(check((check(values.get("panels")))*(check(values.get("installation"))))),
"total":(values,check)=>check(check((check(values.get("base")))+(check(values.get("extra")))))}
},{"xs-program-1":[{"key":"panels","kind":"integer","min":1,"max":50},{"key":"installation","kind":"choice","values":[150,220]},{"key":"extra","kind":"decimal","min":0,"max":500}]});