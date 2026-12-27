// V9.3 typed input grammar. Only explicit finite numerical domains are
// compiled; no invented prices, external calls or executable user text.
const label=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=100&&!/[<>\u0000-\u001f]/u.test(s);
const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim();
const number=n=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<=1e9&&!Object.is(n,-0);
const own=(o,k)=>Object.hasOwn(o,k);
export function validProgramDomain(d){
 if(!d||typeof d!=='object'||Array.isArray(d))return false;
 if(d.kind==='choice'){
  return Object.keys(d).length===2&&Array.isArray(d.options)&&d.options.length>=2&&d.options.length<=6&&d.options.every(o=>o&&Object.keys(o).length===2&&label(o.label)&&number(o.value))&&new Set(d.options.map(o=>fold(o.label))).size===d.options.length&&new Set(d.options.map(o=>o.value)).size===d.options.length;
 }
 return ['integer','decimal'].includes(d.kind)&&Object.keys(d).length===3&&number(d.min)&&number(d.max)&&d.min<d.max&&(d.kind==='decimal'||Number.isSafeInteger(d.min)&&Number.isSafeInteger(d.max));
}
export function validProgramInput(field){
 return !!field&&/^[a-z][a-z0-9_]{0,23}$/.test(field.key)&&label(field.label)&&(own(field,'domain')?Object.keys(field).length===3&&validProgramDomain(field.domain):Object.keys(field).length===2);
}
export function parseProgramInput(raw,identifier){
 const text=raw.trim(),match=/^(.*?)\s*\[([^\[\]]+)\]$/u.exec(text);
 if(!match&&/[\[\]]/u.test(text))throw Error('Invalid input domain');
 const base=(match?match[1]:text).trim(),f=/^([a-z][a-z0-9_]{0,23})\s*=\s*(.+)$/u.exec(base),field=f?{key:f[1],label:f[2].trim()}:{key:identifier(base),label:base};
 if(match){
  const domain=match[2].trim(),range=/^(integer|num[eë]r i plot[eë]|entier|decimal|dhjetor|d[eé]cimal)\s+(-?\d+(?:\.\d+)?)\s*\.\.\s*(-?\d+(?:\.\d+)?)$/iu.exec(domain),choice=/^(?:choice|zgjedhje|choix)\s+(.+)$/iu.exec(domain);
  if(range)field.domain={kind:/^(?:integer|numer i plote|entier)$/u.test(fold(range[1]))?'integer':'decimal',min:Number(range[2]),max:Number(range[3])};
  else if(choice)field.domain={kind:'choice',options:choice[1].split('|').map(s=>{const m=/^\s*([^=|]+?)\s*=\s*(-?\d+(?:\.\d+)?)\s*$/u.exec(s);if(!m)throw Error('Invalid choice');return {label:m[1].trim(),value:Number(m[2])}})};
  else throw Error('Unsupported input domain');
 }
 if(!validProgramInput(field))throw Error('Invalid input');return field;
}
export const hasTypedInputs=graph=>graph.inputs.some(f=>f.domain!==undefined);
// The generated JS binds each typed field's numeric contract to exact
// compiled functions without embedding labels or free-form user text.
export function compiledInputDomains(records){
 return Object.fromEntries(records.filter(r=>hasTypedInputs(r.graph)).map(r=>[r.id,r.graph.inputs.filter(f=>f.domain).map(f=>f.domain.kind==='choice'?{key:f.key,kind:'choice',values:f.domain.options.map(o=>o.value)}:{key:f.key,kind:f.domain.kind,min:f.domain.min,max:f.domain.max})]));
}
export const typedProgramCss='\n/* XSUS typed program inputs */.xs-program-inputs select{width:100%;min-width:0;max-width:100%;min-height:44px;padding:.7rem;font:inherit;color:var(--fg);background:var(--bg);border:1px solid var(--accent);border-radius:.5rem}';
const choices={en:'Choose an option',sq:'Zgjidh një opsion',fr:'Choisir une option'};
export function typedInputMarkup(field,lang,escape){
 if(!validProgramInput(field)||!field.domain)throw Error('Invalid typed input');
 const d=field.domain,k=field.key;
 if(d.kind==='choice')return '<select data-xs-program-input="'+k+'"><option value="">'+escape(choices[lang])+'</option>'+d.options.map(o=>'<option value="'+o.value+'">'+escape(o.label)+'</option>').join('')+'</select>';
 return '<input type="number" data-xs-program-input="'+k+'" step="'+(d.kind==='integer'?'1':'any')+'" min="'+d.min+'" max="'+d.max+'">';
}
// QA uses the exact declared domain, with independently evaluated outcomes.
export function validProgramValue(field,n){
 if(!Number.isFinite(n)||Math.abs(n)>1e12)return false;
 const d=field.domain;if(!d)return true;
 return d.kind==='choice'?d.options.some(o=>o.value===n):n>=d.min&&n<=d.max&&(d.kind==='decimal'||Number.isSafeInteger(n));
}

// A new, versioned interpreter; keep legacy executable bytes unchanged.
export function runTypedPrograms(compiled,compiledDomains){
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
}
export const programScriptV2='('+runTypedPrograms.toString()+')();';
