// @vitest-environment jsdom
import {it,expect,vi} from 'vitest';
import {mountAutomationView,validAutomationData} from '../../assets/js/xsus-web/workspace/automation-view.mjs';
import {mountWebsiteOperations} from '../../assets/js/xsus-web/workspace/operations-view.mjs';
const id='11111111-1111-4111-8111-111111111111',taskId='22222222-2222-4222-8222-222222222222',at='2027-01-02T10:00:00.000Z',task={id:taskId,rule:'contact_review',sourceId:id,dueOn:null,createdAt:at,acknowledgedAt:null};
const data=()=>({sourceRevision:1,revision:1,publicAccess:false,features:{contact:true,booking:false,catalog:false},capacity:null,contacts:[{id,name:'QA visitor',email:'qa@example.invalid',message:'QA',status:'unread'}],reservations:[],catalog:[],orders:[],automation:{version:1,rules:['contact_review'],active:[task],history:[],historyOmitted:0,backlog:0,lastEvaluatedAt:at}});
it('validates task identity, source and rule, rejecting unsupported references',()=>{
 const d=data();expect(validAutomationData(d)).toBe(true);expect(validAutomationData({})).toBe(true);
 expect(validAutomationData({...d,automation:{...d.automation,active:[task,task]}})).toBe(false);
 expect(validAutomationData({...d,automation:{...d.automation,active:[{...task,sourceId:taskId}]}})).toBe(false);
 expect(validAutomationData({...d,automation:{...d.automation,rules:['send_email']}})).toBe(false);
});
it('renders actual tasks and explicit opt-in, routes actions, localizes, and clears stale data',()=>{
 document.body.innerHTML='<main></main>';document.documentElement.lang='en';const container=document.querySelector('main'),mutate=vi.fn(),navigate=vi.fn(),view=mountAutomationView({document,container,mutate,navigate});
 const button=label=>[...container.querySelectorAll('button')].find(x=>x.textContent===label);
 view.render(data(),false);expect(container.textContent).toContain('QA visitor');expect(container.textContent).toContain('No background timer');
 const form=container.querySelector('form');form.dispatchEvent(new Event('submit',{cancelable:true}));expect(mutate).not.toHaveBeenCalled();
 form.querySelector('[name=stock_low]').checked=true;form.querySelector('[required]').checked=true;form.dispatchEvent(new Event('submit',{cancelable:true}));expect(mutate).toHaveBeenLastCalledWith('automation.configure',{rules:['contact_review','stock_low'],approved:true});
 button('Acknowledge task').click();expect(mutate).toHaveBeenLastCalledWith('automation.acknowledge',{id:taskId});button('Open related section').click();expect(navigate).toHaveBeenCalledWith('contact');button('Evaluate now').click();expect(mutate).toHaveBeenLastCalledWith('automation.evaluate',{});
 document.documentElement.lang='sq';view.render(data(),false);expect(container.textContent).toContain('Ruaj rregullat e automatizimit');document.documentElement.lang='fr';view.render(data(),true);expect(container.textContent).toContain('Évaluer maintenant');expect(button('Évaluer maintenant').disabled).toBe(true);view.render(null,true);expect(container.textContent).not.toContain('QA visitor');
});
it('integrates verified server-backed automation into the private workspace dashboard',async()=>{
 document.body.innerHTML='<main></main>';document.documentElement.lang='en';const container=document.querySelector('main'),get=vi.fn(async()=>data()),mutate=vi.fn(async()=>data()),project={id,revision:1,busy:false,dirty:false};
 const view=mountWebsiteOperations({document,container,app:{workspace:{snapshot:()=>project,subscribe:()=>()=>{}},operations:{get,mutate}}});
 const root=container.querySelector('details');root.open=true;root.dispatchEvent(new Event('toggle'));await new Promise(r=>setTimeout(r,5));
 const tab=container.querySelector('[data-ops-tab=automation]');expect(tab.hidden).toBe(false);tab.click();expect(container.querySelector('[data-ops-panel=automation]').hidden).toBe(false);expect(container.querySelector('[data-automation-task]').dataset.automationTask).toBe(taskId);
 [...container.querySelectorAll('button')].find(b=>b.textContent==='Evaluate now').click();await new Promise(r=>setTimeout(r,5));expect(mutate).toHaveBeenCalledWith(id,expect.objectContaining({action:'automation.evaluate',payload:{},expectedRevision:1,sourceRevision:1}));view.dispose();
});
