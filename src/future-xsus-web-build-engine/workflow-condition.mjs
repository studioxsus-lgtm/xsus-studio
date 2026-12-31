// Typed, bounded approval routing. All conditions refer only to immutable
// approved source values; no external action, arbitrary code or implicit approval.
const exact=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
const key=v=>typeof v==='string'&&/^[a-z][a-z0-9_]{0,23}$/u.test(v)&&!['constructor','prototype'].includes(v);
const slug=v=>String(v).normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().trim().replace(/[^a-z0-9]+/g,'_').replace(/^_+|_+$/g,'');
const ops=['==','!=','>=','<=','>','<'],num=v=>typeof v==='number'&&Number.isFinite(v)&&Math.abs(v)<=1e12;
const choice=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=80&&!/[<>\u0000-\u001f]/u.test(v);
export function validWorkflowCondition(c,source){
 if(!exact(c,['mode','predicates'])||!['all','any'].includes(c.mode)||!Array.isArray(c.predicates)||c.predicates.length<1||c.predicates.length>2||c.predicates.length===1&&c.mode!=='all'||new Set(c.predicates.map(p=>JSON.stringify(p))).size!==c.predicates.length)return false;
 return c.predicates.every(p=>{
  if(!exact(p,['field','op','value'])||!key(p.field)||!ops.includes(p.op)||!(num(p.value)||choice(p.value)&&['==','!='].includes(p.op)))return false;
  if(!source)return true;
  const f=source.fields.find(f=>f.key===p.field);
  return !!f?.required&&(num(p.value)?['integer','decimal','computed','lookup'].includes(f.type):f.type==='choice'&&f.options.includes(p.value));
 });
}
export function parseWorkflowCondition(raw){
 const masked=raw.replace(/"[^"\n]*"|“[^”\n]*”|«[^»\n]*»/gu,m=>'#'.repeat(m.length));
 const joins=[...masked.matchAll(/\s+(and|or|dhe|ose|et|ou)\s+/giu)];
 if(joins.length>1)throw Error('Ambiguous workflow condition');
 const parts=joins.length?[raw.slice(0,joins[0].index),raw.slice(joins[0].index+joins[0][0].length)]:[raw];
 const predicates=parts.map(part=>{
  const m=/^\s*(.+?)\s*(>=|<=|==|!=|>|<)\s*(.+?)\s*$/u.exec(part);
  if(!m)throw Error('Invalid workflow condition');
  const q=/^(?:"([^"\n]+)"|“([^”\n]+)”|«([^»\n]+)»)$/u.exec(m[3]),n=/^-?\d+(?:[.,]\d+)?$/u.test(m[3])?Number(m[3].replace(',','.')):NaN;
  return {field:slug(m[1]),op:m[2],value:q?q[1]??q[2]??q[3]:n};
 });
 const c={mode:joins.length&&/^(?:or|ose|ou)$/iu.test(joins[0][1])?'any':'all',predicates};
 if(!validWorkflowCondition(c))throw Error('Invalid workflow condition');return c;
}
export function workflowConditionMatches(c,values){
 if(c===undefined)return true;
 if(!validWorkflowCondition(c))throw Error('Invalid workflow condition');
 const tests=c.predicates.map(({field,op,value})=>{
  const a=values?.[field];if(typeof a!==typeof value||typeof a==='number'&&!num(a))throw Error('Workflow source unavailable');
  return op==='=='?a===value:op==='!='?a!==value:op==='>='?a>=value:op==='<='?a<=value:op==='>'?a>value:a<value;
 });return c.mode==='all'?tests.every(Boolean):tests.some(Boolean);
}
