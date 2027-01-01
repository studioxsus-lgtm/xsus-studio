// @vitest-environment jsdom
import {it,expect,vi} from 'vitest';
import {mountBusinessEditor,validBusinessProposal} from '../../assets/js/xsus-web/workspace/business-editor-view.mjs';
import {mountWebsiteOperations} from '../../assets/js/xsus-web/workspace/operations-view.mjs';
const id='11111111-1111-4111-8111-111111111111',sku='22222222-2222-4222-8222-222222222222',pid='33333333-3333-4333-8333-333333333333';
const data=()=>({sourceRevision:1,revision:1,publicAccess:false,businessEditorVersion:1,features:{contact:false,booking:false,catalog:true},capacity:null,contacts:[],reservations:[],catalog:[{id:sku,name:'QA item',description:'QA',priceMinor:1200,currency:'EUR',stock:2}],orders:[],inventory:{version:1,products:[{id:sku,available:2,reserved:0,onHand:2,threshold:5,low:true}],movements:[],omitted:0},automation:{version:1,rules:[],active:[],history:[],historyOmitted:0,backlog:0,lastEvaluatedAt:null}});
const proposal=()=>({version:1,status:'review',projectId:id,sourceRevision:1,operationsRevision:1,publicAccess:false,proposalId:pid,expiresAt:new Date(Date.now()+300000).toISOString(),change:{kind:'stock',targetId:sku,targetLabel:'QA item',before:5,after:3,ruleEnabled:false}});
const wait=()=>new Promise(r=>setTimeout(r,5));
it('validates exact proposal scope and actual saved values without accepting arbitrary payload',()=>{
 const d=data(),p=proposal();expect(validBusinessProposal(p,d,id)).toBe(true);
 for(const x of [{...p,projectId:pid},{...p,operationsRevision:9},{...p,action:'payment.record'},{...p,change:{...p.change,before:7}},{...p,change:{...p.change,ruleEnabled:true}},{...p,change:{...p.change,targetId:id}}])expect(validBusinessProposal(x,d,id)).toBe(false);
});
it('requires explicit approval, clears on prompt edit or changed project/revision, and translates',async()=>{
 document.body.innerHTML='<main></main>';document.documentElement.lang='en';const container=document.querySelector('main'),propose=vi.fn(async()=>proposal()),mutate=vi.fn(),view=mountBusinessEditor({document,container,propose,mutate});
 const button=label=>[...container.querySelectorAll('button')].find(x=>x.textContent===label);const input=container.querySelector('textarea');view.render(data(),false,id);
 input.value='Set low-stock threshold for "QA item" to 3.';input.dispatchEvent(new Event('input'));
 container.querySelector('form').dispatchEvent(new Event('submit',{cancelable:true}));await wait();expect(propose).toHaveBeenCalledWith(input.value);expect(container.textContent).toContain('The related internal automation rule is OFF');expect(button('Apply approved change').disabled).toBe(true);expect(mutate).not.toHaveBeenCalled();
 const approve=container.querySelector('input[type=checkbox]');approve.checked=true;approve.dispatchEvent(new Event('change'));button('Apply approved change').click();expect(mutate).toHaveBeenLastCalledWith('business.apply',{proposalId:pid,approved:true});expect(button('Apply approved change')).toBeUndefined();
 container.querySelector('form').dispatchEvent(new Event('submit',{cancelable:true}));await wait();view.render({...data(),revision:2},false,id);expect(button('Apply approved change')).toBeUndefined();expect(container.textContent).toContain('Data changed');
 document.documentElement.lang='sq';view.render(data(),false,id);expect(container.textContent).toContain('Analizo dhe propozo');document.documentElement.lang='fr';view.render(data(),false,id);expect(container.textContent).toContain('Analyser et proposer');view.reset();expect(input.value).toBe('');view.dispose()
});
it('uses actual owner operations endpoint for proposal and applies only receipt upon approval',async()=>{
 document.body.innerHTML='<main></main>';document.documentElement.lang='en';const container=document.querySelector('main'),project={id,revision:1,busy:false,dirty:false};let saved=data();const get=vi.fn(async()=>saved),mutate=vi.fn(async(_id,i)=>{if(i.action==='business.propose')return proposal();saved=structuredClone(saved);saved.revision++;saved.inventory.products[0].threshold=3;return saved});
 const view=mountWebsiteOperations({document,container,app:{workspace:{snapshot:()=>project,subscribe:()=>()=>{}},operations:{get,mutate},media:{get:async()=>({projectId:id,revision:0,items:[],publicAccess:false})}}});
 const root=container.querySelector('details');root.open=true;root.dispatchEvent(new Event('toggle'));await wait();const tab=container.querySelector('[data-ops-tab=editor]');expect(tab.hidden).toBe(false);tab.click();
 const editor=container.querySelector('[data-ops-panel=editor]');editor.querySelector('textarea').value='Set low-stock threshold for "QA item" to 3.';editor.querySelector('form').dispatchEvent(new Event('submit',{cancelable:true}));await wait();expect(mutate).toHaveBeenCalledWith(id,expect.objectContaining({action:'business.propose',expectedRevision:1,sourceRevision:1}));expect(saved.inventory.products[0].threshold).toBe(5);
 const check=editor.querySelector('input[type=checkbox]');check.checked=true;check.dispatchEvent(new Event('change'));[...editor.querySelectorAll('button')].find(x=>x.textContent==='Apply approved change').click();await wait();expect(mutate).toHaveBeenLastCalledWith(id,expect.objectContaining({action:'business.apply',expectedRevision:1,sourceRevision:1,payload:{proposalId:pid,approved:true}}));expect(saved.inventory.products[0].threshold).toBe(3);view.dispose()
});
it('renders actual product before/after amounts and new data, rejects forged rows and requires consent',async()=>{
 const d=data(),p=proposal(),before={name:'QA item',description:'QA',priceMinor:1200,currency:'EUR',stock:2,category:''},after={...before,priceMinor:1550,stock:4};
 p.change={kind:'catalog-batch',targetId:null,targetLabel:null,before:null,after:[{id:sku,before,after},{id:null,before:null,after:{name:'Helmet',description:'Sports helmet',priceMinor:4500,currency:'EUR',stock:20,category:'Accessories'}}],ruleEnabled:null};
 expect(validBusinessProposal(p,d,id)).toBe(true);
 for(const change of [{...p.change,after:[{id:sku,before:{...before,stock:5},after}]},{...p.change,after:[{id:sku,before,after:{...after,description:'forged'}}]},{...p.change,after:[{id:null,before:null,after:before}]},{...p.change,after:[{id:sku,before,after:{...after,priceMinor:-1}}]}])expect(validBusinessProposal({...p,change},d,id)).toBe(false);
 document.body.innerHTML='<main></main>';document.documentElement.lang='sq';const container=document.querySelector('main'),mutate=vi.fn(),view=mountBusinessEditor({document,container,propose:async()=>p,mutate});view.render(d,false,id);
 const field=container.querySelector('textarea');field.value='Ndrysho çmimin e "QA item" në 15,50 EUR dhe stokun në 4 copë.';container.querySelector('form').dispatchEvent(new Event('submit',{cancelable:true}));await wait();
 expect(container.textContent).toContain('12.00 EUR → 15.50 EUR');expect(container.textContent).toContain('2 → 4');expect(container.textContent).toContain('Sports helmet');expect(container.textContent).toContain('45.00 EUR');
 const btn=[...container.querySelectorAll('button')].find(x=>x.textContent==='Zbato ndryshimin e miratuar');expect(btn.disabled).toBe(true);expect(mutate).not.toHaveBeenCalled();const check=container.querySelector('input[type=checkbox]');check.checked=true;check.dispatchEvent(new Event('change'));btn.click();expect(mutate).toHaveBeenCalledWith('business.apply',{proposalId:pid,approved:true});view.dispose();
});
