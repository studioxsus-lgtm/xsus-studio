// @vitest-environment jsdom
import {it,expect,vi} from 'vitest';
import {mountCrmView,validCrmData} from '../../assets/js/xsus-web/workspace/crm-view.mjs';
const cid='11111111-1111-4111-8111-111111111111',rid='22222222-2222-4222-8222-222222222222',bid='33333333-3333-4333-8333-333333333333',oid='44444444-4444-4444-8444-444444444444';
const date='2026-12-27T00:00:00.000Z',person={name:'QA customer',email:'qa@example.invalid'};
const source={id:rid,...person,createdAt:date,status:'unread',message:'QA message'},order={id:oid,...person,createdAt:date,status:'confirmed',currency:'EUR',totalMinor:2420};
const bill={id:bid,customer:person,createdAt:date,status:'finalized',currency:'EUR',grossMinor:2420,number:'BILL-000001'};
const contactActivity={kind:'contact',id:rid,name:person.name,createdAt:date,status:'unread'},orderActivity={kind:'order',id:oid,name:person.name,createdAt:date,status:'confirmed',currency:'EUR',amountMinor:2420},billActivity={kind:'billing',id:bid,name:person.name,createdAt:date,status:'finalized',currency:'EUR',amountMinor:2420,number:'BILL-000001',paymentStatus:'partial',netPaidMinor:1000,balanceMinor:1420};
const profile={id:cid,...person,stage:'lead',note:'PRIVATE QA note',followUpDate:'2027-01-03',createdAt:date,updatedAt:date,links:[],history:[],candidates:[contactActivity,orderActivity,billActivity]};
const state=()=>({contacts:[source],reservations:[],orders:[order],billing:{documents:[bill]},payments:{documents:[{documentId:bid,status:'partial',netPaidMinor:1000,balanceMinor:1420}]},crm:{version:1,profiles:[],suggestions:[{...person,count:3,latestAt:date}],suggestionsOmitted:0}});
it('validates customer suggestions and source references against private server records',()=>{
 const s=state();expect(validCrmData(s)).toBe(true);s.crm.profiles=[profile];s.crm.suggestions=[];expect(validCrmData(s)).toBe(true);
 expect(validCrmData({...s,crm:{...s.crm,profiles:[{...profile,candidates:[{...billActivity,balanceMinor:1}]}]}})).toBe(false);
 expect(validCrmData({...s,crm:{...s.crm,profiles:[{...profile,email:'other@example.invalid'}]}})).toBe(false);
 expect(validCrmData({...s,crm:{...s.crm,profiles:[{...profile,links:[{kind:'order',id:oid}],history:[orderActivity],candidates:[orderActivity]}]}})).toBe(false);
});
it('suggestion is reviewable; explicit create, link, update and unlink send only scoped CRM actions',()=>{
 document.body.innerHTML='<section id="crm"></section>';document.documentElement.lang='en';const root=document.querySelector('#crm'),mutate=vi.fn(),setError=vi.fn(),view=mountCrmView({document,container:root,mutate,setError});let s=state();view.render(s,false);
 const button=label=>[...root.querySelectorAll('button')].find(x=>x.textContent===label);button('Use suggestion').click();expect(mutate).not.toHaveBeenCalled();const f=root.querySelector('form[data-crm-form]');expect(f.elements.email.value).toBe(person.email);
 f.elements.note.value='PRIVATE QA note';f.elements.followUpDate.value='2027-01-03';f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));expect(mutate).toHaveBeenLastCalledWith('crm.create',{...person,stage:'lead',note:'PRIVATE QA note',followUpDate:'2027-01-03'},expect.any(Function));
 const cb=mutate.mock.calls.at(-1)[2];cb();s.crm.profiles=[profile];s.crm.suggestions=[];view.render(s,false);
 expect(root.textContent).toContain('Potential matches (not verified identity): 3');expect(root.textContent).toContain('€14.20');button('Link record').click();expect(mutate).toHaveBeenLastCalledWith('crm.link',{id:cid,kind:'contact',recordId:rid});
 s.crm.profiles=[{...profile,links:[{kind:'contact',id:rid}],history:[contactActivity],candidates:[orderActivity,billActivity]}];view.render(s,false);button('Unlink record').click();expect(mutate).toHaveBeenLastCalledWith('crm.unlink',{id:cid,kind:'contact',recordId:rid});
 f.elements.stage.value='active';f.elements.note.value='QA follow-up updated';f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));expect(mutate).toHaveBeenLastCalledWith('crm.update',expect.objectContaining({id:cid,stage:'active',note:'QA follow-up updated'}),expect.any(Function));
 document.documentElement.lang='sq';view.translate();expect(root.textContent).toContain('Historiku i lidhur');document.documentElement.lang='fr';view.translate();expect(root.textContent).toContain('Historique lié');view.render(s,true);expect([...root.querySelectorAll('button')].every(b=>b.disabled)).toBe(true);
 view.reset();expect(root.textContent).not.toContain('PRIVATE QA note');expect(root.textContent).not.toContain(person.email);
});
