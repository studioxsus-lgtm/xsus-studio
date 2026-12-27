// Recorded offline money only. No payment processor, bank connection, transfers or refunds.
import {randomUUID} from 'node:crypto';
const LIMIT=150,MAX=10000000000,methods=['cash','bank_transfer','other_offline'];
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v),int=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
const keys=(p,k)=>p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===k.length&&k.every(x=>Object.hasOwn(p,x));
const note=v=>typeof v==='string'&&v.trim().length>0&&v.trim().length<=120&&!/[\u0000-\u001f]/u.test(v);
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00Z'))&&new Date(Date.parse(v+'T00:00Z')).toISOString().slice(0,10)===v;
const stamp=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(Date.parse(v)).toISOString()===v;
const raw=s=>s.payments??={version:1,entries:[]};
const docFor=(s,id)=>s.billing?.documents.find(d=>d.id===id);
const newTotals=d=>({documentId:d.id,currency:d.currency,grossMinor:d.grossMinor,receivedMinor:0,refundMinor:0,correctionMinor:0,netPaidMinor:0});
function fold(state,entries=state.payments?.entries??[]){
 const totals=new Map(),receipts=new Map(),ids=new Set(),references=new Set();
 for(const d of state.billing?.documents??[])if(d.number!==null)totals.set(d.id,newTotals(d));
 for(const e of entries){
  if(!keys(e,['id','documentId','kind','amountMinor','method','reference','date','createdAt','receiptId'])||!uuid(e.id)||ids.has(e.id)||!uuid(e.documentId)||!['receive','refund','correction'].includes(e.kind)||!int(e.amountMinor,1,MAX)||!methods.includes(e.method)||!note(e.reference)||e.reference.trim()!==e.reference||!day(e.date)||!stamp(e.createdAt)||e.date>e.createdAt.slice(0,10))throw TypeError('Invalid payment record');
  ids.add(e.id);const d=docFor(state,e.documentId),t=totals.get(e.documentId);
  if(!d||!t||!d.finalizedAt||e.createdAt<d.finalizedAt)throw Error('Payment requires finalized billing document');
  const ref=e.kind==='correction'?null:JSON.stringify([e.documentId,e.kind,e.reference.toLocaleLowerCase('en')]);
  if(ref!==null&&references.has(ref))throw Error('Duplicate payment reference');
  if(e.kind==='receive'){
   if(e.receiptId!==null||d.voidedAt&&e.createdAt>d.voidedAt)throw Error('Payment requires finalized billing document');
   if(t.netPaidMinor+e.amountMinor>t.grossMinor)throw Error('Payment exceeds outstanding balance');
   t.receivedMinor+=e.amountMinor;t.netPaidMinor+=e.amountMinor;receipts.set(e.id,{entry:e,remaining:e.amountMinor,ref,refunds:0,corrected:false});
  }else{
   const r=receipts.get(e.receiptId);
   if(!uuid(e.receiptId)||!r||r.entry.documentId!==e.documentId||(e.kind==='correction'&&r.entry.method!==e.method)||e.createdAt<r.entry.createdAt||e.date<r.entry.date||e.amountMinor>r.remaining||r.corrected)throw Error('Payment exceeds refundable balance');
   if(e.kind==='refund'){r.refunds+=e.amountMinor;t.refundMinor+=e.amountMinor}
   else{
    // A correction removes an erroneous receipt, not money. Refunds already recorded
    // must not be rewritten as a correction.
    if(r.refunds!==0||e.amountMinor!==r.remaining||e.amountMinor!==r.entry.amountMinor)throw Error('Invalid payment correction');
    r.corrected=true;t.correctionMinor+=e.amountMinor;references.delete(r.ref);
   }
   r.remaining-=e.amountMinor;t.netPaidMinor-=e.amountMinor;
  }
  if(ref!==null)references.add(ref);
 }
 return {totals,receipts};
}
export function paymentView(state){
 const entries=state.payments?.entries??[],{totals,receipts}=fold(state,entries);
 return {version:1,mode:'owner-reported-offline',onlineEnabled:false,documents:[...totals.values()].map(t=>{
  const d=docFor(state,t.documentId),balanceMinor=d.status==='void'?null:t.grossMinor-t.netPaidMinor,status=d.status==='void'?(t.netPaidMinor?'void_review':'void_clear'):t.grossMinor===0?'no_balance':t.netPaidMinor===0?'unpaid':balanceMinor===0?'paid':'partial';
  return {...t,balanceMinor,status};
 }),entries:entries.map(e=>{const r=receipts.get(e.id);return {...e,...(r?{remainingMinor:r.remaining,canCorrect:!r.corrected&&r.refunds===0&&r.remaining>0}:{})}})};
}
export function unresolvedOrderPayments(state,orderId){
 if(!orderId||!state.payments)return false;const {totals}=fold(state);
 return (state.billing?.documents??[]).some(d=>d.orderId===orderId&&d.status==='void'&&(totals.get(d.id)?.netPaidMinor??0)>0);
}
export function mutatePayment(state,action,p,now){
 const ledger=raw(state),createdAt=new Date(now).toISOString(),today=createdAt.slice(0,10);
 if(ledger.entries.length>=LIMIT)throw Error('Operational record quota exceeded');
 let e;
 if(action==='payment.record'){
  if(!keys(p,['documentId','amountMinor','method','date','reference'])||!uuid(p.documentId)||!int(p.amountMinor,1,MAX)||!methods.includes(p.method)||!day(p.date)||p.date>today||!note(p.reference))throw TypeError('Invalid payment payload');
  const d=docFor(state,p.documentId);if(!d||d.status!=='finalized')throw Error('Payment requires finalized billing document');
  e={id:randomUUID(),documentId:d.id,kind:'receive',amountMinor:p.amountMinor,method:p.method,reference:p.reference.trim(),date:p.date,createdAt,receiptId:null};
 }else if(action==='payment.refund'||action==='payment.correct'){
  if(!keys(p,action==='payment.refund'?['receiptId','amountMinor','method','date','reference']:['receiptId','reason'])||!uuid(p.receiptId))throw TypeError('Invalid payment payload');
  const r=ledger.entries.find(e=>e.id===p.receiptId&&e.kind==='receive');if(!r)throw Error('Not found');
  if(action==='payment.refund'){
   if(!int(p.amountMinor,1,MAX)||!methods.includes(p.method)||!day(p.date)||p.date>today||!note(p.reference))throw TypeError('Invalid payment payload');
   e={id:randomUUID(),documentId:r.documentId,kind:'refund',amountMinor:p.amountMinor,method:p.method,reference:p.reference.trim(),date:p.date,createdAt,receiptId:r.id};
  }else{
   if(!note(p.reason))throw TypeError('Invalid payment correction reason');
   e={id:randomUUID(),documentId:r.documentId,kind:'correction',amountMinor:r.amountMinor,method:r.method,reference:p.reason.trim(),date:today,createdAt,receiptId:r.id};
  }
 }else throw TypeError('Invalid payment action');
 // Recompute the complete bounded journal inside the existing serialized transaction.
 fold(state,[...ledger.entries,e]);ledger.entries.push(e);
}
export function validatePayments(state){
 if(state.payments===undefined)return;
 try{const p=state.payments;if(!keys(p,['version','entries'])||p.version!==1||!Array.isArray(p.entries)||p.entries.length>LIMIT)throw Error();fold(state,p.entries)}catch{throw Error('Invalid payment storage')}
}
