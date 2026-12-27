// Read-only owner snapshot; aggregate only the same verified operations revision.
// Dates are UTC calendar dates, and monetary totals remain separated by currency.
const count=(rows,predicate)=>rows.filter(predicate).length;
const byStatus=(rows,status)=>count(rows,r=>r.status===status);
export function administrationDashboard(data,now=new Date().toISOString()){
 const today=now.slice(0,10),contacts=data.contacts,reservations=data.reservations,orders=data.orders,
 products=data.inventory.products,documents=data.billing.documents,payments=data.payments.documents,profiles=data.crm.profiles;
 const paymentByDoc=new Map(payments.map(p=>[p.documentId,p])),currencies=new Map();
 let outstanding=0,overdue=0,voidReview=0;
 for(const d of documents){
  if(d.status==='draft'||d.number===null)continue;
  const p=paymentByDoc.get(d.id);
  if(!p)throw Error('Missing finalized payment summary');
  const f=currencies.get(d.currency)??{currency:d.currency,finalizedGrossMinor:0,receivedMinor:0,refundedMinor:0,correctedMinor:0,netRecordedMinor:0,outstandingMinor:0,overdueMinor:0,voidReviewMinor:0};
  f.receivedMinor+=p.receivedMinor;f.refundedMinor+=p.refundMinor;f.correctedMinor+=p.correctionMinor;f.netRecordedMinor+=p.netPaidMinor;
  if(d.status==='finalized'){
   f.finalizedGrossMinor+=d.grossMinor;f.outstandingMinor+=p.balanceMinor;
   if(p.balanceMinor>0){outstanding++;if(d.dueDate<today){overdue++;f.overdueMinor+=p.balanceMinor}}
  }else if(p.status==='void_review'){voidReview++;f.voidReviewMinor+=p.netPaidMinor}
  currencies.set(d.currency,f);
 }
 const due=p=>p.followUpDate!==null&&p.followUpDate<=today;
 return {version:1,revision:data.revision,asOf:now,onlinePayments:false,
  messages:{total:contacts.length,unread:byStatus(contacts,'unread')},
  bookings:{pending:byStatus(reservations,'pending'),upcomingConfirmed:count(reservations,r=>r.status==='confirmed'&&Date.parse(r.slot+'Z')>Date.parse(now)),pastPending:count(reservations,r=>r.status==='pending'&&Date.parse(r.slot+'Z')<=Date.parse(now))},
  orders:{pending:byStatus(orders,'pending'),confirmed:byStatus(orders,'confirmed'),fulfilled:byStatus(orders,'fulfilled'),cancelled:byStatus(orders,'cancelled')},
  inventory:{products:products.length,low:count(products,p=>p.low),out:count(products,p=>p.available===0),reservedProducts:count(products,p=>p.reserved>0)},
  billing:{drafts:byStatus(documents,'draft'),finalized:byStatus(documents,'finalized'),outstanding,overdue,voidReview},
  crm:{total:profiles.length,lead:count(profiles,p=>p.stage==='lead'),active:count(profiles,p=>p.stage==='active'),inactive:count(profiles,p=>p.stage==='inactive'),followUpDue:count(profiles,due),suggestions:data.crm.suggestions.length+data.crm.suggestionsOmitted},
  finances:[...currencies.values()].sort((a,b)=>a.currency.localeCompare(b.currency))};
}
