// Fixed, typed inventory/slot allocations. Availability is derived from approved
// rows in the same project transaction; clients never submit a stock balance.
const exact=(v,ks)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
const key=v=>typeof v==='string'&&/^[a-z][a-z0-9_]{0,23}$/.test(v);
export function validCapacityRules(schema){
 const rules=schema.allocations;
 if(schema.access!=='private'||!Array.isArray(rules)||rules.length<1||rules.length>2)return false;
 return new Set(rules.map(r=>r?.via+':'+r?.capacity)).size===rules.length&&rules.every(r=>exact(r,['via','capacity','quantity'])&&key(r.via)&&key(r.capacity)&&key(r.quantity)&&schema.fields.some(f=>f.key===r.via&&f.type==='reference'&&f.required)&&schema.fields.some(f=>f.key===r.quantity&&f.type==='integer'&&f.required&&f.min>=1));
}
export function capacityTargets(schema){
 return (schema.allocations??[]).map(r=>({target:schema.fields.find(f=>f.key===r.via&&f.type==='reference')?.target,field:r.capacity,via:r.via,quantity:r.quantity}));
}
export function validCapacityTarget(schema,field){
 return !!schema?.fields.some(f=>f.key===field&&f.type==='integer'&&f.required&&f.min>=0);
}
export function capacityLedger(state,active=[]){
 const stored=new Map(state.collections.map(c=>[c.id,c])),definitions=new Map(),used=new Map();
 const k=(collection,row,field)=>collection+':'+row+':'+field;
 for(const c of [...state.collections,...active]){
  for(const a of capacityTargets(c.schema)){
   const target=stored.get(a.target)??active.find(x=>x.id===a.target);
   if(target&&!validCapacityTarget(target.schema,a.field))throw Error('Invalid collection storage');
   let fields=definitions.get(a.target);if(!fields)definitions.set(a.target,fields=new Set());fields.add(a.field)
  }
 }
 for(const c of state.collections)for(const r of c.records.filter(r=>r.status==='approved'))for(const a of capacityTargets(c.schema)){
  const target=stored.get(a.target),row=target?.records.find(x=>x.id===r.values[a.via]&&x.status==='approved'),quantity=r.values[a.quantity],total=row?.values[a.field];
  if(!validCapacityTarget(target?.schema,a.field)||!row||!Number.isSafeInteger(quantity)||quantity<1||!Number.isSafeInteger(total)||total<0)throw Error('Related record unavailable');
  const id=k(a.target,row.id,a.field),next=(used.get(id)??0)+quantity;if(next>total)throw Error('Insufficient collection capacity');used.set(id,next)
 }
 return (collection,row)=>{
  if(row.status!=='approved')return null;const fields=definitions.get(collection);if(!fields)return null;
  const availability={};for(const field of fields){const total=row.values[field],taken=used.get(k(collection,row.id,field))??0;if(!Number.isSafeInteger(total)||total<0||taken>total)throw Error('Invalid collection storage');availability[field]={total,used:taken,available:total-taken}}
  return availability
 }
}
