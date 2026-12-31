// @vitest-environment jsdom
import {it,expect,vi} from 'vitest';
import {mountCollections,checkedCollections} from '../../assets/js/xsus-web/workspace/collections-view.mjs';
import {checkedApiResponse} from '../../assets/js/xsus-web/workspace/generated-api-view.mjs';
import {createWebClient} from '../../assets/js/xsus-web/workspace/browser-client.mjs';
const id='0123456789abcdef01234567',project='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const schema={version:1,title:'Quotes',access:'private',fields:[{key:'code',label:'Code',type:'text',required:true},{key:'amount',label:'Amount',type:'decimal',required:true,min:0,max:100},{key:'secret',label:'Secret',type:'text',required:true}],unique:['code'],limit:20};
const row=(n,code,amount,status)=>({id:n+'bbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',values:{code,amount,secret:'NOT IN API'},origin:'owner',status,createdAt:'2026-12-25T18:00:00Z',updatedAt:'2026-12-25T18:00:00Z'});
const def={key:'approved_quotes',title:'Approved quotes',collectionId:id,fields:['code','amount'],status:'approved',orderBy:'amount',direction:'desc',limit:1},api={...def,active:true};
const snapshot={version:1,revision:3,sourceRevision:1,publicAccess:false,collections:[{id,schema,path:'index.html',active:true,records:[row('a','A',12,'approved'),row('b','B',24,'approved'),row('c','C',99,'pending')]}],generatedApis:[api]};
const result=page=>({version:1,publicAccess:false,sourceRevision:1,revision:3,api:def,page,total:2,rows:page===1?[{code:'B',amount:24}]:page===2?[{code:'A',amount:12}]:[]});
it('independently verifies exact owner projection, status, sorting and pagination',()=>{
 expect(checkedCollections(snapshot,1)).toEqual(snapshot);
 for(const p of [1,2,3])expect(checkedApiResponse(result(p),snapshot,api,p)).toEqual(result(p));
 for(const bad of [{...result(1),revision:2},{...result(1),sourceRevision:2},{...result(1),publicAccess:true},{...result(1),total:3},{...result(1),rows:[{code:'C',amount:99}]},{...result(1),rows:[{code:'B',amount:24,secret:'bad'}]},{...result(1),rows:[{code:'A',amount:12}]},{...result(1),api:{...def,limit:2}}])expect(()=>checkedApiResponse(bad,snapshot,api,1)).toThrow('Invalid API response');
 for(const bad of [{...api,fields:['missing']},{...api,status:'public'},{...api,limit:26},{...api,active:false}])expect(()=>checkedCollections({...snapshot,generatedApis:[bad]},1)).toThrow('Invalid API response');
});
it('runs and paginates API through owner view and clears results on project switch',async()=>{
 document.body.replaceChildren();document.documentElement.lang='en';const container=document.createElement('div');document.body.append(container);
 let s={id:project,revision:1,dirty:false,busy:false,source:{files:{'index.html':'<section data-xs-collection="{}"></section>'}}},listener;
 const call=vi.fn(async(_,k,p)=>result(p)),app={workspace:{snapshot:()=>s,subscribe:fn=>(listener=fn,()=>{})},collections:{get:async()=>structuredClone(snapshot),api:call}};
 const view=mountCollections({document,container,app}),delay=()=>new Promise(r=>setTimeout(r,0)),card=()=>container.querySelector('[data-api-key=approved_quotes]'),button=t=>[...card().querySelectorAll('button')].find(x=>x.textContent===t);
 await delay();expect(card().textContent).toContain('GET /projects/'+project+'/generated-apis/approved_quotes/pages/1');
 button('Run API').click();await delay();expect(call).toHaveBeenLastCalledWith(project,'approved_quotes',1);expect(card().textContent).toContain('API verified');expect(card().querySelector('[data-api-row]').textContent).toContain('Code: B');expect(card().textContent).not.toContain('NOT IN API');
 button('Next page').click();await delay();expect(card().querySelector('[data-api-row]').textContent).toContain('Code: A');expect(button('Next page').disabled).toBe(true);
 s={...s,id:null,source:null};listener();expect(card()).toBeNull();view.dispose();
});
it('client sends authenticated GET to the versioned project route',async()=>{
 const fetchImpl=vi.fn(async()=>new Response(JSON.stringify(result(1)),{status:200,headers:{'Content-Type':'application/json'}})),client=createWebClient({baseUrl:'https://example.invalid/',getToken:async()=> 'owner-token',fetchImpl});
 await client.getGeneratedApi(project,'approved_quotes',1);
 const [url,opt]=fetchImpl.mock.calls[0];expect(url.pathname).toBe('/projects/'+project+'/generated-apis/approved_quotes/pages/1');expect(opt).toMatchObject({method:'GET',credentials:'omit',headers:{Authorization:'Bearer owner-token'}});
});
