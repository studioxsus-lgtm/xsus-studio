// @vitest-environment jsdom
import {it,expect,vi} from 'vitest';
import {mountInvoicingView,validBillingData,printableBillingDocument} from '../../assets/js/xsus-web/workspace/invoicing-view.mjs';
const sku='11111111-1111-4111-8111-111111111111',oid='22222222-2222-4222-8222-222222222222',bid='33333333-3333-4333-8333-333333333333';
const seller={name:'QA Seller <script>alert(1)</script>',address:'QA address',taxId:'QA VAT'},customer={name:'QA Customer',address:'QA customer address',taxId:'',email:'qa@example.invalid'};
const order={id:oid,name:'QA Customer',email:'qa@example.invalid',status:'confirmed',currency:'EUR',totalMinor:2420,items:[{id:sku,name:'QA book',quantity:2,priceMinor:1210}]};
const doc={id:bid,orderId:oid,number:null,status:'draft',createdAt:'2026-12-27T07:00:00.000Z',finalizedAt:null,voidedAt:null,voidReason:null,seller,customer,dueDate:'2027-01-03',currency:'EUR',taxRateBps:2100,taxReason:'',lines:[{id:sku,name:'QA book',quantity:2,unitGrossMinor:1210,grossMinor:2420,taxMinor:420,netMinor:2000}],grossMinor:2420,taxMinor:420,netMinor:2000};
const state=()=>({features:{catalog:true},catalog:[{id:sku,name:'QA book',currency:'EUR',priceMinor:1210,stock:8}],orders:[order],billing:{version:1,nextSequence:1,documents:[]}});
const set=(f,name,value)=>{f.elements[name].value=value};
it('verified billing view checks totals and duplicate numbering; print HTML is escaped and truthful in all languages',()=>{
 const s=state();s.billing.documents=[doc];expect(validBillingData(s)).toBe(true);
 expect(validBillingData({...s,billing:{...s.billing,documents:[{...doc,grossMinor:1}]}})).toBe(false);
 expect(validBillingData({...s,billing:{...s.billing,documents:[{...doc,number:'BILL-000001',status:'finalized'}]}})).toBe(false);
 for(const lang of ['en','sq','fr']){const html=printableBillingDocument(doc,lang);expect(html).toContain('&lt;script&gt;');expect(html).not.toContain('<script>');expect(html).toContain('QA customer address');expect(html).toContain('QA book');expect(html).toContain('Content-Security-Policy');expect(html).toContain('24');expect(html).not.toContain('http://')}
});
it('billing form sends actual order ID with owner-supplied parties and explicit tax; lock and void are private actions',()=>{
 document.body.innerHTML='<section id="billing"></section>';document.documentElement.lang='en';const root=document.querySelector('#billing'),mutate=vi.fn(),setError=vi.fn(),view=mountInvoicingView({document,container:root,mutate,setError});const s=state();view.render(s,false);
 const form=root.querySelector('form[data-invoice-form]');set(form,'source',oid);form.elements.source.dispatchEvent(new Event('change'));
 expect(form.elements.customerName.value).toBe(order.name);
 for(const [k,v] of Object.entries({sellerName:seller.name,sellerAddress:seller.address,sellerTaxId:seller.taxId,customerAddress:customer.address,taxRate:'21',taxReason:'',dueDate:'2027-01-03'}))set(form,k,v);
 form.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
 expect(mutate).toHaveBeenLastCalledWith('invoice.create',{orderId:oid,items:[],seller,customer,taxRateBps:2100,taxReason:'',dueDate:'2027-01-03'},expect.any(Function));
 s.billing.documents=[doc];view.render(s,false);expect(root.textContent).toContain('24.20');expect(root.textContent).toContain('20.00');expect(root.textContent).toContain('4.20');
 const lock=[...root.querySelectorAll('button')].find(x=>x.textContent==='Finalize internal record');lock.click();expect(mutate).toHaveBeenLastCalledWith('invoice.finalize',{id:bid});
 const vf=[...root.querySelectorAll('form')].at(-1);vf.querySelector('input').value='QA cancel';vf.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));expect(mutate).toHaveBeenLastCalledWith('invoice.void',{id:bid,reason:'QA cancel'});
 document.documentElement.lang='sq';view.translate();expect(root.textContent).toContain('Finalizo dokumentin e brendshëm');document.documentElement.lang='fr';view.translate();expect(root.textContent).toContain('Télécharger le document HTML imprimable');
 view.render(s,true);expect([...root.querySelectorAll('button')].every(b=>b.disabled)).toBe(true);view.reset();expect(root.textContent).not.toContain('QA Customer');
});
it('manual billing requires supplied zero-tax reason and never submits an order',()=>{
 document.body.innerHTML='<section id="billing"></section>';document.documentElement.lang='en';const root=document.querySelector('#billing'),mutate=vi.fn(),setError=vi.fn(),view=mountInvoicingView({document,container:root,mutate,setError});view.render(state(),false);
 const f=root.querySelector('form[data-invoice-form]');for(const [k,v] of Object.entries({sellerName:'QA',sellerAddress:'QA',customerName:'QA',customerAddress:'QA',taxRate:'0',dueDate:'2027-01-03'}))set(f,k,v);
 f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));expect(mutate).not.toHaveBeenCalled();expect(setError).toHaveBeenCalledWith('Check the billing fields.');
 set(f,'taxReason','QA explicit');f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));expect(mutate).toHaveBeenLastCalledWith('invoice.create',expect.objectContaining({orderId:null,items:[{id:sku,quantity:1}],taxRateBps:0,taxReason:'QA explicit'}),expect.any(Function))
});
