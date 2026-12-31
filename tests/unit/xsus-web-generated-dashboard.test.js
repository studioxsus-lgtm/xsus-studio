// @vitest-environment jsdom
import {it,expect,vi} from 'vitest';
import {mountCollections,checkedCollections} from '../../assets/js/xsus-web/workspace/collections-view.mjs';
import {checkedDashboardResponse} from '../../assets/js/xsus-web/workspace/generated-dashboard-view.mjs';
import {createWebClient} from '../../assets/js/xsus-web/workspace/browser-client.mjs';
const id='0123456789abcdef01234567',project='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const report={id:'approved_total',title:'Approved total',operation:'sum',field:'amount',status:'approved',groupBy:null},chart={id:'by_method',title:'By method',operation:'sum',field:'amount',status:'approved',groupBy:'method'};
const schema={version:1,title:'Quotes',access:'private',fields:[{key:'code',label:'Code',type:'text',required:true},{key:'amount',label:'Amount',type:'decimal',required:true,min:0,max:100},{key:'method',label:'Method',type:'choice',required:true,options:['Pickup','Delivery']},{key:'secret',label:'Secret',type:'text',required:true}],unique:['code'],limit:20,reports:[report,chart]};
const row=(n,code,amount,method,status)=>({id:n+'bbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',values:{code,amount,method,secret:'NOT IN DASHBOARD'},origin:'owner',status,createdAt:'2026-12-25T18:00:00Z',updatedAt:'2026-12-25T18:00:00Z'});
const api={key:'approved_quotes',title:'Approved quotes',collectionId:id,fields:['code','amount'],status:'approved',orderBy:'amount',direction:'desc',limit:1};
const dash={key:'business_panel',title:'Business panel',widgets:[{key:'total',title:'Total',kind:'metric',collectionId:id,reportId:report.id},{key:'chart',title:'Chart',kind:'chart',collectionId:id,reportId:chart.id},{key:'table',title:'Table',kind:'table',apiKey:api.key}]};
const def={...dash,active:true};
const totalRows=[{group:null,count:2,value:36}],chartRows=[{group:'Pickup',count:1,value:12},{group:'Delivery',count:1,value:24}];
const snapshot={version:1,revision:3,sourceRevision:1,publicAccess:false,backendReportVersion:1,collections:[{id,schema,path:'index.html',active:true,records:[row('a','A',12,'Pickup','approved'),row('b','B',24,'Delivery','approved'),row('c','C',99,'Delivery','pending')],reports:[{id:report.id,rows:totalRows},{id:chart.id,rows:chartRows}]}],generatedApis:[{...api,active:true}],generatedDashboards:[def]};
const base={version:1,publicAccess:false,sourceRevision:1,revision:3},result={...base,dashboard:dash,widgets:[{key:'total',report:{...base,collectionId:id,report,rows:totalRows}},{key:'chart',report:{...base,collectionId:id,report:chart,rows:chartRows}},{key:'table',api:{...base,api,page:1,total:2,rows:[{code:'B',amount:24}]}}]};
it('checks coherent dashboard revision, exact widget contract, independent metric, grouped bars and API projection',()=>{
 expect(checkedCollections(snapshot,1)).toEqual(snapshot);expect(checkedDashboardResponse(result,snapshot,def)).toEqual(result);
 for(const bad of [{...result,publicAccess:true},{...result,sourceRevision:2},{...result,revision:4},{...result,widgets:result.widgets.slice(1)},{...result,widgets:[{key:'total',report:{...result.widgets[0].report,rows:[{group:null,count:2,value:99}]}},...result.widgets.slice(1)]},{...result,widgets:[result.widgets[0],{key:'chart',report:{...result.widgets[1].report,rows:[{group:'Pickup',count:1,value:99},{group:'Delivery',count:1,value:24}]}},result.widgets[2]]},{...result,widgets:[...result.widgets.slice(0,2),{key:'table',api:{...result.widgets[2].api,rows:[{code:'B',amount:24,secret:'leak'}]}}]}])expect(()=>checkedDashboardResponse(bad,snapshot,def)).toThrow();
 for(const bad of [{...def,active:false},{...def,widgets:[{...def.widgets[0],kind:'chart'}]},{...def,widgets:[{...def.widgets[2],apiKey:'unknown'}]}])expect(()=>checkedCollections({...snapshot,generatedDashboards:[bad]},1)).toThrow();
});
it('shows verified values only after real refresh, accessible chart and scoped table, clears on project switch',async()=>{
 document.body.replaceChildren();document.documentElement.lang='en';const container=document.createElement('div');document.body.append(container);
 let s={id:project,revision:1,dirty:false,busy:false,source:{files:{'index.html':'<section data-xs-collection="{}"></section>'}}},listener;
 const call=vi.fn(async()=>structuredClone(result)),app={workspace:{snapshot:()=>s,subscribe:fn=>(listener=fn,()=>{})},collections:{get:async()=>structuredClone(snapshot),dashboard:call}};
 const view=mountCollections({document,container,app}),delay=()=>new Promise(r=>setTimeout(r,0)),card=()=>container.querySelector('[data-dashboard-key=business_panel]');
 await delay();expect(card().querySelector('.studio-dashboard-value')).toBeNull();card().querySelector('button').click();await delay();expect(call).toHaveBeenLastCalledWith(project,'business_panel');expect(card().textContent).toContain('Dashboard verified');expect(card().querySelector('.studio-dashboard-value').textContent).toBe('36');expect([...card().querySelectorAll('meter')].map(x=>x.value)).toEqual([12,24]);expect(card().querySelector('tbody').textContent).toBe('B24');expect(card().textContent).not.toContain('NOT IN DASHBOARD');
 const refresh=[...container.querySelectorAll('button')].find(x=>x.textContent==='Refresh records');refresh.click();await delay();expect(card().querySelector('.studio-dashboard-value')).toBeNull();s={...s,id:null,source:null};listener();expect(card()).toBeNull();view.dispose();
});
it('authenticated client calls only the private named dashboard endpoint',async()=>{
 const fetchImpl=vi.fn(async()=>new Response(JSON.stringify(result),{status:200,headers:{'Content-Type':'application/json'}})),client=createWebClient({baseUrl:'https://example.invalid/',getToken:async()=> 'owner-token',fetchImpl});await client.getGeneratedDashboard(project,'business_panel');
 const [url,opt]=fetchImpl.mock.calls[0];expect(url.pathname).toBe('/projects/'+project+'/generated-dashboards/business_panel');expect(opt).toMatchObject({method:'GET',credentials:'omit',headers:{Authorization:'Bearer owner-token'}});
});
