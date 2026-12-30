// @vitest-environment jsdom
import {it,expect,vi} from 'vitest';
import {checkedCollections,mountCollections} from '../../assets/js/xsus-web/workspace/collections-view.mjs';
import {checkedReportResponse} from '../../assets/js/xsus-web/workspace/backend-report-view.mjs';
import {createWebClient} from '../../assets/js/xsus-web/workspace/browser-client.mjs';
import {checkedCollectionQA} from '../../assets/js/xsus-web/workspace/collection-qa-view.mjs';
const project='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',cid='111111111111111111111111';
const schema={version:3,title:'Requests',access:'private',fields:[{key:'method',label:'Method',type:'choice',required:true,options:['Pickup','Delivery']},{key:'amount',label:'Amount',type:'decimal',required:true,min:1,max:100},{key:'total',label:'Total',type:'computed',required:true,program:['$amount',2,'*']}],unique:[],limit:30,constraints:[],reports:[{id:'approved_totals',title:'Approved totals',operation:'sum',field:'total',status:'approved',groupBy:'method'},{id:'pending_count',title:'Pending count',operation:'count',field:null,status:'pending',groupBy:null}]};
const rows=[{id:'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',status:'approved',origin:'owner',values:{method:'Pickup',amount:12.5,total:25},createdAt:'2026-12-30T00:00:00Z',updatedAt:'2026-12-30T00:00:00Z'},{id:'cccccccc-cccc-4ccc-8ccc-cccccccccccc',status:'pending',origin:'owner',values:{method:'Delivery',amount:10,total:20},createdAt:'2026-12-30T00:00:00Z',updatedAt:'2026-12-30T00:00:00Z'}];
const data=()=>({version:1,sourceRevision:1,revision:2,publicAccess:false,backendReportVersion:1,collections:[{id:cid,schema:structuredClone(schema),active:true,path:'index.html',records:structuredClone(rows),reports:[{id:'approved_totals',rows:[{group:'Pickup',count:1,value:25},{group:'Delivery',count:0,value:0}]},{id:'pending_count',rows:[{group:null,count:1,value:1}]}]}]});
const response=(d=data(),r=schema.reports[0])=>({version:1,publicAccess:false,sourceRevision:1,revision:d.revision,collectionId:cid,report:r,rows:d.collections[0].reports.find(x=>x.id===r.id).rows});
it('independently rejects missing, stale or forged owner report data',()=>{
 expect(checkedCollections(data(),1)).toEqual(data());
 for(const mutate of [d=>delete d.backendReportVersion,d=>delete d.collections[0].reports,d=>d.collections[0].reports[0].rows[0].value=26,d=>d.collections[0].reports[0].rows[1].count=1,d=>d.collections[0].schema.reports[0].field='method',d=>d.collections[0].schema.reports[0].groupBy='amount',d=>d.collections[0].schema.reports[0].script='bad',d=>d.collections[0].schema.access='requests',d=>d.collections[0].reports[0].rows[0].leak='private',d=>d.collections[0].reports[0].rows.reverse()]){
  const d=data();mutate(d);expect(()=>checkedCollections(d,1)).toThrow('Invalid collection report');
 }
 for(const change of [{revision:3},{sourceRevision:2},{publicAccess:true},{rows:[{group:'Pickup',count:1,value:999}]},{collectionId:'222222222222222222222222'}])expect(()=>checkedReportResponse({...response(),...change},1,data(),data().collections[0],schema.reports[0])).toThrow('Invalid collection report');
});
it('supports explicit empty averages and archives without reporting values',()=>{
 const d=data(),c=d.collections[0];c.schema.reports[0].operation='average';c.schema.reports[0].status='rejected';c.reports[0].rows=[{group:'Pickup',count:0,value:null},{group:'Delivery',count:0,value:null}];expect(checkedCollections(d,1)).toEqual(d);
 c.active=false;c.path=null;delete c.reports;delete d.backendReportVersion;expect(checkedCollections(d,1)).toEqual(d);
});
it('owner route uses bearer authorization and checked identifiers',async()=>{
 const fetchImpl=vi.fn(async()=>new Response(JSON.stringify(response()),{status:200,headers:{'Content-Type':'application/json'}}));
 const client=createWebClient({baseUrl:'https://engine.example',getToken:async()=> 'qa-token',fetchImpl});expect(await client.getCollectionReport(project,cid,'approved_totals')).toEqual(response());
 expect(String(fetchImpl.mock.calls[0][0])).toBe('https://engine.example/projects/'+project+'/collections/'+cid+'/reports/approved_totals');expect(fetchImpl.mock.calls[0][1].headers.Authorization).toBe('Bearer qa-token');expect(fetchImpl.mock.calls[0][1].cache).toBe('no-store');
 expect(()=>client.getCollectionReport(project,cid,'../other')).toThrow('Invalid report ID');expect(fetchImpl).toHaveBeenCalledTimes(1)
});
const delay=()=>new Promise(r=>setTimeout(r,0));
for(const [lang,heading,run,status] of [['en','Server reports','Run server report','Server report verified'],['sq','Raportet e serverit','Ekzekuto raportin','Raporti u verifikua në server'],['fr','Rapports du serveur','Exécuter le rapport','Rapport vérifié sur le serveur']])it('renders actual report results, calls exact API and verifies response '+lang,async()=>{
 document.body.replaceChildren();document.documentElement.lang=lang;const container=document.body;
 const report=vi.fn(async()=>response()),view=mountCollections({document,container,app:{workspace:{snapshot:()=>({id:project,revision:1,dirty:false,busy:false,source:{files:{'index.html':'data-xs-collection='}}}),subscribe:()=>()=>{}},collections:{get:async()=>data(),report}}});await delay();
 const panel=()=>container.querySelector('.studio-backend-reports');expect(panel().textContent).toContain(heading);expect(panel().querySelector('[data-report-group=Pickup]').textContent).toContain('Pickup: 25');const click=()=>{const button=panel().querySelector('[data-report-id=approved_totals] button');expect(button.textContent).toBe(run);button.click()};
 click();await delay();expect(report).toHaveBeenCalledWith(project,cid,'approved_totals');expect(container.textContent).toContain(status);
 report.mockResolvedValueOnce({...response(),revision:99});click();await delay();expect(container.textContent).not.toContain(status);view.dispose();
});
it('accepts actual new isolated QA codes without fabricated or unknown cases',()=>{
 const qa={version:1,projectId:project,sourceRevision:1,mode:'isolated-saved-source',productionDataChanged:false,externalRequests:false,collections:1,status:'passed',counts:{passed:2,failed:0,inconclusive:0,notApplicable:0},tests:['owner-report-results','owner-report-access'].map(code=>({code,status:'passed',collectionId:cid,title:'Requests',path:'index.html'}))};
 expect(checkedCollectionQA(qa,project,1)).toEqual(qa);
});
