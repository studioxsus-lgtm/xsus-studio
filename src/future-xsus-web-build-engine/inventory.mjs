// Owner-only, revision-bound inventory on the existing durable operations store.
// We never reconstruct past movements for legacy catalogues.
import {reservedFor} from './order-contract.mjs';
const LIMIT=150,MAX=1000000,uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v),int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const kinds=['catalog.create','catalog.update','catalog.remove','inventory.receive','inventory.adjust','order.reserve','order.cancelled','order.fulfilled'];
const note=v=>typeof v==='string'&&v.trim().length>0&&v.trim().length<=120&&!/[\u0000-\u001f]/u.test(v);
const keys=(p,ks)=>p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===ks.length&&ks.every(k=>Object.hasOwn(p,k));
const empty=()=>({version:1,thresholds:[],movements:[],omitted:0});
function raw(state){return state.inventory??=empty()}
export function inventoryBalances(state){
 return new Map(state.catalog.map(c=>{const reserved=reservedFor(state.orders,c.id);return [c.id,{id:c.id,name:c.name,available:c.stock,reserved,onHand:c.stock+reserved}]}))
}
export function inventoryView(state){
 const inv=state.inventory??empty(),thresholds=new Map(inv.thresholds.map(t=>[t.id,t.threshold]));
 return {version:1,products:[...inventoryBalances(state).values()].map(({name,...r})=>{const threshold=thresholds.get(r.id)??null;return {...r,threshold,low:threshold!==null&&r.available<=threshold}}),movements:structuredClone(inv.movements),omitted:inv.omitted};
}
export function validateInventory(state){
 const inv=state.inventory;if(inv===undefined)return;
 const balance=v=>v===null||keys(v,['available','reserved'])&&int(v.available,0,MAX)&&int(v.reserved,0,MAX)&&v.available+v.reserved<=MAX;
 if(!keys(inv,['version','thresholds','movements','omitted'])||inv.version!==1||!int(inv.omitted,0,Number.MAX_SAFE_INTEGER)||!Array.isArray(inv.thresholds)||inv.thresholds.length>100||new Set(inv.thresholds.map(t=>t.id)).size!==inv.thresholds.length||inv.thresholds.some(t=>!keys(t,['id','threshold'])||!uuid(t.id)||!state.catalog.some(c=>c.id===t.id)||!int(t.threshold,0,MAX))||!Array.isArray(inv.movements)||inv.movements.length>LIMIT||inv.movements.some(m=>!keys(m,['id','name','kind','at','before','after','reference'])||!uuid(m.id)||typeof m.name!=='string'||!m.name.trim()||m.name.length>120||!kinds.includes(m.kind)||typeof m.at!=='string'||!Number.isFinite(Date.parse(m.at))||!balance(m.before)||!balance(m.after)||(!m.before&&!m.after)||!(m.reference===null||note(m.reference))))throw Error('Invalid inventory storage');
}
export function mutateInventory(state,action,p){
 const required=action==='inventory.configure'?['id','threshold']:action==='inventory.receive'?['id','quantity','reference']:action==='inventory.adjust'?['id','stock','reference']:null;
 if(!required||!keys(p,required)||!uuid(p.id))throw TypeError('Invalid inventory payload');
 const item=state.catalog.find(c=>c.id===p.id);if(!item)throw Error('Not found');
 if(action==='inventory.configure'){
  if(p.threshold!==null&&!int(p.threshold,0,MAX))throw TypeError('Invalid inventory threshold');
  const inv=raw(state);inv.thresholds=inv.thresholds.filter(t=>t.id!==p.id);if(p.threshold!==null)inv.thresholds.push({id:p.id,threshold:p.threshold});return;
 }
 if(!note(p.reference))throw TypeError('Invalid inventory reference');
 const qty=action==='inventory.receive'?p.quantity:p.stock;
 if(!int(qty,action==='inventory.receive'?1:0,MAX))throw TypeError('Invalid inventory quantity');
 const stock=action==='inventory.receive'?item.stock+qty:qty;
 if(stock+reservedFor(state.orders,item.id)>MAX)throw Error('Stock reconciliation required');
 if(stock===item.stock)throw TypeError('Inventory unchanged');
 item.stock=stock;
}
// Called within the same checkout/mutation transaction, after all domain validation.
export function recordInventory(state,before,kind,now,reference=null){
 if(!kinds.includes(kind))return;
 const after=inventoryBalances(state),inv=raw(state),at=new Date(now).toISOString();
 const projection=b=>b?{available:b.available,reserved:b.reserved}:null;
 for(const id of new Set([...before.keys(),...after.keys()])){
  const a=before.get(id),b=after.get(id);
  if(a&&b&&a.available===b.available&&a.reserved===b.reserved)continue;
  inv.movements.push({id,name:(b??a).name,kind,at,before:projection(a),after:projection(b),reference:reference===null?null:reference.trim()});
 }
 inv.thresholds=inv.thresholds.filter(t=>after.has(t.id));
 if(inv.movements.length>LIMIT){const excess=inv.movements.length-LIMIT;inv.omitted+=excess;inv.movements=inv.movements.slice(-LIMIT)}
}
