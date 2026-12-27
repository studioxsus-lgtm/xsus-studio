// Owner opt-in internal work queue. Rules never change orders, bookings, stock,
// billing or CRM, and never send messages or process money. Every successful
// operations mutation/checkout reconciles the queue in the same disk transaction.
import {randomUUID} from 'node:crypto';
import {inventoryView} from './inventory.mjs';
import {paymentView} from './offline-payments.mjs';
export const BUSINESS_RULES=Object.freeze(['contact_review','booking_review','order_review','order_fulfill','stock_low','invoice_overdue','crm_followup']);
const MAX_ACTIVE=200,MAX_HISTORY=80;
const keys=(p,k)=>p&&typeof p==='object'&&!Array.isArray(p)&&Object.keys(p).length===k.length&&k.every(x=>Object.hasOwn(p,x));
const uuid=v=>typeof v==='string'&&/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(v);
const stamp=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))&&new Date(Date.parse(v)).toISOString()===v;
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T00:00Z'))&&new Date(Date.parse(v+'T00:00Z')).toISOString().slice(0,10)===v;
const count=v=>Number.isSafeInteger(v)&&v>=0;
const rulesValid=a=>Array.isArray(a)&&a.length<=BUSINESS_RULES.length&&new Set(a).size===a.length&&a.every(k=>BUSINESS_RULES.includes(k));
const empty=()=>({version:1,rules:[],active:[],history:[],historyOmitted:0,backlog:0,lastEvaluatedAt:null});
const raw=s=>s.automation??=empty();
const taskKey=t=>t.rule+':'+t.sourceId;
const taskFields=['id','rule','sourceId','dueOn','createdAt','acknowledgedAt'];
const taskValid=t=>uuid(t.id)&&BUSINESS_RULES.includes(t.rule)&&uuid(t.sourceId)&&(t.dueOn===null||day(t.dueOn))&&stamp(t.createdAt)&&(t.acknowledgedAt===null||stamp(t.acknowledgedAt)&&t.acknowledgedAt>=t.createdAt)&&(['invoice_overdue','crm_followup'].includes(t.rule)===(t.dueOn!==null));
export function validateAutomation(s){
 const a=s.automation;if(a===undefined)return;
 if(!keys(a,['version','rules','active','history','historyOmitted','backlog','lastEvaluatedAt'])||a.version!==1||!rulesValid(a.rules)||!count(a.historyOmitted)||!count(a.backlog)||!(a.lastEvaluatedAt===null||stamp(a.lastEvaluatedAt))||!Array.isArray(a.active)||a.active.length>MAX_ACTIVE||!Array.isArray(a.history)||a.history.length>MAX_HISTORY||a.active.some(t=>!keys(t,taskFields)||!taskValid(t)||!a.rules.includes(t.rule))||a.history.some(t=>!keys(t,[...taskFields,'closedAt','reason'])||!taskValid(t)||!stamp(t.closedAt)||t.closedAt<t.createdAt||!['resolved','disabled','changed'].includes(t.reason))||new Set(a.active.map(taskKey)).size!==a.active.length||new Set([...a.active,...a.history].map(t=>t.id)).size!==a.active.length+a.history.length)throw Error('Invalid automation storage');
}
export function automationView(s){return structuredClone(s.automation??empty())}
export function mutateAutomation(s,action,p,now){
 if(action==='automation.configure'){
  if(!keys(p,['rules','approved'])||p.approved!==true||!rulesValid(p.rules))throw TypeError('Invalid automation configuration');
  raw(s).rules=BUSINESS_RULES.filter(k=>p.rules.includes(k));
 }else if(action==='automation.evaluate'){
  if(!keys(p,[]))throw TypeError('Invalid automation payload');raw(s);
 }else if(action==='automation.acknowledge'){
  if(!keys(p,['id'])||!uuid(p.id))throw TypeError('Invalid automation payload');
  const t=raw(s).active.find(t=>t.id===p.id);if(!t)throw Error('Not found');
  t.acknowledgedAt??=new Date(now).toISOString();
 }else throw TypeError('Invalid automation action');
}
export function reconcileAutomation(s,now){
 if(!s.automation)return;
 const a=s.automation,at=new Date(now).toISOString(),today=at.slice(0,10),desired=new Map();
 function add(rule,id,dueOn=null){if(a.rules.includes(rule)){const task={rule,sourceId:id,dueOn};desired.set(taskKey(task),task)}}
 for(const r of s.contacts)if(r.status==='unread')add('contact_review',r.id);
 for(const r of s.reservations)if(r.status==='pending')add('booking_review',r.id);
 for(const r of s.orders){if(r.status==='pending')add('order_review',r.id);if(r.status==='confirmed')add('order_fulfill',r.id)}
 for(const p of inventoryView(s).products)if(p.low)add('stock_low',p.id);
 if(a.rules.includes('invoice_overdue')){
  const paid=new Map(paymentView(s).documents.map(p=>[p.documentId,p]));
  for(const d of s.billing?.documents??[])if(d.status==='finalized'&&d.dueDate<today&&paid.get(d.id)?.balanceMinor>0)add('invoice_overdue',d.id,d.dueDate);
 }
 for(const p of s.crm?.profiles??[])if(p.followUpDate!==null&&p.followUpDate<=today)add('crm_followup',p.id,p.followUpDate);
 const next=[];
 for(const t of a.active){
  const k=taskKey(t),candidate=desired.get(k);
  if(candidate&&candidate.dueOn===t.dueOn){next.push(t);desired.delete(k)}
  else a.history.push({...t,closedAt:at,reason:!a.rules.includes(t.rule)?'disabled':candidate?'changed':'resolved'});
 }
 const retained=next.length;
 for(const candidate of desired.values()){if(next.length>=MAX_ACTIVE)break;next.push({...candidate,id:randomUUID(),createdAt:at,acknowledgedAt:null})}
 a.active=next;a.backlog=Math.max(0,desired.size-(next.length-retained));
 a.lastEvaluatedAt=at;
 if(a.history.length>MAX_HISTORY){a.historyOmitted+=a.history.length-MAX_HISTORY;a.history=a.history.slice(-MAX_HISTORY)}
}
