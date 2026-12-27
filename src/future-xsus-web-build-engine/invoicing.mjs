// Private project billing records. No fiscal issuance, Peppol, emails or payment.
// Order and catalogue amounts are authoritative; owner explicitly supplies tax treatment.
import {randomUUID} from 'node:crypto';
const LIMIT=60,MAX=10000000000,uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v),int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const keys=(p,k)=>p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===k.length&&k.every(x=>Object.hasOwn(p,x));
const txt=(v,max,optional=false)=>{if(typeof v!=='string'||v.trim().length>max||(!optional&&!v.trim())||/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/u.test(v))throw TypeError('Invalid billing field');return v.trim()};
const email=v=>{const s=txt(v,254,true);if(s&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s))throw TypeError('Invalid billing email');return s};
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00Z'))&&new Date(Date.parse(v+'T00:00Z')).toISOString().slice(0,10)===v;
const stamp=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(Date.parse(v)).toISOString()===v;
const empty=()=>({version:1,nextSequence:1,documents:[]});
const raw=s=>s.billing??=empty();
export const billingView=s=>structuredClone(s.billing??empty());
const sequence=n=>'BILL-'+String(n).padStart(6,'0');
function party(p,customer=false){
 const fields=customer?['name','address','taxId','email']:['name','address','taxId'];if(!keys(p,fields))throw TypeError('Invalid billing party');
 return {name:txt(p.name,120),address:txt(p.address,250),taxId:txt(p.taxId,80,true),...(customer?{email:email(p.email)}:{})}
}
function line(item,rate){
 if(!item||!uuid(item.id)||!int(item.quantity,1,100)||!int(item.priceMinor,0,100000000))throw TypeError('Invalid billing line');
 const grossMinor=item.priceMinor*item.quantity,denominator=10000+rate,taxMinor=Math.floor((grossMinor*rate+Math.floor(denominator/2))/denominator);
 return {id:item.id,name:txt(item.name,120),quantity:item.quantity,unitGrossMinor:item.priceMinor,grossMinor,taxMinor,netMinor:grossMinor-taxMinor};
}
function totals(lines){const grossMinor=lines.reduce((n,x)=>n+x.grossMinor,0),taxMinor=lines.reduce((n,x)=>n+x.taxMinor,0);if(!int(grossMinor,0,MAX))throw TypeError('Invalid billing total');return {grossMinor,taxMinor,netMinor:grossMinor-taxMinor}}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function mutateBilling(state,action,p,now){
 const b=raw(state),at=new Date(now).toISOString();
 if(action==='invoice.create'){
  if(!keys(p,['orderId','items','seller','customer','taxRateBps','taxReason','dueDate'])||!(p.orderId===null||uuid(p.orderId))||!Array.isArray(p.items)||!int(p.taxRateBps,0,10000)||!day(p.dueDate)||p.dueDate<at.slice(0,10))throw TypeError('Invalid billing payload');
  if(b.documents.length>=LIMIT)throw Error('Operational record quota exceeded');
  const seller=party(p.seller),customer=party(p.customer,true),taxReason=txt(p.taxReason,200,p.taxRateBps!==0);
  let items,currency,order=null;
  if(p.orderId!==null){
   if(p.items.length)throw TypeError('Invalid billing payload');
   order=state.orders.find(o=>o.id===p.orderId);if(!order||!['confirmed','fulfilled'].includes(order.status))throw Error('Order not billable');
   if(b.documents.some(d=>d.orderId===order.id&&d.status!=='void'))throw Error('Billing document already exists');
   items=order.items;currency=order.currency;
  }else{
   if(!p.items.length||p.items.length>20||new Set(p.items.map(i=>i?.id)).size!==p.items.length)throw TypeError('Invalid billing lines');
   items=p.items.map(i=>{
    if(!keys(i,['id','quantity'])||!uuid(i.id)||!int(i.quantity,1,100))throw TypeError('Invalid billing line');
    const product=state.catalog.find(c=>c.id===i.id);if(!product)throw Error('Not found');
    if(currency&&currency!==product.currency)throw TypeError('Mixed billing currency');currency=product.currency;return {...product,quantity:i.quantity};
   });
  }
  if(!['EUR','USD','GBP'].includes(currency)||!Array.isArray(items)||!items.length||items.length>20||items.reduce((n,x)=>n+x.quantity,0)>100)throw TypeError('Invalid billing lines');
  const lines=items.map(i=>line(i,p.taxRateBps)),sum=totals(lines);
  if(order&&sum.grossMinor!==order.totalMinor)throw Error('Invalid billing total');
  b.documents.push({id:randomUUID(),orderId:p.orderId,number:null,status:'draft',createdAt:at,finalizedAt:null,voidedAt:null,voidReason:null,seller,customer,dueDate:p.dueDate,currency,taxRateBps:p.taxRateBps,taxReason,lines,...sum});
 }else if(action==='invoice.finalize'||action==='invoice.void'){
  if(!keys(p,action==='invoice.finalize'?['id']:['id','reason'])||!uuid(p.id))throw TypeError('Invalid billing payload');
  const d=b.documents.find(x=>x.id===p.id);if(!d)throw Error('Not found');
  if(action==='invoice.finalize'){
   if(d.status!=='draft')throw Error('Invalid billing transition');
   if(d.orderId!==null&&!state.orders.some(o=>o.id===d.orderId&&['confirmed','fulfilled'].includes(o.status)))throw Error('Order not billable');
   d.number=sequence(b.nextSequence++);d.finalizedAt=at;d.status='finalized';
  }else{
   if(d.status==='void')throw Error('Invalid billing transition');
   d.voidReason=txt(p.reason,200);d.voidedAt=at;d.status='void';
  }
 }else throw TypeError('Invalid billing action');
}
export function voidOrderBilling(state,orderId,now){
 for(const d of state.billing?.documents??[])if(d.orderId===orderId&&d.status!=='void'){
  d.status='void';d.voidReason='order_cancelled';d.voidedAt=new Date(now).toISOString();
 }
}
// Verify persisted snapshots and arithmetic rather than trusting fields from a client.
export function validateBilling(state){
 const b=state.billing;if(b===undefined)return;
 try{
  if(!keys(b,['version','nextSequence','documents'])||b.version!==1||!int(b.nextSequence,1,LIMIT+1)||!Array.isArray(b.documents)||b.documents.length>LIMIT||new Set(b.documents.map(d=>d.id)).size!==b.documents.length)throw Error();
  const active=new Set(),numbers=new Set();
  for(const d of b.documents){
   if(!keys(d,['id','orderId','number','status','createdAt','finalizedAt','voidedAt','voidReason','seller','customer','dueDate','currency','taxRateBps','taxReason','lines','grossMinor','taxMinor','netMinor'])||!uuid(d.id)||!(d.orderId===null||uuid(d.orderId))||!['draft','finalized','void'].includes(d.status)||!stamp(d.createdAt)||!day(d.dueDate)||!['EUR','USD','GBP'].includes(d.currency)||!int(d.taxRateBps,0,10000)||!Array.isArray(d.lines)||d.lines.length<1||d.lines.length>20||new Set(d.lines.map(l=>l.id)).size!==d.lines.length||d.lines.reduce((n,l)=>n+l.quantity,0)>100)throw Error();
   if(!same(d.seller,party(d.seller))||!same(d.customer,party(d.customer,true))||txt(d.taxReason,200,d.taxRateBps!==0)!==d.taxReason)throw Error();
   for(const l of d.lines)if(!same(l,line({id:l.id,name:l.name,quantity:l.quantity,priceMinor:l.unitGrossMinor},d.taxRateBps)))throw Error();
   if(!same(totals(d.lines),{grossMinor:d.grossMinor,taxMinor:d.taxMinor,netMinor:d.netMinor}))throw Error();
   if(d.number!==null){if(!/^BILL-\d{6}$/.test(d.number)||!int(Number(d.number.slice(5)),1,b.nextSequence-1)||numbers.has(d.number)||!stamp(d.finalizedAt)||d.status==='draft')throw Error();numbers.add(d.number)}
   else if(d.finalizedAt!==null||d.status==='finalized')throw Error();
   if(d.status==='void'){if(!stamp(d.voidedAt)||txt(d.voidReason,200)!==d.voidReason)throw Error()}else if(d.voidedAt!==null||d.voidReason!==null)throw Error();
   if(d.orderId!==null&&d.status!=='void'){if(active.has(d.orderId)||!state.orders.some(o=>o.id===d.orderId&&['confirmed','fulfilled'].includes(o.status)&&o.totalMinor===d.grossMinor))throw Error();active.add(d.orderId)}
  }
  if(numbers.size!==b.nextSequence-1)throw Error();
 }catch{throw Error('Invalid billing storage')}
}
