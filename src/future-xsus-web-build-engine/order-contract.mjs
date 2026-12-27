// Server-only checkout logic: published price agreement, no payment or card details.
import {createHash,randomUUID} from 'node:crypto';
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
const int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const text=(v,max)=>{if(typeof v!=='string'||!v.trim()||v.trim().length>max||/[\u0000-\u001f]/u.test(v))throw TypeError('Invalid order field');return v.trim()};
export const reservedFor=(orders,id)=>orders.filter(o=>['pending','confirmed'].includes(o.status)).flatMap(o=>o.items).filter(i=>i.id===id).reduce((n,i)=>n+i.quantity,0);
export const matchesOffer=(current,offer)=>!!current&&!!offer&&current.id===offer.id&&current.name===offer.name&&current.description===offer.description&&current.priceMinor===offer.priceMinor&&current.currency===offer.currency&&(current.photoId??null)===(offer.photoId??null)&&(current.category??'')===(offer.category??'');
export function checkout(state,{requestId,release,payload,offers},now){
 if(!uuid(requestId)||!uuid(release)||!payload||Object.keys(payload).length!==3||!Array.isArray(payload.items)||payload.items.length<1||payload.items.length>20)throw TypeError('Invalid order');
 const name=text(payload.name,100),email=text(payload.email,254);if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw TypeError('Invalid email');
 const seen=new Set(),items=payload.items.map(i=>{if(!i||Object.keys(i).length!==2||!uuid(i.id)||!int(i.quantity,1,100)||seen.has(i.id))throw TypeError('Invalid order item');seen.add(i.id);return {id:i.id,quantity:i.quantity}}).sort((a,b)=>a.id.localeCompare(b.id));
 if(items.reduce((n,i)=>n+i.quantity,0)>100)throw TypeError('Order quantity limit');
 const digest=createHash('sha256').update(JSON.stringify([release,name,email,items])).digest('hex');
 const prior=state.orders.find(o=>o.requestId===requestId);
 if(prior){if(prior.digest!==digest)throw Error('Request ID conflict');return {order:prior,replayed:true}}
 if(state.orders.length>=100)throw Error('Operational record quota exceeded');
 let currency,totalMinor=0;
 const lines=items.map(i=>{
  const current=state.catalog.find(c=>c.id===i.id),offer=offers.find(c=>c.id===i.id);
  if(!matchesOffer(current,offer))throw Error('Offer changed');
  if(current.stock<i.quantity)throw Error('Insufficient stock');
  if(currency&&current.currency!==currency)throw Error('Mixed order currency');
  currency=current.currency;totalMinor+=current.priceMinor*i.quantity;
  return {id:i.id,name:offer.name,priceMinor:offer.priceMinor,quantity:i.quantity};
 });
 const order={id:randomUUID(),requestId,digest,release,createdAt:new Date(now).toISOString(),name,email,items:lines,currency,totalMinor,status:'pending'};
 for(const line of lines)state.catalog.find(c=>c.id===line.id).stock-=line.quantity;
 state.orders.push(order);return {order,replayed:false};
}
export function changeOrderStatus(state,id,status){
 const order=state.orders.find(o=>o.id===id);if(!order)throw Error('Not found');
 if(status==='confirmed'&&order.status==='pending'||status==='fulfilled'&&order.status==='confirmed'){order.status=status;return}
 if(status==='cancelled'&&['pending','confirmed'].includes(order.status)){
  for(const item of order.items){const current=state.catalog.find(c=>c.id===item.id);if(!current||current.stock+item.quantity>1000000)throw Error('Stock reconciliation required');}
  for(const item of order.items)state.catalog.find(c=>c.id===item.id).stock+=item.quantity;
  order.status=status;return
 }
 throw Error('Invalid order transition');
}
export const ownerOrder=({requestId,digest,release,...order})=>structuredClone(order);
export const orderReceipt=order=>({id:order.id,currency:order.currency,totalMinor:order.totalMinor,status:order.status,items:order.items.map(({name,priceMinor,quantity})=>({name,priceMinor,quantity}))});
