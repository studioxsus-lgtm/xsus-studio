// @vitest-environment jsdom
import {it,expect,vi} from 'vitest';
import {mountCollections,checkedCollections} from '../../assets/js/xsus-web/workspace/collections-view.mjs';
import {checkedBehaviorPlan,checkedBehaviorMeasurement,checkQualityBatch} from '../../assets/js/xsus-web/workspace/quality-audit-view.mjs';
import {createWebClient} from '../../assets/js/xsus-web/workspace/browser-client.mjs';
const schema={version:1,title:'Registrations',access:'requests',fields:[{key:'name',label:'Name',type:'text',required:true},{key:'people',label:'People',type:'integer',required:true,min:1,max:8}],unique:['name'],limit:20},id='0123456789abcdef01234567',project='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',rowId='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
const row={id:rowId,values:{name:'Alice',people:4},origin:'visitor',status:'pending',createdAt:'2026-12-25T18:00:00Z',updatedAt:'2026-12-25T18:00:00Z'};
const response=(revision=0,records=[])=>({version:1,revision,sourceRevision:1,publicAccess:false,collections:[{id,schema,path:'index.html',active:true,records}]});
const delay=()=>new Promise(r=>setTimeout(r,0));
it('renders a private owner dashboard with real revision-bound CRUD and no raw HTML',async()=>{
 document.body.replaceChildren();document.documentElement.lang='en';const container=document.createElement('div');document.body.append(container);
 let s={id:project,revision:1,dirty:false,busy:false,source:{files:{'index.html':'<section data-xs-collection="{}"></section>'}}},listeners=[],data=response(),writes=[];
 const app={workspace:{snapshot:()=>s,subscribe:fn=>{listeners.push(fn);return ()=>{listeners=listeners.filter(f=>f!==fn)}}},collections:{get:async()=>structuredClone(data),mutate:async(p,input)=>{writes.push({p,input});if(input.action==='create')data=response(1,[row]);else if(input.action==='review')data=response(2,[{...row,status:'approved'}]);else if(input.action==='delete')data=response(3,[]);return {...structuredClone(data),replayed:false}}}};
 const view=mountCollections({document,container,app});await delay();const root=container.querySelector('.studio-collections');expect(root.hidden).toBe(false);root.open=true;
 expect(root.textContent).toContain('No records yet');root.querySelector('[name=name]').value='Alice';root.querySelector('[name=people]').value='4';root.querySelector('form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));await delay();
 expect(writes[0].p).toBe(project);expect(writes[0].input).toMatchObject({sourceRevision:1,expectedRevision:0,collectionId:id,action:'create',payload:{values:{name:'Alice',people:'4'}}});expect(root.textContent).toContain('Saved on server');expect(root.textContent).toContain('Alice');
 [...root.querySelectorAll('button')].find(x=>x.textContent==='Approve request').click();await delay();expect(writes[1].input).toMatchObject({action:'review',expectedRevision:1,payload:{id:rowId,status:'approved'}});expect(root.textContent).toContain('Approved');
 const confirm=vi.spyOn(window,'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);let del=[...root.querySelectorAll('button')].find(x=>x.textContent==='Delete record');del.click();expect(writes).toHaveLength(2);del.click();await delay();expect(writes[2].input).toMatchObject({action:'delete',expectedRevision:2,payload:{id:rowId,approved:true}});expect(root.textContent).toContain('No records yet');confirm.mockRestore();
 s={...s,id:null,source:null};listeners.forEach(f=>f());expect(root.hidden).toBe(true);expect(root.textContent).not.toContain('Alice');view.dispose();
});
it('rejects public access and stale/forged response records',()=>{
 expect(checkedCollections(response(1,[row]),1).collections[0].records).toHaveLength(1);
 expect(()=>checkedCollections({...response(),publicAccess:true},1)).toThrow('Invalid collection response');
 expect(()=>checkedCollections(response(),2)).toThrow('Invalid collection response');
 expect(()=>checkedCollections(response(1,[{...row,values:{name:'A',role:'owner'}}]),1)).toThrow('Invalid collection response');
});
it('quality contract counts generated public forms and requires real measured cases',()=>{
 const summary={version:1,calculators:0,collectionForms:1,collectionCases:4,caseCount:4,sourceProblems:0,inconclusive:0};expect(checkedBehaviorPlan(summary)).toEqual(summary);
 expect(checkedBehaviorPlan({...summary,caseCount:0})).toBeNull();expect(checkedBehaviorMeasurement({type:'xsus-behavior-v1',behaviorVersion:1,ready:true,caseCount:4,passed:4,failed:0},summary)).toEqual({caseCount:4,passed:4,failed:0});
 const input={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},html='<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="form-action \'none\'"><meta name="xsus-collection-cases" content="4"></head><body><section data-xs-collection="{}"></section></body></html>';
 const batch={projectId:'qa',publicAccess:false,submissionsEnabled:false,sourceRevision:1,operationsRevision:0,expectedRelease:null,options:input,pages:[{path:'index.html',html,behavior:summary}]};
 expect(checkQualityBatch(batch,'qa',input,['index.html'])).toHaveLength(1);expect(()=>checkQualityBatch({...batch,pages:[{path:'index.html',html,behavior:{version:1,calculators:0,caseCount:0,sourceProblems:0,inconclusive:0}}]},'qa',input,['index.html'])).toThrow('Missing generated collection');
});
it('collection client uses only authenticated real endpoint with no cross-origin credentials',async()=>{
 const fetchImpl=vi.fn(async()=>new Response(JSON.stringify(response()),{status:200,headers:{'Content-Type':'application/json'}})),client=createWebClient({baseUrl:'https://example.invalid/',getToken:async()=> 'owner-token',fetchImpl});await client.getCollections(project);await client.mutateCollections(project,{action:'create'});
 expect(fetchImpl.mock.calls.map(([url,options])=>[url.pathname,options.method,options.headers.Authorization,options.credentials])).toEqual([['/projects/'+project+'/collections','GET','Bearer owner-token','omit'],['/projects/'+project+'/collections','POST','Bearer owner-token','omit']]);
});
const ordersId='111111111111111111111111',productsId='222222222222222222222222',approvedId='cccccccc-cccc-4ccc-8ccc-cccccccccccc',orderId='dddddddd-dddd-4ddd-8ddd-dddddddddddd',pendingId='eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
const customers={...schema,title:'Customers',access:'private'},products={version:1,title:'Products',access:'private',fields:[{key:'code',label:'Code',type:'text',required:true}],unique:['code'],limit:20},orders={version:2,title:'Orders',access:'private',fields:[{key:'customer',label:'Customer',type:'reference',required:true,target:id,display:'name'},{key:'product',label:'Product',type:'reference',required:true,target:productsId,display:'code'},{key:'quantity',label:'Quantity',type:'integer',required:true,min:1,max:10}],unique:[],limit:20};
const productRow={...row,id:approvedId,values:{code:'PIZZA-1'},status:'approved',origin:'owner'},clientRow={...row,status:'approved',origin:'owner'},pendingRow={...row,id:pendingId,values:{name:'Pending customer',people:2},origin:'owner'},linkedOrder={...row,id:orderId,values:{customer:rowId,product:approvedId,quantity:3},origin:'owner'};
const joined=(revision=0,records=[])=>({...response(revision),collections:[{id:ordersId,schema:orders,path:'index.html',active:true,records},{id,schema:customers,path:'index.html',active:true,records:[clientRow,pendingRow]},{id:productsId,schema:products,path:'index.html',active:true,records:[productRow]}]});
it('reference fields use approved labels and UUIDs; linked targets cannot be deleted from owner panel',async()=>{
 document.body.replaceChildren();document.documentElement.lang='en';const container=document.createElement('div');document.body.append(container);
 let s={id:project,revision:1,dirty:false,busy:false,source:{files:{'index.html':'<section data-xs-collection="{}"></section>'}}},data=joined(),writes=[];
 const app={workspace:{snapshot:()=>s,subscribe:()=>()=>{}},collections:{get:async()=>structuredClone(data),mutate:async(p,input)=>{writes.push(input);data=joined(1,[linkedOrder]);return {...structuredClone(data),replayed:false}}}};
 const view=mountCollections({document,container,app});await delay();const region=container.querySelector('[data-collection-id="'+ordersId+'"]');
 const customer=region.querySelector('select[name=customer]'),product=region.querySelector('select[name=product]');expect([...customer.options].map(x=>[x.value,x.textContent])).toEqual([['','Choose'],[rowId,'Alice']]);expect([...product.options].map(x=>x.textContent)).toEqual(['Choose','PIZZA-1']);
 customer.value=rowId;product.value=approvedId;region.querySelector('[name=quantity]').value='3';region.querySelector('form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));await delay();
 expect(writes[0]).toMatchObject({action:'create',collectionId:ordersId,payload:{values:{customer:rowId,product:approvedId,quantity:'3'}}});
 const saved=container.querySelector('[data-collection-id="'+ordersId+'"]');expect(saved.textContent).toContain('Customer: Alice');expect(saved.textContent).toContain('Product: PIZZA-1');expect(saved.textContent).not.toContain(rowId);
 const clients=container.querySelector('[data-collection-id="'+id+'"]'),linked=[...clients.querySelectorAll('article')].find(x=>x.textContent.includes('Alice'));
 expect(linked.textContent).toContain('Linked records: 1');expect([...linked.querySelectorAll('button')].find(x=>x.textContent==='Delete record').disabled).toBe(true);
 view.dispose();
});
it('only accepts reference records pointing to an approved row in the declared collection',()=>{
 expect(checkedCollections(joined(1,[linkedOrder]),1).collections[0].records).toHaveLength(1);
 for(const invalid of [{...linkedOrder,values:{...linkedOrder.values,customer:pendingId}},{...linkedOrder,values:{...linkedOrder.values,customer:approvedId}},{...linkedOrder,values:{...linkedOrder.values,customer:'Alice'}}])expect(()=>checkedCollections(joined(1,[invalid]),1)).toThrow('Invalid collection response');
 const missing=joined();missing.collections.splice(1,1);expect(()=>checkedCollections(missing,1)).toThrow('Invalid collection response');
 const publicSource=joined();publicSource.collections[0]={...publicSource.collections[0],schema:{...orders,access:'requests'}};expect(()=>checkedCollections(publicSource,1)).toThrow('Invalid collection response');
});
it('disabled required reference fields explain missing approved records',async()=>{
 document.body.replaceChildren();document.documentElement.lang='en';const container=document.createElement('div');document.body.append(container);
 const data=joined();data.collections[1].records=[pendingRow];const mutate=vi.fn();
 const view=mountCollections({document,container,app:{workspace:{snapshot:()=>({id:project,revision:1,dirty:false,busy:false,source:{files:{'index.html':'data-xs-collection='}}}),subscribe:()=>()=>{}},collections:{get:async()=>data,mutate}}});await delay();
 const region=container.querySelector('[data-collection-id="'+ordersId+'"]');expect(region.textContent).toContain('Approve a related record first');expect(region.querySelector('button[type=submit]').disabled).toBe(true);region.querySelector('form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));expect(mutate).not.toHaveBeenCalled();view.dispose();
});
it('displays server-calculated fields as read-only results and retains invalid input on business rejection',async()=>{
 document.body.replaceChildren();document.documentElement.lang='sq';const container=document.createElement('div');document.body.append(container);
 const business={version:3,title:'Ofertat',access:'private',fields:[{key:'quantity',label:'Sasia',type:'integer',required:true,min:1,max:100},{key:'budget',label:'Buxheti',type:'decimal',required:true,min:1,max:1000},{key:'total',label:'Totali',type:'computed',required:true,program:['$quantity',20,'*']}],unique:[],limit:30,constraints:[{mode:'all',predicates:[{left:'total',compare:'<=',right:{kind:'field',value:'budget'}}]}]};
 const data=(rev=0,records=[])=>({...response(rev),collections:[{id,schema:business,path:'index.html',active:true,records}]});
 let state=data(),writes=[];const app={workspace:{snapshot:()=>({id:project,revision:1,dirty:false,busy:false,source:{files:{'index.html':'data-xs-collection='}}}),subscribe:()=>()=>{}},collections:{get:async()=>structuredClone(state),mutate:async(p,input)=>{writes.push(input);if(Number(input.payload.values.budget)<200)throw Object.assign(Error('rejected'),{code:'Business rule rejected'});state=data(1,[{...row,origin:'owner',values:{quantity:10,budget:200,total:200}}]);return {...structuredClone(state),replayed:false}}}};
 const view=mountCollections({document,container,app});await delay();const root=container.querySelector('.studio-collections');
 expect(root.textContent).toContain('Llogaritet në server: Totali');expect(root.textContent).toContain('Totali <= Buxheti');expect(root.querySelector('[name=total]')).toBeNull();
 root.querySelector('[name=quantity]').value='10';root.querySelector('[name=budget]').value='199';root.querySelector('form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));await delay();
 expect(root.textContent).toContain('Rregulli i biznesit nuk u plotësua');expect(root.querySelector('[name=quantity]').value).toBe('10');expect(root.querySelector('[name=budget]').value).toBe('199');expect(writes[0].expectedRevision).toBe(0);
 root.querySelector('[name=budget]').value='200';root.querySelector('form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));await delay();expect(writes[1].payload.values).toEqual({quantity:'10',budget:'200'});expect(root.textContent).toContain('Totali: 200');expect(root.querySelector('[name=total]')).toBeNull();
 const forged=data(1,[{...row,values:{quantity:10,budget:200,total:'200'}}]);expect(()=>checkedCollections(forged,1)).toThrow('Invalid collection response');view.dispose();
});
it('propagates the server business constraint error without substituting a generic failure',async()=>{
 const client=createWebClient({baseUrl:'https://example.invalid/',getToken:async()=> 'owner-token',fetchImpl:async()=>new Response(JSON.stringify({error:'Business rule rejected'}),{status:422,headers:{'Content-Type':'application/json'}})});
 await expect(client.mutateCollections(project,{action:'create'})).rejects.toMatchObject({status:422,code:'Business rule rejected'});
});
it('displays relational numeric results and combined uniqueness without editable price inputs',async()=>{
 document.body.replaceChildren();document.documentElement.lang='sq';const container=document.createElement('div');document.body.append(container);
 const priced={...products,fields:[...products.fields,{key:'price',label:'Çmimi',type:'decimal',required:true,min:1,max:1000}]};
 const ruleSchema={...orders,version:4,fields:[...orders.fields,{key:'unit_price',label:'Çmimi njësi',type:'lookup',required:true,via:'product',source:'price'},{key:'total',label:'Totali',type:'computed',required:true,program:['$quantity','$unit_price','*']}],constraints:[],uniqueGroups:[['customer','product']]};
 const pricedRow={...productRow,values:{code:'PIZZA-1',price:12.5}},calcRow={...linkedOrder,values:{...linkedOrder.values,unit_price:12.5,total:37.5}};
 const makeData=(revision=0,records=[])=>({...joined(revision),collections:[{id:ordersId,schema:ruleSchema,path:'index.html',active:true,records},{id,schema:customers,path:'index.html',active:true,records:[clientRow,pendingRow]},{id:productsId,schema:priced,path:'index.html',active:true,records:[pricedRow]}]});
 let data=makeData(),writes=[];const app={workspace:{snapshot:()=>({id:project,revision:1,dirty:false,busy:false,source:{files:{'index.html':'data-xs-collection='}}}),subscribe:()=>()=>{}},collections:{get:async()=>structuredClone(data),mutate:async(p,input)=>{writes.push(input);if(data.revision===1)throw Object.assign(Error('duplicate'),{code:'Duplicate collection value'});data=makeData(1,[calcRow]);return {...structuredClone(data),replayed:false}}}};
 const view=mountCollections({document,container,app});await delay();const region=()=>container.querySelector('[data-collection-id="'+ordersId+'"]');
 expect(region().textContent).toContain('Marrë nga regjistri i lidhur: Çmimi njësi ← Product / Çmimi');expect(region().textContent).toContain('Kombinime unike: Customer + Product');expect(region().querySelector('[name=unit_price]')).toBeNull();expect(region().querySelector('[name=total]')).toBeNull();
 const submit=()=>{region().querySelector('[name=customer]').value=rowId;region().querySelector('[name=product]').value=approvedId;region().querySelector('[name=quantity]').value='3';region().querySelector('form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}))};
 submit();await delay();expect(writes[0].payload.values).toEqual({customer:rowId,product:approvedId,quantity:'3'});expect(region().textContent).toContain('Çmimi njësi: 12.5');expect(region().textContent).toContain('Totali: 37.5');
 submit();await delay();expect(container.textContent).toContain('Kjo vlerë unike ekziston tashmë');expect(region().querySelector('[name=quantity]').value).toBe('3');
 for(const bad of [{...calcRow,values:{...calcRow.values,unit_price:1}},{...calcRow,values:{...calcRow.values,unit_price:'12.5'}}])expect(()=>checkedCollections(makeData(1,[bad]),1)).toThrow('Invalid collection response');
 view.dispose();
});
it('V13.5 renders conditional obligations safely in all three languages and preserves server rejection',async()=>{
 const conditional={version:3,title:'Requests',access:'private',fields:[{key:'method',label:'Method',type:'choice',required:true,options:['Pickup','Delivery']},{key:'address',label:'Address',type:'text',required:false},{key:'quantity',label:'Quantity',type:'integer',required:true,min:1,max:30}],unique:[],limit:30,constraints:[{mode:'when',trigger:{mode:'all',predicates:[{kind:'choice',field:'method',compare:'==',value:'Delivery'}]},require:{mode:'all',predicates:[{kind:'present',field:'address'},{kind:'numeric',left:'quantity',compare:'<=',right:{kind:'number',value:10}}]}}]};
 const data={...response(),collections:[{id,schema:conditional,path:'index.html',active:true,records:[]}]};
 expect(checkedCollections(data,1)).toEqual(data);
 for(const mutate of [s=>s.constraints[0].trigger.predicates[0].value='Other',s=>s.constraints[0].require.predicates[0].field='method',s=>s.constraints[0].require.predicates[1].right.kind='code',s=>s.constraints[0].trigger.predicates[0].script='script',s=>s.constraints[0].require.mode='unknown']){
  const forged=structuredClone(data);mutate(forged.collections[0].schema);expect(()=>checkedCollections(forged,1)).toThrow('Invalid collection response')
 }
 for(const [lang,prefix,required] of [['en','When','must be provided'],['sq','Kur','duhet plotësuar'],['fr','Lorsque','doit être renseigné']]){
  document.body.replaceChildren();document.documentElement.lang=lang;const container=document.createElement('div');document.body.append(container);let writes=[];
  const view=mountCollections({document,container,app:{workspace:{snapshot:()=>({id:project,revision:1,dirty:false,busy:false,source:{files:{'index.html':'data-xs-collection='}}}),subscribe:()=>()=>{}},collections:{get:async()=>structuredClone(data),mutate:async(p,input)=>{writes.push(input);throw Object.assign(Error('rejected'),{code:'Business rule rejected'})}}}});await delay();const root=container.querySelector('.studio-collections');
  expect(root.textContent).toContain(prefix+' Method == «Delivery»');expect(root.textContent).toContain('Address '+required);expect(root.querySelector('[name=address]').required).toBe(false);root.querySelector('[name=method]').value='Delivery';root.querySelector('[name=quantity]').value='5';root.querySelector('form').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));await delay();expect(writes[0].payload.values).toEqual({method:'Delivery',address:'',quantity:'5'});expect(root.querySelector('[name=method]').value).toBe('Delivery');expect(root.querySelector('[name=quantity]').value).toBe('5');view.dispose()
 }
});
