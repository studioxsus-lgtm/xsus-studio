// @vitest-environment jsdom
import {it,expect,vi} from 'vitest';
import {checkedReleaseVerification,checkedPublicationBackend,verifyPublicRoutes} from '../../assets/js/xsus-web/workspace/publication-verification.mjs';
import {mountPublication} from '../../assets/js/xsus-web/workspace/publication-view.mjs';
import {createWebClient} from '../../assets/js/xsus-web/workspace/browser-client.mjs';
const id='aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',release='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',other='cccccccc-cccc-4ccc-8ccc-cccccccccccc';
const backend={version:1,projectId:id,sourceRevision:2,mode:'isolated-saved-source',productionDataChanged:false,externalRequests:false,collections:1,status:'passed',counts:{passed:2,failed:0,inconclusive:0,notApplicable:0},tests:[{code:'source-contract',status:'passed'},{code:'valid-create',status:'passed'}]};
const state={published:true,release,sourceRevision:2,operationsRevision:0,indexable:false,path:'/sites/'+id+'/index.html',features:{contact:false,booking:false,catalog:false,orders:false},verification:{version:1,projectId:id,release,sourceRevision:2,operationsRevision:0,options:{includeCatalog:false,includeOrders:false,indexable:false},paths:['index.html','visits.html'],sourceDigest:'f'.repeat(64),verifiedAt:'2026-01-01T00:00:00.000Z',backend:{status:'passed',collections:1,counts:backend.counts}}};
const head=(r=release,status=200,content='text/html; charset=utf-8')=>new Response(null,{status,headers:{'X-XSUS-Release':r,'Content-Type':content}});
it('binds persisted proof to exact project, release, revision, safe page paths and backend outcome',()=>{
 expect(checkedReleaseVerification(state,id)).toEqual(state.verification);
 for(const proof of [{...state.verification,release:other},{...state.verification,sourceRevision:1},{...state.verification,paths:['index.html','../private.html']},{...state.verification,backend:{...state.verification.backend,counts:{...backend.counts,inconclusive:1}}},{...state.verification,backend:{...state.verification.backend,status:'not_applicable'}}]){
  expect(()=>checkedReleaseVerification({...state,verification:proof},id)).toThrow()
 }
 expect(checkedPublicationBackend(backend,id,2)).toEqual(backend);
 expect(()=>checkedPublicationBackend({...backend,projectId:other},id,2)).toThrow();
});
it('independently checks every anonymous route; a stale release, error or wrong media type never counts',async()=>{
 const fetchImpl=vi.fn(async (url,options)=>{
  expect(options.method).toBe('HEAD');expect(options.credentials).toBe('omit');expect(options.headers).toBeUndefined();expect(options.redirect).toBe('error');
  expect(url.pathname.startsWith('/sites/'+id+'/')).toBe(true);
  return url.pathname.endsWith('index.html')?head():head(other)
 });
 const client=createWebClient({baseUrl:'https://engine.example',getToken:async()=>{throw Error('Must not request token')},fetchImpl});
 const result=await client.verifyPublicRelease(id,state);expect(result.passed).toBe(1);expect(result.total).toBe(2);expect(result.rows.find(r=>r.path==='visits.html').reason).toBe('release-mismatch');
 fetchImpl.mockImplementation(async()=>head());const retried=await client.verifyPublicRelease(id,state,result);expect(retried.passed).toBe(2);expect(fetchImpl).toHaveBeenCalledTimes(3);
 for(const response of [head(release,404),head(release,200,'application/json')]){
  const failed=await verifyPublicRoutes({baseUrl:'https://engine.example',id,state,fetchImpl:async()=>response});expect(failed.passed).toBe(0);
 }
});
it('continues a large release in bounded batches without claiming untested pages passed',async()=>{
 const large={...state,verification:{...state.verification,paths:['index.html',...Array.from({length:44},(_,i)=>'page'+i+'.html')]}};
 const fetchImpl=vi.fn(async()=>head());const first=await verifyPublicRoutes({baseUrl:'https://engine.example',id,state:large,fetchImpl});expect(first.passed).toBe(40);expect(first.total).toBe(45);expect(first.rows.filter(r=>r.reason==='not-checked')).toHaveLength(5);
 const next=await verifyPublicRoutes({baseUrl:'https://engine.example',id,state:large,fetchImpl,prior:first});expect(next.passed).toBe(45);expect(fetchImpl).toHaveBeenCalledTimes(45)
});
const delay=()=>new Promise(r=>setTimeout(r,0));
it('publication UI blocks an inconclusive backend; with passed checks it performs live route verification after approval',async()=>{
 for(const bad of [true,false]){
  document.body.replaceChildren();document.documentElement.lang='en';let published={published:false,release:null},checks=0,writes=0,live=0;
  const report=bad?{...backend,status:'inconclusive',counts:{passed:1,failed:0,inconclusive:1,notApplicable:0},tests:[{code:'source-contract',status:'passed'},{code:'valid-create',status:'inconclusive',reason:'sample_unavailable'}]}:backend;
  const app={workspace:{snapshot:()=>({id,revision:2,dirty:false,busy:false}),subscribe:()=>()=>{}},operations:{get:async()=>({revision:0,sourceRevision:2,features:{contact:false,booking:false,catalog:false},catalog:[]})},publication:{
   get:async()=>published,check:async(_,input)=>{checks++;return {projectId:id,publicAccess:false,sourceRevision:2,operationsRevision:0,expectedRelease:input.expectedRelease,options:{includeCatalog:false,includeOrders:false,indexable:false},ready:!bad,pages:[{path:'index.html',ok:true,reason:null,metadata:true,viewport:true,metadataAdjusted:false}],issues:bad?['backend_verification_failed']:[],warnings:[],features:{contact:false,booking:false,catalog:false,orders:false},catalogItems:0,catalogPhotos:0,publicHtmlBytes:100,domain:{stage:'unbound',domain:null,activeUrl:null},backendVerification:report}},
   mutate:async()=>{writes++;published=state;return state},url:(_,p)=>'https://engine.example'+p,verifyPublicRelease:async()=>{live++;return {version:1,projectId:id,release,sourceRevision:2,total:2,passed:2,rows:[{path:'index.html',passed:true},{path:'visits.html',passed:true}]}}
  }};
  const view=mountPublication({document,container:document.body,app}),root=document.querySelector('.studio-publication'),button=name=>[...root.querySelectorAll('button')].find(x=>x.textContent===name);
  root.open=true;root.dispatchEvent(new Event('toggle'));await delay();await delay();expect(checks).toBeGreaterThan(0);
  const approve=root.querySelector('input[name=approve-publication]');expect(approve.disabled).toBe(bad);
  if(bad){expect(root.textContent).toContain('Backend verification failed or is inconclusive');expect(button('Publish saved version').disabled).toBe(true);expect(writes).toBe(0)}
  else{approve.checked=true;approve.dispatchEvent(new Event('change'));expect(button('Publish saved version').disabled).toBe(false);button('Publish saved version').click();await delay();await delay();expect(writes).toBe(1);expect(live).toBe(1);expect(root.textContent).toContain('Public routes verified · 2/2')}
  view.dispose()
 }
});
