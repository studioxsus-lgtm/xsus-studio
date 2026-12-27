// @vitest-environment jsdom
import {it,expect,vi} from 'vitest';
import {mountOfflinePaymentsView,validPaymentData,paymentSummaryText} from '../../assets/js/xsus-web/workspace/offline-payments-view.mjs';
import {mountInvoicingView} from '../../assets/js/xsus-web/workspace/invoicing-view.mjs';
const today=new Date().toISOString().slice(0,10);
const did='11111111-1111-4111-8111-111111111111',rid='22222222-2222-4222-8222-222222222222',fid='33333333-3333-4333-8333-333333333333';
const doc={id:did,number:'BILL-000001',status:'finalized',customer:{name:'QA Customer'},currency:'EUR',grossMinor:2420,netMinor:2000,taxMinor:420,lines:[],createdAt:'2026-12-27T00:00:00.000Z',finalizedAt:'2026-12-27T00:00:00.000Z'};
const summary={documentId:did,currency:'EUR',grossMinor:2420,receivedMinor:0,refundMinor:0,correctionMinor:0,netPaidMinor:0,balanceMinor:2420,status:'unpaid'};
const receipt={id:rid,documentId:did,kind:'receive',amountMinor:1000,method:'cash',reference:'QA 1',date:today,createdAt:today+'T01:00:00.000Z',receiptId:null,remainingMinor:1000,canCorrect:true};
const state=()=>({features:{catalog:true},catalog:[],orders:[],billing:{documents:[doc]},payments:{version:1,mode:'owner-reported-offline',onlineEnabled:false,documents:[{...summary}],entries:[]}});
const set=(f,name,value)=>{f.elements[name].value=value};
it('validates journal totals and rejects fabricated paid state or online mode',()=>{
 const s=state();expect(validPaymentData(s)).toBe(true);
 s.payments.entries=[receipt];s.payments.documents=[{...summary,receivedMinor:1000,netPaidMinor:1000,balanceMinor:1420,status:'partial'}];expect(validPaymentData(s)).toBe(true);
 expect(validPaymentData({...s,payments:{...s.payments,onlineEnabled:true}})).toBe(false);
 expect(validPaymentData({...s,payments:{...s.payments,documents:[{...s.payments.documents[0],status:'paid'}]}})).toBe(false);
 expect(paymentSummaryText(s.payments.documents[0],'sq')).toContain('Paguar pjesërisht');
});
it('records received offline, partial refund and correction through distinct actions without simulating transfer',()=>{
 document.body.innerHTML='<section id="payments"></section>';document.documentElement.lang='en';const root=document.querySelector('#payments'),mutate=vi.fn(),setError=vi.fn(),view=mountOfflinePaymentsView({document,container:root,mutate,setError});
 const s=state();view.render(s,false);let f=root.querySelector('[data-payment-form=receive]');for(const [k,v] of Object.entries({amount:'10.00',method:'cash',date:today,reference:'QA receipt'}))set(f,k,v);
 f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));expect(mutate).toHaveBeenLastCalledWith('payment.record',{documentId:did,amountMinor:1000,method:'cash',date:today,reference:'QA receipt'},expect.any(Function));
 s.payments.entries=[receipt];s.payments.documents=[{...summary,receivedMinor:1000,netPaidMinor:1000,balanceMinor:1420,status:'partial'}];view.render(s,false);expect(root.textContent).toContain('€14.20');expect(root.textContent).toContain('Partially paid');
 const rf=root.querySelector('[data-payment-form=refund]');for(const [k,v] of Object.entries({amount:'3.00',method:'bank_transfer',date:today,reference:'QA returned'}))set(rf,k,v);
 rf.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));expect(mutate).toHaveBeenLastCalledWith('payment.refund',{receiptId:rid,amountMinor:300,method:'bank_transfer',date:today,reference:'QA returned'});
 const cf=root.querySelector('[data-payment-form=correction]');set(cf,'reason','QA mistaken');cf.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));expect(mutate).toHaveBeenLastCalledWith('payment.correct',{receiptId:rid,reason:'QA mistaken'});
 s.payments.entries=[{...receipt,remainingMinor:700,canCorrect:false},{id:fid,documentId:did,kind:'refund',amountMinor:300,method:'bank_transfer',date:today,createdAt:today+'T02:00:00.000Z',reference:'QA returned',receiptId:rid}];s.payments.documents=[{...summary,receivedMinor:1000,refundMinor:300,netPaidMinor:700,balanceMinor:1720,status:'partial'}];expect(validPaymentData(s)).toBe(true);view.render(s,false);expect(root.querySelector('[data-payment-form=correction]')).toBeNull();expect(root.textContent).toContain('€17.20');
 document.documentElement.lang='sq';view.translate();expect(root.textContent).toContain('Paguar pjesërisht');document.documentElement.lang='fr';view.translate();expect(root.textContent).toContain('Partiellement payé');view.render(s,true);expect([...root.querySelectorAll('button')].every(b=>b.disabled)).toBe(true);view.reset();expect(root.textContent).not.toContain('QA receipt');
});
it('voided docs with recorded funds flag review and disable new receipts, without erasing refund actions',()=>{
 document.body.innerHTML='<section id="payments"></section>';document.documentElement.lang='en';const root=document.querySelector('#payments'),view=mountOfflinePaymentsView({document,container:root,mutate:vi.fn(),setError:vi.fn()}),s=state();s.billing.documents=[{...doc,status:'void'}];s.payments.entries=[receipt];s.payments.documents=[{...summary,receivedMinor:1000,netPaidMinor:1000,balanceMinor:null,status:'void_review'}];expect(validPaymentData(s)).toBe(true);view.render(s,false);
 expect(root.querySelector('[data-payment-form=receive]').hidden).toBe(true);expect(root.textContent).toContain('review received money');expect(root.querySelector('[data-payment-form=refund]')).not.toBeNull();
});
it('billing card shows the verified offline balance rather than changing the finalized document',()=>{
 document.body.innerHTML='<section id="bill"></section>';document.documentElement.lang='en';const root=document.querySelector('#bill'),view=mountInvoicingView({document,container:root,mutate:vi.fn(),setError:vi.fn()}),s=state();s.payments.documents=[{...summary,netPaidMinor:1000,balanceMinor:1420,status:'partial'}];view.render(s,false);expect(root.textContent).toContain('Partially paid');expect(root.textContent).toContain('€14.20');
});
