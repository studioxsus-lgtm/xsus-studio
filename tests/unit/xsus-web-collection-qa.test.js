// @vitest-environment jsdom
import {it,expect,vi} from 'vitest';
import {mountCollectionQA,checkedCollectionQA} from '../../assets/js/xsus-web/workspace/collection-qa-view.mjs';
import {createWebClient} from '../../assets/js/xsus-web/workspace/browser-client.mjs';
const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',collection='111111111111111111111111';
const report={version:1,projectId:id,sourceRevision:1,mode:'isolated-saved-source',productionDataChanged:false,externalRequests:false,collections:1,status:'passed',counts:{passed:2,failed:0,inconclusive:0,notApplicable:1},tests:[{code:'source-contract',status:'passed'},{code:'valid-create',status:'passed',collectionId:collection,title:'Requests',path:'index.html'},{code:'client-isolation',status:'not_applicable',reason:'not_applicable'}]};
const delay=()=>new Promise(r=>setTimeout(r,0));
it('verifies exact source, isolation proof, report codes, counts and honest inconclusive status',()=>{
 expect(checkedCollectionQA(report,id,1)).toEqual(report);
 for(const bad of [{...report,productionDataChanged:true},{...report,externalRequests:true},{...report,sourceRevision:2},{...report,counts:{...report.counts,passed:3}},{...report,status:'failed'},{...report,tests:[...report.tests.slice(0,2),{code:'invented',status:'not_applicable'}]}])expect(()=>checkedCollectionQA(bad,id,1)).toThrow('Invalid collection test report');
 const incomplete={...report,status:'inconclusive',counts:{passed:2,failed:0,inconclusive:1,notApplicable:0},tests:[...report.tests.slice(0,2),{code:'approve-and-transition',status:'inconclusive',reason:'sample_unavailable'}]};expect(checkedCollectionQA(incomplete,id,1).status).toBe('inconclusive')
});
it('runs owner backend test, displays actual cases, clears stale report on new version',async()=>{
 document.body.replaceChildren();document.documentElement.lang='sq';let snapshot={id,revision:1,dirty:false,busy:false},listeners=[],resolve;
 const app={workspace:{snapshot:()=>snapshot,subscribe:fn=>{listeners.push(fn);return ()=>{listeners=listeners.filter(f=>f!==fn)}}},collections:{test:vi.fn(async()=>report)}};
 const view=mountCollectionQA({document,container:document.body,app}),root=document.querySelector('.studio-collection-qa');root.open=true;root.querySelector('button').click();await delay();
 expect(app.collections.test).toHaveBeenCalledWith(id,{sourceRevision:1});expect(root.textContent).toContain('Kaluan: 2');expect(root.textContent).toContain('Nuk zbatohen: 1');expect(root.textContent).toContain('Requests (index.html)');
 app.collections.test.mockImplementationOnce(()=>new Promise(r=>{resolve=r}));root.querySelector('button').click();snapshot={...snapshot,revision:2};listeners.forEach(f=>f());resolve(report);await delay();expect(root.textContent).not.toContain('Kaluan: 2');expect(root.textContent).not.toContain('Requests (index.html)');view.dispose()
});
it('sends authenticated exact-revision test request to owner-only API',async()=>{
 let captured;const client=createWebClient({baseUrl:'https://engine.example',getToken:async()=>'qa-token',fetchImpl:async(url,options)=>{captured={url:String(url),options};return new Response(JSON.stringify(report),{status:200,headers:{'Content-Type':'application/json'}})}});
 expect(await client.testCollections(id,{sourceRevision:1})).toEqual(report);expect(captured.url).toBe('https://engine.example/projects/'+id+'/collection-tests');expect(captured.options.method).toBe('POST');expect(captured.options.headers.Authorization).toBe('Bearer qa-token');expect(JSON.parse(captured.options.body)).toEqual({sourceRevision:1})
});
