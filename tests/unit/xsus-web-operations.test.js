// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {mountWebsiteOperations} from '../../assets/js/xsus-web/workspace/operations-view.mjs';
const tick=()=>new Promise(r=>setTimeout(r,0));
const initial=()=>({revision:0,sourceRevision:1,features:{contact:true,booking:true,catalog:true},publicAccess:false,contacts:[],reservations:[],catalog:[],capacity:null});
function fixture(order=null){
 document.documentElement.lang='en';document.body.innerHTML='<div id="container"></div>';
 const container=document.querySelector('#container');let project={id:'a',revision:1,busy:false,dirty:false},state={...initial(),orders:order?[order]:[]},calls=[];const listeners=new Set();
 const workspace={snapshot:()=>({...project}),subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)}};
 const operations={get:async id=>{calls.push(['get',id]);return structuredClone(state)},mutate:async(id,request)=>{calls.push([id,request]);const p=request.payload;const kind=request.action;if(kind==='contact.create')state.contacts.push({id:'c1',...p,status:'unread'});if(kind==='booking.configure')state.capacity=p.capacity;if(kind==='booking.request')state.reservations.push({id:'r1',...p,status:'pending'});if(kind==='booking.status')state.reservations.find(x=>x.id===p.id).status=p.status;if(kind==='order.status')state.orders.find(x=>x.id===p.id).status=p.status;if(kind==='catalog.create')state.catalog.push({id:'i1',...p});if(kind==='catalog.update')Object.assign(state.catalog.find(x=>x.id===p.id),p);state.revision++;return structuredClone(state)}};
 const view=mountWebsiteOperations({document,container,app:{workspace,operations}});
 const open=async()=>{const details=container.querySelector('details');details.open=true;details.dispatchEvent(new Event('toggle'));await tick();await tick()};
 const select=(key)=>container.querySelector('[data-ops-form="'+key+'"]');
 const fill=(f,p)=>Object.entries(p).forEach(([k,v])=>f.elements.namedItem(k).value=String(v));
 const submit=async f=>{f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));await tick();await tick()};
 const button=label=>[...container.querySelectorAll('button')].find(x=>x.textContent===label);
 return {container,view,calls,open,select,fill,submit,button,switchProject(){project={id:'b',revision:1,busy:false,dirty:false};state=initial();for(const fn of listeners)fn(project)}};
}
describe('XSUS Web owner-only functions',()=>{
 it('loads project features and saves contact message, booking request and catalog with real API-shaped operations',async()=>{
  const f=fixture();await f.open();expect(f.calls[0]).toEqual(['get','a']);expect(f.container.textContent).toContain('Public visitors');
  const contact=f.select('contact');f.fill(contact,{name:'QA visitor',email:'qa@example.invalid',message:'Test message'});await f.submit(contact);expect(f.container.textContent).toContain('Test message');expect(f.container.textContent).toContain('Saved on server.');
  const config=f.select('capacity');f.fill(config,{capacity:4});await f.submit(config);
  const reservation=f.select('reservation');f.fill(reservation,{name:'QA diner',email:'qa@example.invalid',slot:'2027-01-02T14:00',quantity:2});await f.submit(reservation);
  expect(f.container.textContent).toContain('Pending'.toLowerCase());f.button('Confirm reservation').click();await tick();expect(f.container.textContent).toContain('confirmed');
  const catalog=f.select('catalog');f.fill(catalog,{name:'QA item',description:'Actual owner item',price:'4.25',currency:'EUR',stock:10});await f.submit(catalog);
  expect(f.calls.at(-1)[1].payload.priceMinor).toBe(425);expect(f.container.textContent).toContain('QA item');
  f.button('Edit item').click();f.fill(catalog,{price:'5.50',stock:8});await f.submit(catalog);expect(f.calls.at(-1)[1].action).toBe('catalog.update');expect(f.calls.at(-1)[1].payload.priceMinor).toBe(550);
  const search=f.container.querySelector('input[name=search]');search.value='not matching';search.dispatchEvent(new Event('input'));expect(f.container.querySelector('.studio-ops-record:last-child')?.textContent??'').not.toContain('QA item');
  expect(f.calls.filter(x=>x[1]?.action).every(x=>x[0]==='a'&&x[1].sourceRevision===1&&typeof x[1].requestId==='string')).toBe(true);
  f.view.dispose();
 });
 it('clears records when the active project changes and never shows prior project data',async()=>{
  const f=fixture();await f.open();const contact=f.select('contact');f.fill(contact,{name:'QA visitor',email:'qa@example.invalid',message:'Private project A'});await f.submit(contact);expect(f.container.textContent).toContain('Private project A');f.switchProject();await tick();expect(f.container.textContent).not.toContain('Private project A');expect(f.calls.at(-1)).toEqual(['get','b']);f.view.dispose();
 });
 it('localizes private workflow into Albanian and French',async()=>{
  const f=fixture();await f.open();document.documentElement.lang='sq';f.view.translate();expect(f.container.textContent).toContain('Ruaj mesazhin e kontaktit');document.documentElement.lang='fr';f.view.translate();expect(f.container.textContent).toContain('Enregistrer le message');f.view.dispose();
 });
});


it('renders owner orders from the backend and transitions without pretending payments',async()=>{
 const order={id:'order1',name:'QA customer',email:'qa@example.invalid',status:'pending',currency:'EUR',totalMinor:1100,items:[{id:'p1',name:'Pizza',priceMinor:550,quantity:2}]};
 const f=fixture(order);await f.open();expect(f.container.textContent).toContain('QA customer');expect(f.container.textContent).toContain('2 × Pizza');
 f.button('Confirm order').click();await tick();expect(f.calls.at(-1)[1].payload).toEqual({id:'order1',status:'confirmed'});
 f.button('Fulfill order').click();await tick();expect(f.calls.at(-1)[1].payload).toEqual({id:'order1',status:'fulfilled'});
 expect(f.container.textContent).toContain('fulfilled');expect(f.button('Cancel order')).toBeUndefined();f.view.dispose();
});
