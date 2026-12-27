import test from 'node:test';
import assert from 'node:assert/strict';
import {administrationDashboard} from '../administration-dashboard.mjs';
const date='2026-12-27T09:00:00.000Z';
const d=(id,currency,status,dueDate,grossMinor=1000)=>({id,currency,status,dueDate,number:status==='draft'?null:'BILL-'+id,grossMinor});
const p=(documentId,receivedMinor,refundMinor,correctionMinor,balanceMinor,status)=>({documentId,receivedMinor,refundMinor,correctionMinor,netPaidMinor:receivedMinor-refundMinor-correctionMinor,balanceMinor,status});
const fixture=()=>({revision:7,contacts:[{status:'read'},{status:'unread',email:'private@example.invalid'}],reservations:[{status:'pending',slot:'2026-12-26T14:00'},{status:'pending',slot:'2026-12-28T15:00'},{status:'confirmed',slot:'2026-12-29T15:00'},{status:'confirmed',slot:'2026-12-25T15:00'}],orders:[{status:'pending'},{status:'confirmed'},{status:'fulfilled'},{status:'cancelled'}],inventory:{products:[{available:0,reserved:2,low:true},{available:4,reserved:0,low:false}]},billing:{documents:[d('1','EUR','finalized','2026-12-26'),d('2','USD','finalized','2026-12-27',2000),d('3','EUR','void','2026-12-26'),d('4','GBP','draft','2026-12-27')]},payments:{documents:[p('1',800,100,200,500,'partial'),p('2',0,0,0,2000,'unpaid'),p('3',400,0,0,null,'void_review')]},crm:{profiles:[{stage:'lead',followUpDate:'2026-12-27'},{stage:'active',followUpDate:null},{stage:'inactive',followUpDate:'2027-01-03'}],suggestions:[{}],suggestionsOmitted:3}});
test('administration snapshot is revision bound, UTC aware, nonmutating and currency separated',()=>{
 const s=fixture(),before=JSON.stringify(s),a=administrationDashboard(s,date);assert.equal(JSON.stringify(s),before);
 assert.equal(a.revision,7);assert.equal(a.onlinePayments,false);assert.deepEqual(a.messages,{total:2,unread:1});assert.deepEqual(a.bookings,{pending:2,upcomingConfirmed:1,pastPending:1});assert.deepEqual(a.orders,{pending:1,confirmed:1,fulfilled:1,cancelled:1});assert.deepEqual(a.inventory,{products:2,low:1,out:1,reservedProducts:1});assert.deepEqual(a.billing,{drafts:1,finalized:2,outstanding:2,overdue:1,voidReview:1});assert.deepEqual(a.crm,{total:3,lead:1,active:1,inactive:1,followUpDue:1,suggestions:4});
 assert.deepEqual(a.finances,[{currency:'EUR',finalizedGrossMinor:1000,receivedMinor:1200,refundedMinor:100,correctedMinor:200,netRecordedMinor:900,outstandingMinor:500,overdueMinor:500,voidReviewMinor:400},{currency:'USD',finalizedGrossMinor:2000,receivedMinor:0,refundedMinor:0,correctedMinor:0,netRecordedMinor:0,outstandingMinor:2000,overdueMinor:0,voidReviewMinor:0}]);
 assert.doesNotMatch(JSON.stringify(a),/private@example.invalid/);
});
test('date rollover, cancellation and recorded refunds change only current counts; fail closed missing payment',()=>{
 const s=fixture();s.reservations[0].status='cancelled';s.contacts[1].status='read';s.billing.documents[0].status='void';s.payments.documents[0]={...p('1',800,600,200,null,'void_clear')};
 const a=administrationDashboard(s,'2026-12-28T00:00:00.000Z');assert.equal(a.messages.unread,0);assert.equal(a.bookings.pending,1);assert.equal(a.billing.overdue,1);assert.equal(a.finances[0].finalizedGrossMinor,0);assert.equal(a.finances[0].netRecordedMinor,400);assert.equal(a.finances[0].outstandingMinor,0);assert.equal(a.finances[1].overdueMinor,2000);
 s.payments.documents.pop();assert.throws(()=>administrationDashboard(s,date),/Missing finalized/);
});
