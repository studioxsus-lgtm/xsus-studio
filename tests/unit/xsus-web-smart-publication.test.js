// @vitest-environment jsdom
import {it,expect,vi} from 'vitest';import {webcrypto} from 'node:crypto';
import {mountPublication} from '../../assets/js/xsus-web/workspace/publication-view.mjs';
import {sourceDigest} from '../../assets/js/xsus-web/workspace/self-repair-cycle-view.mjs';
const id='11111111-1111-4111-8111-111111111111',intent='22222222-2222-4222-8222-222222222222',receipt='33333333-3333-4333-8333-333333333333',release='44444444-4444-4444-8444-444444444444',tick=()=>new Promise(r=>setTimeout(r,0)),options=i=>({includeCatalog:i.includeCatalog,includeOrders:i.includeOrders,indexable:i.indexable});
async function fixture({failed=false,loseResponse=false,staleDomain=false,wrongReceipt=false}={}){
 vi.stubGlobal('crypto',webcrypto);document.documentElement.lang='en';document.body.innerHTML='<div id="container"></div>';
 HTMLDialogElement.prototype.showModal=function(){this.open=true};HTMLDialogElement.prototype.close=function(){this.open=false};
 const container=document.querySelector('#container'),files={'index.html':'<!doctype html><html><body><main><h1>QA</h1></main></body></html>'},digest=await sourceDigest(files,webcrypto);
 let project={id,revision:1,source:{files},dirty:false,busy:false},state={published:false,release:null},checks=[],previews=[],mutations=[],verified=[],listeners=new Set();
 const backend={version:1,projectId:id,sourceRevision:1,mode:'isolated-saved-source',productionDataChanged:false,externalRequests:false,collections:0,status:'not_applicable',counts:{passed:0,failed:0,inconclusive:0,notApplicable:1},tests:[{code:'source-contract',status:'not_applicable',reason:'not_applicable'}]};
 const app={workspace:{snapshot:()=>project,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)}},operations:{get:async()=>({revision:7,sourceRevision:project.revision,features:{contact:true,booking:false,catalog:true},catalog:[{name:'QA item'}],capacity:null})},publication:{
  get:async()=>state,url:(_,path)=>'https://example.test'+path,
  check:async(_,q)=>{checks.push(q);const fail=q.smartPublish&&failed;return {projectId:id,publicAccess:false,sourceRevision:q.sourceRevision,operationsRevision:q.operationsRevision,expectedRelease:q.expectedRelease,options:options(q),ready:!fail,pages:[{path:'index.html',ok:!fail,reason:fail?'missing_link':null,metadata:!fail,viewport:!fail,metadataAdjusted:false}],issues:fail?['page_validation_failed']:[],warnings:[],features:{contact:true,booking:false,catalog:q.includeCatalog,orders:q.includeOrders},catalogItems:q.includeCatalog?1:0,catalogPhotos:0,publicHtmlBytes:fail?null:1000,domain:q.smartPublish&&staleDomain?{stage:'active',domain:'example.test',activeUrl:'https://example.test/'}:{stage:'unbound',domain:null,activeUrl:null},...(!fail?{backendVerification:backend}:{}),...(q.smartPublish&&!fail?{smartPublication:{version:1,id:intent,projectId:id,sourceRevision:q.sourceRevision,operationsRevision:q.operationsRevision,expectedRelease:q.expectedRelease,options:options(q),paths:['index.html'],sourceDigest:digest,expiresAt:Date.now()+600000}}:{})}},
  qualityPreview:async(_,q)=>{previews.push(q);return {projectId:id,publicAccess:false,submissionsEnabled:false,sourceRevision:q.sourceRevision,operationsRevision:q.operationsRevision,expectedRelease:q.expectedRelease,options:options(q),smartPublicationId:q.smartPublicationId,smartPreviewReceipt:wrongReceipt?'invalid':receipt,pages:q.paths.map(path=>({path,html:'<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="form-action \'none\'"></head><body>Real QA</body></html>'}))}},
  mutate:async(_,q)=>{mutations.push(q);if(q.action==='unpublish'){state={published:false,release};return state}state={published:true,release,sourceRevision:q.sourceRevision,operationsRevision:q.operationsRevision,path:'/sites/'+id+'/index.html',features:{contact:true,catalog:q.includeCatalog,orders:q.includeOrders},indexable:q.indexable,verification:{version:1,projectId:id,release,sourceRevision:q.sourceRevision,operationsRevision:q.operationsRevision,options:options(q),paths:['index.html'],sourceDigest:digest,backend:{status:'not_applicable',collections:0,counts:backend.counts},verifiedAt:new Date().toISOString(),smartPublishing:{version:1,intentId:q.smartPublicationId,sourceDigest:digest,renderedPages:1,proof:'server-preflight-and-preview'}}};if(loseResponse)throw Error('Response lost');return state},
  verifyPublicRelease:async(_,s)=>{verified.push(s.release);return {projectId:id,release:s.release,sourceRevision:s.sourceRevision,total:1,passed:1,rows:[{path:'index.html',passed:true}]}},preview:async()=>{throw Error('not used')}
 }};
 const view=mountPublication({document,container,app}),root=container.querySelector('details'),button=t=>[...root.querySelectorAll('button')].find(x=>x.textContent===t);
 root.open=true;root.dispatchEvent(new Event('toggle'));await tick();await tick();
 return {root,button,checks,previews,mutations,verified,close(){view.dispose();vi.unstubAllGlobals()},change(change){project={...project,...change};for(const fn of listeners)fn(project)}}
}
async function browserResults(f,fail=false){
 for(const width of [390,768,1280]){
  const frame=document.querySelector('.xsus-quality-audit iframe');expect(frame?.style.width).toBe(width+'px');window.dispatchEvent(new MessageEvent('message',{source:frame.contentWindow,origin:'null',data:{type:'xsus-layout-v1',qualityVersion:1,ready:true,width,scrollWidth:fail&&width===390?600:width,errors:0,images:0,brokenImages:0,pendingImages:0,fields:0,unlabelledFields:0,controls:1,smallControls:0,mainCount:1,headingCount:1}}));await new Promise(r=>setTimeout(r,340));expect(f.mutations.length).toBeLessThanOrEqual(1)
 }
 await tick();await tick()
}
async function start(f){const b=f.button('Check and publish saved version');expect(b.disabled).toBe(false);b.click();for(let i=0;i<20&&!document.querySelector('.xsus-quality-audit iframe')&&!f.root.textContent.includes('Smart publishing stopped');i++)await new Promise(r=>setTimeout(r,15))}
it('one explicit click performs fresh server check, measures all devices, publishes once and verifies actual release without manual checkbox',async()=>{
 const f=await fixture();try{await start(f);expect(f.mutations).toHaveLength(0);expect(f.checks.at(-1).smartPublish).toBe(true);expect(f.previews.at(-1).smartPublicationId).toBe(intent);await browserResults(f);expect(f.mutations).toHaveLength(1);expect(f.mutations[0]).toMatchObject({action:'smart-publish',approved:true,includeCatalog:false,includeOrders:false,indexable:false,smartPublicationId:intent,smartPreviewReceipt:receipt});expect(f.verified).toEqual([release]);expect(f.root.textContent).toContain('Smart publishing completed. Public routes verified.');f.button('Unpublish website').click();await tick();await tick();expect(f.root.textContent).toContain('Not published');expect(f.root.textContent).not.toContain('Smart publishing completed. Public routes verified.')}finally{f.close()}
});
it('failed checks, cancellation, stale domain and forged ticket do not publish',async()=>{
 for(const mode of ['failed','staleDomain','wrongReceipt','cancel','browserFail','dirty']){
  const f=await fixture({[mode]:true});try{await start(f);
   if(mode==='cancel'){document.querySelector('.xsus-quality-audit button').click();await tick()}
   if(mode==='browserFail')await browserResults(f,true);
   if(mode==='dirty'){f.change({dirty:true});await tick()}
   expect(f.mutations).toHaveLength(0);expect(f.root.textContent).toContain('Not published');
  }finally{f.close()}
 }
});
it('lost response reconciles the exact persisted intent without a duplicate publish',async()=>{
 const f=await fixture({loseResponse:true});try{await start(f);await browserResults(f);expect(f.mutations).toHaveLength(1);expect(f.verified).toEqual([release]);expect(f.root.textContent).toContain('Smart publishing completed. Public routes verified.')}finally{f.close()}
});
