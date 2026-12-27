// @vitest-environment jsdom
import {it,expect,vi} from 'vitest';
import {administrationDashboard} from '../../assets/js/xsus-web/workspace/administration-dashboard.mjs';
import {mountAdministrationView,validAdministrationData} from '../../assets/js/xsus-web/workspace/administration-view.mjs';
const date='2026-12-27T09:00:00.000Z';
const makeData=()=>{const d={revision:5,contacts:[{status:'unread'}],reservations:[],orders:[{status:'confirmed'}],inventory:{products:[{available:0,reserved:2,low:true}]},billing:{documents:[{id:'bill',number:'BILL-1',currency:'EUR',status:'finalized',dueDate:'2026-12-26',grossMinor:2420}]},payments:{documents:[{documentId:'bill',receivedMinor:2420,refundMinor:420,correctionMinor:0,netPaidMinor:2000,balanceMinor:420,status:'partial'}]},crm:{profiles:[{stage:'active',followUpDate:'2026-12-27'}],suggestions:[],suggestionsOmitted:0}};d.administration=administrationDashboard(d,date);return d};
it('validates exact revision, money, due counts, and old server compatibility',()=>{
 const d=makeData();expect(validAdministrationData(d)).toBe(true);
 for(const modify of [a=>a.revision++,a=>a.finances[0].outstandingMinor++,a=>a.billing.overdue=0,a=>a.onlinePayments=true,a=>a.asOf='invalid',a=>a.extra='data']){const c=structuredClone(d);modify(c.administration);expect(validAdministrationData(c)).toBe(false)}
 delete d.administration;expect(validAdministrationData(d)).toBe(true);
});
it('renders verified data, navigates to scoped tabs without mutation, updates from snapshot, translates, and hides stale data',()=>{
 document.body.innerHTML='<div id="a"></div>';document.documentElement.lang='en';const root=document.querySelector('#a'),navigate=vi.fn(),view=mountAdministrationView({document,container:root,navigate}),data=makeData(),available=Object.fromEntries(['contact','booking','orders','inventory','billing','payments','crm'].map(k=>[k,true]));
 view.render(data,true,available);expect(root.textContent).toContain('€4.20');expect(root.textContent).toContain('€20.00');expect(root.textContent).toContain('UTC');
 root.querySelector('[data-admin-target=contact]').click();expect(navigate).toHaveBeenCalledWith('contact','unread');
 root.querySelector('[data-admin-target=orders]').click();expect(navigate).toHaveBeenLastCalledWith('orders','confirmed');
 data.contacts[0].status='read';data.revision++;data.administration=administrationDashboard(data,date);view.render(data,true,available);expect(root.querySelector('[data-admin-target=contact]')).toBeNull();
 for(const [lang,label] of [['sq','Qendra e veprimeve'],['fr','Centre d’actions']]){document.documentElement.lang=lang;view.render(data,true,available);expect(root.textContent).toContain(label)}
 view.render(data,false,available);expect(root.textContent).toBe('');view.render(null,true,available);expect(root.textContent).toBe('');delete data.administration;view.render(data,true,available);expect(root.querySelector('button')).toBeNull();
});
