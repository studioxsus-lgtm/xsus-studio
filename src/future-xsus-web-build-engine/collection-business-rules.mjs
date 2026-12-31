// Server-authoritative business logic for a generated collection.
// Closed numeric AST and typed comparisons: no eval, SQL, external I/O or side effects.
import {compileProgramExpression} from './program-source.mjs';
import {validCalculationProgram,programFields,predicates} from './source-synthesis.mjs';
import {numericArity,numericInterval} from './numeric-functions.mjs';
import {parseBusinessNumber,businessNumberPattern} from './business-number.mjs';
const fold=s=>String(s).normalize('NFD').replace(/\p{M}/gu,'').trim().toLowerCase();
const fieldName=s=>fold(s).replace(/^"([^"]+)"$/u,"$1");
const key=/^[a-z][a-z0-9_]{0,23}$/;
const label=s=>typeof s==='string'&&s.trim()===s&&s.length>0&&s.length<=80&&!/[<>\u0000-\u001f]/u.test(s);
const own=(o,k)=>Object.hasOwn(o,k);
const exact=(o,keys)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>own(o,k));
const number=n=>typeof n==='number'&&Number.isFinite(n)&&Math.abs(n)<=1e12;
const numeric=f=>f.required&&['integer','decimal','computed','lookup'].includes(f.type);
const comparison=['>=','>','<=','<','==','!='];
export const isBusinessRule=raw=>/^(?:llogarit|calculate|calcule(?:r|z)?|prano vet[eë]m n[eë]se|accept only if|accepte(?:r|z)? seulement si|k[eë]rko|require|exigez)\b/iu.test(raw.trim());
function resolve(fields,raw){
 const a=fields.filter(f=>numeric(f)&&(fold(f.label)===fieldName(raw)||f.key===fieldName(raw)));
 if(a.length!==1)throw Error('Unknown or ambiguous business field');return a[0].key;
}
function operand(fields,raw){
 const n=parseBusinessNumber(raw.trim());if(number(n))return {kind:'number',value:n};
 return {kind:'field',value:resolve(fields,raw)};
}
function predicate(raw,fields){
 let x=raw.trim();
 // Known multilingual comparison phrases are intentionally bounded.
 const substitutions=[
 [/\s+(?:to be at least|is at least|at least|te jete te pakten|eshte te pakten|te pakten|minimumi|soit au moins|est au moins|au moins)\s+/giu,' >= '],
 [/\s+(?:to be at most|is at most|at most|does not exceed|nuk kalon|me se shumti|maksimumi|soit au plus|est au plus|au plus|ne depasse pas)\s+/giu,' <= '],
 [/\s+(?:is greater than|greater than|more than|me shume se|est superieur a|plus de)\s+/giu,' > '],
 [/\s+(?:is less than|less than|me pak se|est inferieur a|moins de)\s+/giu,' < '],
 [/\s+(?:equals|is equal to|eshte e barabarte me|est egal a|egal a)\s+/giu,' == ']
 ];
 x=fold(x);for(const [re,v] of substitutions)x=x.replace(re,v);
 const m=/^(.+?)\s*(>=|<=|==|!=|>|<)\s*(.+)$/u.exec(x);if(!m)throw Error('Missing comparison');
 return {left:resolve(fields,m[1]),compare:m[2],right:operand(fields,m[3])};
}
function condition(raw,fields){
 // Parse complete comparisons first: written numbers can themselves contain
 // Albanian "e" or French "et". Only split a conjunction if each half parses.
 try{return {mode:'all',predicates:[predicate(raw,fields)]}}catch{}
 const possibilities=[];
 for(const m of raw.matchAll(/\s+(and|or|dhe|ose|et|ou)\s+/giu)){
  try{const a=predicate(raw.slice(0,m.index),fields),b=predicate(raw.slice(m.index+m[0].length),fields);possibilities.push({mode:/^(?:or|ose|ou)$/iu.test(m[1])?'any':'all',predicates:[a,b]})}catch{}
 }
 if(possibilities.length!==1)throw Error('Ambiguous business guard');return possibilities[0];
}
// V13.5: conditional obligations. A trigger and its consequence are
// independent, bounded groups. Quoted choice literals resolve to exact schema
// values; presence is evaluated on normalized inputs, never browser claims.
function obligationPredicate(raw,fields){
 const match=/^(.+?)\s*(==|!=|\s+(?:equals|is equal to|is|[eë]sht[eë]|est [eé]gal [aà]|est)\s+)\s*"([^"\r\n]+)"$/iu.exec(raw.trim());
 if(match){
  const found=fields.filter(f=>f.type==='choice'&&f.required&&(fold(f.label)===fieldName(match[1])||f.key===fieldName(match[1])));
  if(found.length!==1||!found[0].options.includes(match[3]))throw Error('Unknown choice in business rule');
  return {kind:'choice',field:found[0].key,compare:match[2]==='!='?'!=':'==',value:match[3]};
 }
 const presence=/^(.+?)\s+(?:is provided|be provided|to be provided|eshte plotesuar|te plotesohet|est renseignee?|soit renseignee?)$/u.exec(fold(raw));
 if(presence){
  const found=fields.filter(f=>!f.required&&['text','email','date','integer','decimal','choice'].includes(f.type)&&(fold(f.label)===fieldName(presence[1])||f.key===fieldName(presence[1])));
  if(found.length!==1)throw Error('Unknown optional field in business rule');
  return {kind:'present',field:found[0].key};
 }
 return {kind:'numeric',...predicate(raw,fields)};
}
function obligationGroup(raw,fields){
 try{return {mode:'all',predicates:[obligationPredicate(raw,fields)]}}catch{}
 const possibilities=[];
 for(const m of raw.matchAll(/\s+(and|or|dhe|ose|et|ou)\s+/giu)){
  try{possibilities.push({mode:/^(?:or|ose|ou)$/iu.test(m[1])?'any':'all',predicates:[obligationPredicate(raw.slice(0,m.index),fields),obligationPredicate(raw.slice(m.index+m[0].length),fields)]})}catch{}
 }
 if(possibilities.length!==1)throw Error('Ambiguous conditional obligation');return possibilities[0];
}
export function compileConditionalObligation(raw,fields){
 const intro=/^(?:require|k[eë]rko(?: q[eë])?|exigez(?: que)?)\s+(.+)$/iu.exec(raw);
 if(!intro)throw Error('Unsupported conditional obligation');
 const choices=[];
 for(const m of intro[1].matchAll(/\s+(when|kur|lorsque)\s+/giu)){
  try{choices.push({mode:'when',trigger:obligationGroup(intro[1].slice(m.index+m[0].length),fields),require:obligationGroup(intro[1].slice(0,m.index),fields)})}catch{}
 }
 if(choices.length!==1)throw Error('Ambiguous conditional obligation');return choices[0];
}
function conditionalExpression(raw,fields){
 const m=/^(.+?)\s+(?:when|kur|lorsque)\s+(.+?),\s*(?:otherwise|p[eë]rndryshe|sinon)\s+(.+)$/iu.exec(raw);
 if(!m)return raw;
 const c=condition(m[2],fields);if(c.predicates.some(p=>p.right.kind!=='number'||Math.abs(p.right.value)>1e9))throw Error('Conditional expression requires a numeric threshold');
 const compare=c.predicates.map(p=>p.left+' '+p.compare+' '+p.right.value).join(c.mode==='any'?' or ':' and ');
 return 'if('+compare+', '+m[1]+', '+m[3]+')';
}
export function compileBusinessRules(raw,base){
 const nodes=[...base],derived=[],guards=[];
 for(const rule of raw){
  const calculation=/^(?:llogarit|calculate|calcule(?:r|z)?)\s+(.+?)\s*(?:=|\s+si\s+|\s+as\s+|\s+comme\s+)\s*(.+)$/iu.exec(rule);
  if(calculation){
   const name=calculation[1].trim(),id=fold(name).replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'');
   if(!label(name)||!key.test(id)||nodes.some(f=>f.key===id)||derived.length>=4)throw Error('Invalid computed field');
   const f={key:id,label:name,type:'computed',required:true};nodes.push(f);derived.push({f,expression:calculation[2]});continue;
  }
  if(/^(?:require|k[eë]rko|exigez)\s/iu.test(rule)){if(guards.length>=4)throw Error('Too many business rules');guards.push({obligation:rule.replace(/[.!]$/,'')});continue}
  const guard=/^(?:prano vet[eë]m n[eë]se|accept only if|accepte(?:r|z)? seulement si)\s+(.+)$/iu.exec(rule);
  if(!guard||guards.length>=4)throw Error('Unsupported business rule');guards.push(guard[1].replace(/[.!]$/,''));
 }
 if(!derived.length&&!guards.length||nodes.length>8)throw Error('Invalid business logic');
 const percent=new RegExp('(?<![\\p{L}\\d])('+businessNumberPattern+')\\s*(?:%|percent|p[eë]r qind|pour cent)(?![\\p{L}])','giu');
 for(const {f,expression} of derived){const normalized=expression.replace(percent,(_,v)=>{const n=parseBusinessNumber(v);if(!number(n))throw Error('Ambiguous percentage');return String(n)+'%'});f.program=compileProgramExpression(conditionalExpression(normalized,nodes),nodes.filter(numeric),null,null,{allowMacros:false})}
 const constraints=guards.map(g=>typeof g==='string'?condition(g,nodes):compileConditionalObligation(g.obligation,nodes));const fields=nodes;
 if(!validBusinessRules({fields,constraints}))throw Error('Invalid business logic');return {fields,constraints};
}
export function businessOrder(schema){
 const inputs=schema.fields.filter(f=>numeric(f)&&f.type!=='computed'),pending=schema.fields.filter(f=>f.type==='computed'),seen=new Set(inputs.map(f=>f.key)),out=[];
 for(const f of pending)if(!exact(f,['key','label','type','required','program'])||!f.required||!validCalculationProgram(f.program,{allowFunctions:true})||f.program?.show||!programFields(f.program,{allowFunctions:true}).length)throw Error('Invalid business formula');
 while(pending.length){const i=pending.findIndex(f=>programFields(f.program,{allowFunctions:true}).every(k=>seen.has(k)));if(i<0)throw Error('Invalid business dependency');const f=pending.splice(i,1)[0];out.push(f);seen.add(f.key)}
 return out;
}
// New extended operations require a bounded proof for their complete numeric
// dependency chain, on every source/schema validation. Existing schemas stay
// byte-compatible. Unknown lookup bounds are deliberately not inferred.
export const extendedBusinessProgram=p=>Array.isArray(p)&&p.some(t=>numericArity(t)>0);
function proveExtendedBusinessRules(schema,order){
 const needed=new Set(order.filter(f=>extendedBusinessProgram(f.program)).map(f=>f.key));
 if(!needed.size)return;
 for(const f of [...order].reverse())if(needed.has(f.key))for(const k of programFields(f.program,{allowFunctions:true}))needed.add(k);
 const ranges=new Map(schema.fields.filter(f=>f.required&&['integer','decimal'].includes(f.type)&&needed.has(f.key)).map(f=>[f.key,[f.min,f.max]]));
 const integers=new Set(schema.fields.filter(f=>f.required&&f.type==='integer').map(f=>f.key));
 const round=n=>Number(n.toPrecision(12));
 for(const f of order)if(needed.has(f.key)){
  const branches=Array.isArray(f.program)?[f.program]:[f.program.yes,f.program.no];
  if(programFields(f.program,{allowFunctions:true}).some(k=>!ranges.has(k)))throw Error('Unbounded business dependency');
  const proofs=branches.map(t=>numericInterval(t,ranges,integers));
  ranges.set(f.key,[round(Math.min(...proofs.map(p=>p.range[0]))),round(Math.max(...proofs.map(p=>p.range[1])))]);
  if(proofs.every(p=>p.integral))integers.add(f.key);
 }
}
export function validBusinessRules(schema){
 try{
  if(!Array.isArray(schema.constraints)||schema.constraints.length>4||schema.fields.filter(f=>f.type==='computed').length>4||!schema.constraints.length&&!schema.fields.some(f=>f.type==='computed')&&![4,5,6].includes(schema.version))return false;
  const order=businessOrder(schema);proveExtendedBusinessRules(schema,order);return schema.constraints.every(c=>validCollectionGuard(schema,c));
 }catch{return false}
}
export function validCollectionGuard(schema,guard){
 try{
  const field=k=>typeof k==='string'&&schema.fields.some(f=>f.key===k&&numeric(f));
  const validNumeric=p=>exact(p,['left','compare','right'])&&field(p.left)&&comparison.includes(p.compare)&&exact(p.right,['kind','value'])&&(p.right.kind==='number'?number(p.right.value):p.right.kind==='field'&&p.right.value!==p.left&&field(p.right.value));
  const group=(c,valid)=>exact(c,['mode','predicates'])&&['all','any'].includes(c.mode)&&Array.isArray(c.predicates)&&c.predicates.length>=1&&c.predicates.length<=2&&(c.predicates.length!==1||c.mode==='all')&&new Set(c.predicates.map(p=>JSON.stringify(p))).size===c.predicates.length&&c.predicates.every(valid);
  const typed=p=>{
   if(p?.kind==='numeric'){if(!exact(p,['kind','left','compare','right']))return false;const {kind,...rest}=p;return validNumeric(rest)}
   const f=schema.fields.find(f=>f.key===p?.field);
   if(p?.kind==='choice')return exact(p,['kind','field','compare','value'])&&f?.type==='choice'&&f.required&&['==','!='].includes(p.compare)&&f.options.includes(p.value);
   return p?.kind==='present'&&exact(p,['kind','field'])&&f&&!f.required&&['text','email','date','integer','decimal','choice'].includes(f.type)
  };
  return (c=>c?.mode==='when'?exact(c,['mode','trigger','require'])&&group(c.trigger,typed)&&group(c.require,typed):group(c,validNumeric))(guard);
 }catch{return false}
}
const rejected=()=>{throw Error('Business rule rejected')};
function compare(a,op,b){if(!number(a)||!number(b))return rejected();switch(op){case '>=':return a>=b;case '>':return a>b;case '<=':return a<=b;case '<':return a<b;case '==':return a===b;case '!=':return a!==b;default:return rejected()}}
function evaluate(program,values){
 let tokens=program;
 if(!Array.isArray(program)){const results=predicates(program).map(p=>compare(values[p.field],p.compare,p.threshold));tokens=(program.mode==='any'?results.some(Boolean):results.every(Boolean))?program.yes:program.no}
 const stack=[];for(const t of tokens){let n;if(typeof t==='number')n=t;else if(t.startsWith('$'))n=values[t.slice(1)];else if(numericArity(t)===1){const a=stack.pop();if(!number(a))return rejected();n=t==='abs'?Math.abs(a):t==='round'?Math.round(a):t==='ceil'?Math.ceil(a):Math.floor(a)}else{const b=stack.pop(),a=stack.pop();if(!number(a)||!number(b))return rejected();n=t==='min'?Math.min(a,b):t==='max'?Math.max(a,b):t==='+'?a+b:t==='-'?a-b:t==='*'?a*b:t==='/'?a/b:NaN}if(!number(n))return rejected();stack.push(n)}
 if(stack.length!==1)return rejected();return Number(stack[0].toPrecision(12));
}
export function applyBusinessRules(schema,inputs){
 if(![3,4,5,6].includes(schema.version))return inputs;
 if(!validBusinessRules(schema))throw TypeError('Invalid business rules');
 const computed=Object.assign(Object.create(null),inputs);
 for(const f of businessOrder(schema))computed[f.key]=evaluate(f.program,computed);
 for(const guard of schema.constraints)if(!matchesCollectionGuard(guard,computed))return rejected();
 // Stable schema order independent of topological evaluation order.
 return Object.fromEntries(schema.fields.map(f=>[f.key,computed[f.key]]));
}

export function matchesCollectionGuard(guard,values){
 const numericMatch=p=>compare(values[p.left],p.compare,p.right.kind==='number'?p.right.value:values[p.right.value]);
 const typedMatch=p=>{
  if(p.kind==='numeric')return numericMatch(p);
  const value=values[p.field];
  if(p.kind==='present')return value!==null&&value!==undefined;
  if(typeof value!=='string')return rejected();
  return p.compare==='=='?value===p.value:value!==p.value;
 };
 const matches=(group,fn)=>{const results=group.predicates.map(fn);return group.mode==='all'?results.every(Boolean):results.some(Boolean)};
 return guard.mode==='when'?(!matches(guard.trigger,typedMatch)||matches(guard.require,typedMatch)):matches(guard,numericMatch);
}
