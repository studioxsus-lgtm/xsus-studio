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
