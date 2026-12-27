// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {administrationDashboard} from '../../assets/js/xsus-web/workspace/administration-dashboard.mjs';
import {mountWebsiteOperations} from '../../assets/js/xsus-web/workspace/operations-view.mjs';
const tick=()=>new Promise(r=>setTimeout(r,0));
const initial=()=>({revision:0,sourceRevision:1,features:{contact:true,booking:true,catalog:true},publicAccess:false,contacts:[],reservations:[],catalog:[],capacity:null});
function fixture(order=null,overrides={},mediaItems=[]){
 document.documentElement.lang='en';document.body.innerHTML='<div id="container"></div>';
 const container=document.querySelector('#container');let project={id:'a',revision:1,busy:false,dirty:false},state={...initial(),orders:order?[structuredClone(order)]:[],...structuredClone(overrides)},calls=[],failRead=false,failWrite=false;const listeners=new Set();
 let mutations=0;const workspace={snapshot:()=>({...project}),subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)}};
 const operations={get:async id=>{calls.push(['get',id]);if(failRead)throw Error('Network failed');return structuredClone(state)},mutate:async(id,request)=>{calls.push([id,request]);if(failWrite)throw Object.assign(Error('Conflict'),{status:409});const p=request.payload;const kind=request.action;if(kind==='contact.create')state.contacts.push({id:'c1',...p,status:'unread'});if(kind==='contact.read')state.contacts.find(x=>x.id===p.id).status='read';if(kind==='booking.configure'){state.capacity=p.capacity;state.bookingTimeZone=p.timeZone;state.bookingSchedule=p.schedule;}if(kind==='booking.request')state.reservations.push({id:'r1',...p,slot:p.timeZone==='Asia/Kathmandu'?p.slot.replace('19:00','13:15'):p.slot,status:'pending'});if(kind==='booking.status')state.reservations.find(x=>x.id===p.id).status=p.status;if(kind==='order.status')state.orders.find(x=>x.id===p.id).status=p.status;if(kind==='catalog.create')state.catalog.push({id:'i1',...p});if(kind==='catalog.update')Object.assign(state.catalog.find(x=>x.id===p.id),p);if(kind==='event.create'){state.community.events??=[];state.community.events.push({id:'11111111-1111-4111-8111-111111111111',...p})}if(kind==='event.update')Object.assign(state.community.events.find(e=>e.id===p.id),p);if(kind==='event.remove')state.community.events=state.community.events.filter(e=>e.id!==p.id);if(kind==='support.configure')state.community.support={...p,asOf:'2026-12-24'};if(kind==='support.clear')state.community.support={goalMinor:null,receivedMinor:null,description:'',asOf:'2026-12-24'};if(kind.startsWith('inventory.')){const r=state.inventory.products.find(x=>x.id===p.id),c=state.catalog.find(x=>x.id===p.id),prior=r.available;if(kind==='inventory.configure')r.threshold=p.threshold;else{r.available=kind==='inventory.receive'?r.available+p.quantity:p.stock;c.stock=r.available;r.onHand=r.available+r.reserved;state.inventory.movements.push({id:r.id,name:c.name,kind,at:'2026-12-27T06:00:00Z',before:{available:prior,reserved:r.reserved},after:{available:r.available,reserved:r.reserved},reference:p.reference})}r.low=r.threshold!==null&&r.available<=r.threshold}state.revision++;return structuredClone(state)}};
 const view=mountWebsiteOperations({document,container,onMutation:()=>{mutations++},app:{workspace,operations,media:{get:async id=>({projectId:id,revision:1,items:structuredClone(mediaItems),publicAccess:false})}}});
 const open=async()=>{const details=container.querySelector('details');details.open=true;details.dispatchEvent(new Event('toggle'));await tick();await tick()};
 const select=(key)=>container.querySelector('[data-ops-form="'+key+'"]');
 const fill=(f,p)=>Object.entries(p).forEach(([k,v])=>f.elements.namedItem(k).value=String(v));
 const submit=async f=>{f.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));await tick();await tick()};
 const button=label=>[...container.querySelectorAll('button')].find(x=>x.textContent===label);
 return {container,view,calls,open,select,fill,submit,button,mutations:()=>mutations,tab:key=>container.querySelector('[data-ops-tab="'+key+'"]'),panel:key=>container.querySelector('[data-ops-panel="'+key+'"]'),metric:key=>container.querySelector('[data-ops-metric="'+key+'"]'),failRead(v){failRead=v},failWrite(v){failWrite=v},switchProject(){project={id:'b',revision:1,busy:false,dirty:false};state=initial();for(const fn of listeners)fn(project)}};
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

describe('Owner dashboard',()=>{
 const contact={id:'c1',name:'QA contact',email:'qa@example.invalid',message:'Question',status:'unread'};
 const reservation={id:'r1',name:'QA reservation',email:'qa@example.invalid',slot:'2027-01-02T14:00',quantity:2,status:'pending'};
 const product={id:'p1',name:'Pizza',description:'QA',priceMinor:550,currency:'EUR',stock:0};
 const order={id:'o1',name:'QA order',email:'qa@example.invalid',status:'pending',currency:'EUR',totalMinor:1100,items:[{id:'p1',name:'Pizza',priceMinor:550,quantity:2}]};
 it('summarizes only server records and shows one section at a time',async()=>{
  const f=fixture(order,{contacts:[contact],reservations:[reservation],catalog:[product],capacity:20});
  expect(f.metric('Unread messages')).toBeNull();await f.open();
  expect(f.panel('overview').hidden).toBe(false);expect(f.panel('contact').hidden).toBe(true);
  for(const metric of ['Unread messages','Pending reservations','Catalog items','Pending orders'])expect(f.metric(metric).querySelector('strong').textContent).toBe('1');
  expect(f.metric('Catalog items').textContent).toContain('Out of stock: 1');
  f.tab('contact').click();expect(f.tab('contact').getAttribute('aria-pressed')).toBe('true');expect(f.panel('overview').hidden).toBe(true);expect(f.panel('contact').hidden).toBe(false);
  expect(f.select('contact').closest('details').open).toBe(false);
  const filter=f.container.querySelector('[data-ops-filter=contact]');filter.value='read';filter.dispatchEvent(new Event('change'));
  expect(f.panel('contact').querySelector('.studio-ops-rows').textContent).toContain('No matching records.');
  filter.value='unread';filter.dispatchEvent(new Event('change'));f.button('Mark read').click();await tick();
  // Fixture's mock mutation explicitly implements the server transition.
  f.tab('overview').click();expect(f.metric('Unread messages').querySelector('strong').textContent).toBe('0');
  f.tab('orders').click();f.button('Confirm order').click();await tick();f.tab('overview').click();expect(f.metric('Pending orders').querySelector('strong').textContent).toBe('0');expect(f.metric('Pending orders').textContent).toContain('Confirmed orders: 1');
  f.view.dispose();
 });
 it('hides unsupported tabs but retains access to legacy records',async()=>{
  const f=fixture(null,{features:{contact:false,booking:false,catalog:false},contacts:[contact]});await f.open();
  expect(f.tab('contact').hidden).toBe(false);expect(f.tab('booking').hidden).toBe(true);expect(f.tab('catalog').hidden).toBe(true);expect(f.tab('orders').hidden).toBe(true);
  f.tab('contact').click();expect(f.select('contact').closest('details').hidden).toBe(true);expect(f.button('Mark read').disabled).toBe(false);f.view.dispose()
 });
 it('does not present a false zero or enable writes after an unverified response',async()=>{
  const f=fixture(null,{contacts:[contact]});f.failRead(true);await f.open();
  expect(f.metric('Unread messages')).toBeNull();expect(f.container.textContent).toContain('No verified data yet.');
  f.failRead(false);f.button('Refresh data').click();await tick();expect(f.metric('Unread messages').querySelector('strong').textContent).toBe('1');
  f.tab('contact').click();f.failWrite(true);f.button('Mark read').click();await tick();expect(f.button('Mark read').disabled).toBe(true);expect(f.container.querySelector('.studio-ops-stale').hidden).toBe(false);
  f.failWrite(false);f.button('Refresh data').click();await tick();expect(f.button('Mark read').disabled).toBe(false);
  f.switchProject();await tick();expect(f.panel('overview').hidden).toBe(false);expect(f.metric('Unread messages').querySelector('strong').textContent).toBe('0');expect(f.container.textContent).not.toContain('QA contact');f.view.dispose();
 });
 it('rejects malformed server data rather than showing misleading counts',async()=>{
  const f=fixture(null,{catalog:[{...product,stock:-5}]});await f.open();expect(f.metric('Catalog items')).toBeNull();expect(f.container.textContent).toContain('Operation not verified.');f.view.dispose()
 });
});
const first='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAcFBQYFBAcGBgYIBwcICxILCwoKCxYPEA0SGhYbGhkWGRgcICgiHB4mHhgZIzAkJiorLS4tGyIyNTEsNSgsLSz/2wBDAQcICAsJCxULCxUsHRkdLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCwsLCz/wAARCAAQABADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDEoop0ssk8zzTSNJLIxZ3c5ZieSST1NeufFn//2Q==';

it('lets the owner associate a private library photo and category, filter, edit and unlink it',async()=>{
 const id='11111111-1111-4111-8111-111111111111',photo={id,data:first,alt:'QA product photo',width:16,height:16,sha256:'a'.repeat(64),createdAt:1700000000000};
 const f=fixture(null,{},[photo]);await f.open();f.tab('catalog').click();await tick();
 const form=f.select('catalog');expect(form.elements.photoId.options.length).toBe(2);
 f.fill(form,{name:'QA pizza',description:'QA',price:'4.25',currency:'EUR',stock:10,category:'Pizza',photoId:id});form.elements.photoId.dispatchEvent(new Event('change'));
 expect(form.querySelector('img').getAttribute('src')).toBe(first);await f.submit(form);
 expect(f.calls.at(-1)[1].payload.photoId).toBe(id);expect(f.calls.at(-1)[1].payload.category).toBe('Pizza');
 expect(f.panel('catalog').querySelector('.studio-catalog-photo').alt).toBe('QA product photo');
 const filter=f.container.querySelector('[name=catalogCategory]');filter.value=':Pizza';filter.dispatchEvent(new Event('change'));expect(f.panel('catalog').textContent).toContain('QA pizza');
 f.button('Edit item').click();expect(form.elements.photoId.value).toBe(id);expect(form.elements.category.value).toBe('Pizza');form.elements.photoId.value='';form.elements.photoId.dispatchEvent(new Event('change'));await f.submit(form);
 expect(f.calls.at(-1)[1].payload.photoId).toBeNull();expect(f.panel('catalog').querySelector('.studio-catalog-photo')).toBeNull();
 f.view.dispose();
});

it('sends explicit business zone and opening hours, displays UTC storage in the original zone and preserves saved settings across refresh',async()=>{
 const f=fixture();await f.open();f.tab('booking').click();const form=f.select('capacity');
 f.fill(form,{capacity:4,timeZone:'Asia/Kathmandu',startHour:10,endHour:20});
 for(const d of form.querySelectorAll('input[name=day]'))d.checked=d.value==='5';
 await f.submit(form);expect(f.calls.at(-1)[1].payload).toEqual({capacity:4,timeZone:'Asia/Kathmandu',schedule:{days:[5],startHour:10,endHour:20}});
 expect(f.panel('booking').textContent).toContain('Asia/Kathmandu');expect(f.panel('booking').textContent).toContain('10:00–20:00');
 const reservation=f.select('reservation');f.fill(reservation,{name:'QA local',email:'qa@example.invalid',slot:'2027-01-15T19:00',quantity:2});await f.submit(reservation);
 expect(f.calls.at(-1)[1].payload).toMatchObject({timeZone:'Asia/Kathmandu',slot:'2027-01-15T19:00'});
 expect(f.panel('booking').textContent).toContain('2027-01-15 19:00 Asia/Kathmandu');expect(f.panel('booking').textContent).not.toContain('13:15 UTC');
 f.button('Refresh data').click();await tick();expect(form.elements.timeZone.value).toBe('Asia/Kathmandu');expect(form.elements.startHour.value).toBe('10');
 expect([...form.querySelectorAll('input[name=day]:checked')].map(e=>e.value)).toEqual(['5']);f.view.dispose()
});
it('does not send an empty or inverted weekly schedule, and validates returned zone',async()=>{
 const f=fixture();await f.open();const form=f.select('capacity');f.fill(form,{capacity:4,startHour:20,endHour:10});const n=f.calls.length;await f.submit(form);expect(f.calls.length).toBe(n);expect(f.container.textContent).toContain('Choose at least one opening day');
 f.view.dispose();const g=fixture(null,{bookingTimeZone:'Mars/Nowhere'});await g.open();expect(g.container.textContent).toContain('Operation not verified.');g.view.dispose()
});

it('translates weekday labels in all three interface languages regardless of device Intl fallback',async()=>{
 const f=fixture();await f.open();f.tab('booking').click();const fieldset=f.select('capacity').querySelector('fieldset');
 document.documentElement.lang='sq';f.view.translate();expect(fieldset.textContent).toContain('E hënë');expect(fieldset.textContent).not.toContain('Monday');
 document.documentElement.lang='fr';f.view.translate();expect(fieldset.textContent).toContain('Lundi');
 document.documentElement.lang='en';f.view.translate();expect(fieldset.textContent).toContain('Monday');f.view.dispose()
});

it('manages public event records and owner-reported offline donation totals with revision-bound authenticated calls',async()=>{
 const f=fixture(null,{communityFeatures:{events:true,support:true},community:{events:null,support:null}});await f.open();expect(f.tab('community').hidden).toBe(false);f.tab('community').click();
 const form=f.select('event');f.fill(form,{title:'Heritage workshop',date:'2027-01-20',venue:'QA hall',description:'Confirmed event details'});await f.submit(form);
 expect(f.calls.at(-1)[1]).toMatchObject({action:'event.create',expectedRevision:0,sourceRevision:1,payload:{title:'Heritage workshop',date:'2027-01-20',venue:'QA hall',description:'Confirmed event details'}});
 expect(f.panel('community').textContent).toContain('Heritage workshop');f.button('Edit event').click();expect(form.elements.title.value).toBe('Heritage workshop');f.fill(form,{title:'Updated workshop'});await f.submit(form);expect(f.calls.at(-1)[1].action).toBe('event.update');
 const support=f.select('support');f.fill(support,{goal:'1000',received:'275.50',description:'Offline funds'});await f.submit(support);expect(f.calls.at(-1)[1]).toMatchObject({action:'support.configure',payload:{goalMinor:100000,receivedMinor:27550,description:'Offline funds'},expectedRevision:2});
 expect(f.panel('community').textContent).toContain('275.50');expect(f.mutations()).toBe(3);f.button('Refresh data').click();await tick();expect(support.elements.received.value).toBe('275.50');
 document.documentElement.lang='sq';f.view.translate();expect(f.panel('community').textContent).toContain('Ruaj progresin e donacioneve');document.documentElement.lang='fr';f.view.translate();expect(f.panel('community').textContent).toContain('Enregistrer la progression des dons');
 document.documentElement.lang='en';f.view.translate();const confirm=window.confirm;window.confirm=()=>true;try{
 const controls=[...f.panel('community').querySelectorAll('button')];controls.find(b=>b.textContent==='Delete record').click();await tick();expect(f.calls.at(-1)[1].action).toBe('event.remove');expect(f.panel('community').textContent).not.toContain('Updated workshop');[...f.panel('community').querySelectorAll('button')].find(b=>b.textContent==='Clear donation progress').click();await tick();expect(f.calls.at(-1)[1].action).toBe('support.clear');expect(f.panel('community').textContent).toContain('Donation goal cleared.');
 }finally{window.confirm=confirm}
 f.switchProject();await tick();expect(f.tab('community').hidden).toBe(true);expect(f.panel('community').textContent).not.toContain('Updated workshop');f.view.dispose()
});
it('does not trust malformed community records or expose mutation controls for unsupported pages',async()=>{
 const a=fixture(null,{communityFeatures:{events:true,support:true},community:{events:[{id:'bad',title:'fake',date:'2027-02-31',description:'bad',venue:''}],support:null}});await a.open();expect(a.tab('community').hidden).toBe(true);expect(a.container.textContent).toContain('Operation not verified.');a.view.dispose();
 const b=fixture(null,{communityFeatures:{events:false,support:true},community:{events:null,support:null}});await b.open();b.tab('community').click();expect(b.select('event').hidden).toBe(true);expect(b.select('support').hidden).toBe(false);b.view.dispose()
});

it('operates the private inventory with real API-shaped receipt, adjustment and stock threshold requests',async()=>{
 const id='11111111-1111-4111-8111-111111111111',catalog=[{id,name:'QA Cup',description:'QA',priceMinor:800,currency:'EUR',stock:2}],inventory={version:1,products:[{id,available:2,reserved:3,onHand:5,threshold:3,low:true}],movements:[],omitted:0};
 const f=fixture(null,{catalog,inventory});await f.open();expect(f.tab('inventory').hidden).toBe(false);expect(f.metric('Low stock').textContent).toContain('1');f.tab('inventory').click();
 const panel=f.panel('inventory');expect(panel.textContent).toContain('Physical stock (recorded): 5');
 const receipt=f.select('inventory-receive');f.fill(receipt,{quantity:5,reference:'QA delivery'});await f.submit(receipt);
 expect(f.calls.at(-1)[1]).toMatchObject({action:'inventory.receive',expectedRevision:0,payload:{id,quantity:5,reference:'QA delivery'}});
 expect(panel.textContent).toContain('Available stock: 7');expect(panel.textContent).toContain('QA delivery');expect(f.metric('Low stock').textContent).toContain('0');
 const correction=f.select('inventory-adjust');f.fill(correction,{stock:3,reference:'QA count'});await f.submit(correction);expect(f.calls.at(-1)[1].payload).toEqual({id,stock:3,reference:'QA count'});expect(f.metric('Low stock').textContent).toContain('1');
 const threshold=f.select('inventory-threshold');f.fill(threshold,{threshold:1});await f.submit(threshold);expect(f.calls.at(-1)[1].payload).toEqual({id,threshold:1});expect(f.metric('Low stock').textContent).toContain('0');
 document.documentElement.lang='sq';f.view.translate();expect(panel.textContent).toContain('Lëvizjet e stokut');expect(panel.textContent).toContain('Furnizim');document.documentElement.lang='fr';f.view.translate();expect(panel.textContent).toContain('Mouvements de stock');
 f.switchProject();await tick();expect(f.tab('inventory').hidden).toBe(true);expect(panel.textContent).not.toContain('QA delivery');f.view.dispose()
});
it('does not trust inconsistent inventory balances',async()=>{
 const id='11111111-1111-4111-8111-111111111111',catalog=[{id,name:'QA Cup',description:'QA',priceMinor:800,currency:'EUR',stock:2}],inventory={version:1,products:[{id,available:2,reserved:3,onHand:99,threshold:3,low:true}],movements:[],omitted:0};
 const f=fixture(null,{catalog,inventory});await f.open();expect(f.tab('inventory').hidden).toBe(true);expect(f.container.textContent).toContain('Operation not verified.');f.view.dispose()
});

it('advanced owner overview opens the filtered messages tab and rejects forged summary',async()=>{
 const data={...initial(),orders:[],contacts:[{id:'m1',name:'QA',email:'qa@example.invalid',message:'Unread QA',status:'unread'},{id:'m2',name:'QA',email:'qa@example.invalid',message:'Read QA',status:'read'}],inventory:{version:1,products:[],movements:[],omitted:0},billing:{version:1,nextSequence:1,documents:[]},payments:{version:1,mode:'owner-reported-offline',onlineEnabled:false,documents:[],entries:[]},crm:{version:1,profiles:[],suggestions:[],suggestionsOmitted:0}};
 // CRM suggestions require valid source timestamps; this fixture represents an empty CRM directory.
 data.contacts.forEach(c=>c.createdAt='2026-12-27T08:00:00.000Z');
 data.crm.suggestions=[{name:'QA',email:'qa@example.invalid',count:2,latestAt:'2026-12-27T08:00:00.000Z'}];
 data.administration=administrationDashboard(data,'2026-12-27T09:00:00.000Z');
 const f=fixture(null,data);await f.open();const b=f.container.querySelector('[data-admin-target=contact]');expect(b).not.toBeNull();b.click();expect(f.panel('contact').hidden).toBe(false);expect(f.panel('contact').textContent).toContain('Unread QA');expect(f.panel('contact').textContent).not.toContain('Read QA');expect(f.calls.filter(c=>c[1]?.action)).toHaveLength(0);f.view.dispose();
 data.administration.messages.unread=100;const g=fixture(null,data);await g.open();expect(g.container.textContent).toContain('Operation not verified.');expect(g.container.querySelector('[data-admin-target]')).toBeNull();g.view.dispose();
});
