// @vitest-environment jsdom
import {it,expect,vi} from 'vitest';
import {webcrypto,createHash} from 'node:crypto';
import {mountIntelligentSeo,checkedIntelligentSeo} from '../../assets/js/xsus-web/workspace/intelligent-seo-view.mjs';
import {createWorkspaceController} from '../../assets/js/xsus-web/workspace/workspace-controller.mjs';
import {createWebClient} from '../../assets/js/xsus-web/workspace/browser-client.mjs';
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',hash='a'.repeat(64),tick=()=>new Promise(r=>setTimeout(r,0));
const initial={'index.html':'<html lang="en"><head><title>QA</title></head><body><main><h1>Bicycle workshop</h1><p>Grounded content.</p></main></body></html>','style.css':'body{}'};
const revised={...initial,'index.html':initial['index.html'].replace('<title>QA</title>','<title>Bicycle workshop | QA</title>')};
const signals={title:false,description:true,uniqueTitle:true,uniqueDescription:true,h1:true,viewport:true,language:true,headingOrder:true,imageAlt:true,links:true,reachable:true,content:true};
const state=(revision=1,id=a)=>({id,revision,dirty:false,busy:false,source:{files:revision===1?initial:revised,revision:0}});
function audit(revision=1,id=a){const after=revision===2;return {version:1,projectId:id,sourceRevision:revision,sourceDigest:hash,planDigest:hash,measurement:'local-technical-content-audit',rankingGuaranteed:false,publicationAuthorized:false,publication:{published:false,sourceRevision:null,indexable:null},summary:{pages:1,score:after?100:86,issues:after?0:1,repairablePages:after?0:1},pages:[{path:'index.html',language:'en',title:after?'Bicycle workshop | QA':'QA',description:'Grounded description',titleLength:after?21:2,descriptionLength:20,wordCount:22,internalLinks:1,brokenLinks:0,externalLinks:0,score:after?100:86,signals:{...signals,title:after},issues:after?[]:['title_quality'],topics:['bicycle','workshop'],proposal:after?null:{title:'Bicycle workshop | QA',description:null}}]}}
it('shows verified per-page analysis and approved metadata-only correction with before/after score and localized text',async()=>{
 document.documentElement.lang='en';document.body.innerHTML='<div id="host"></div>';let s=state(),calls=[],listeners=new Set();
 const workspace={snapshot:()=>s,subscribe:fn=>{listeners.add(fn);return()=>listeners.delete(fn)}},intelligence={get:async()=>audit(s.revision),apply:async(id,input)=>{calls.push({id,input});s=state(2);for(const fn of listeners)fn();return s}};
 const root=document.querySelector('#host'),view=mountIntelligentSeo({document,container:root,workspace,intelligence}),details=root.querySelector('details'),button=x=>[...root.querySelectorAll('button')].find(e=>e.textContent===x);details.open=true;details.dispatchEvent(new Event('toggle'));
 try{button('Analyze saved website').click();await tick();expect(root.textContent).toContain('86/100');expect(root.textContent).toContain('Bicycle workshop | QA');expect(root.textContent).toContain('bicycle, workshop');
 const confirm=vi.spyOn(window,'confirm').mockReturnValue(false);
 try{button('Apply selected metadata corrections').click();expect(calls).toHaveLength(0);confirm.mockReturnValue(true);button('Apply selected metadata corrections').click();await tick();await tick();expect(calls[0]).toEqual({id:a,input:{action:'apply',expectedRevision:1,planDigest:hash,paths:['index.html'],approved:true}});expect(root.textContent).toContain('SEO corrections saved and rechecked. 86/100 → 100/100');expect(button('Apply selected metadata corrections').disabled).toBe(true)}finally{confirm.mockRestore()}
 document.documentElement.lang='sq';view.translate();expect(root.textContent).toContain('SEO inteligjente');document.documentElement.lang='fr';view.translate();expect(root.textContent).toContain('SEO intelligent');
 }finally{view.dispose()}
});
it('rejects wrong project, wrong revision, missing pages, fabricated ranking or score and invalid proposal metadata',()=>{
 expect(()=>checkedIntelligentSeo(audit(1,b),state())).toThrow();expect(()=>checkedIntelligentSeo(audit(2),state())).toThrow();expect(()=>checkedIntelligentSeo({...audit(),rankingGuaranteed:true},state())).toThrow();expect(()=>checkedIntelligentSeo({...audit(),summary:{...audit().summary,score:100}},state())).toThrow();expect(()=>checkedIntelligentSeo({...audit(),pages:[]},state())).toThrow();expect(checkedIntelligentSeo(audit(),state()).summary.score).toBe(86);
});
it('workspace installs only the server-verified saved revision after explicit repair and rejects body changes or wrong digest',async()=>{
 Object.defineProperty(globalThis,'crypto',{value:webcrypto,configurable:true});
 let revision=1,files=initial,mode='ok';
 const digest=f=>createHash('sha256').update(JSON.stringify(Object.keys(f).sort().map(p=>[p,f[p]]))).digest('hex');
 const versions={list:async()=>({revision,versions:[]}),get:async()=>({revision,files}),save:async()=>{throw Error('wrong save path')},applyIntelligentSeo:async(id,input)=>{expect(input.expectedRevision).toBe(1);files=mode==='body'?{...revised,'index.html':revised['index.html'].replace('Grounded content.','Changed body')}:revised;revision=2;return {version:1,projectId:a,revision,changedPaths:['index.html'],sourceDigest:mode==='hash'?'0'.repeat(64):digest(files),publicationAuthorized:false}}};
 const request={action:'apply',expectedRevision:1,planDigest:hash,paths:['index.html'],approved:true};
 let w=createWorkspaceController({versions,propose:async()=>({})});await w.open(a);await w.applyIntelligentSeo(request);expect(w.snapshot().revision).toBe(2);expect(w.snapshot().source.files).toEqual(revised);
 for(const bad of ['body','hash']){revision=1;files=initial;mode=bad;w=createWorkspaceController({versions,propose:async()=>({})});await w.open(a);await expect(w.applyIntelligentSeo(request)).rejects.toThrow('Invalid SEO repair response');expect(w.snapshot().revision).toBe(1)}
});
it('client routes the audit and approved repair through authenticated API',async()=>{
 const calls=[],client=createWebClient({baseUrl:'https://example.test',getToken:async()=> 'owner-token',fetchImpl:async(url,options)=>{calls.push({url:String(url),options});return new Response(JSON.stringify(options.method==='POST'?{error:'SEO repair blocked'}:audit()),{status:options.method==='POST'?422:200,headers:{'Content-Type':'application/json'}})}});
 expect((await client.getIntelligentSeo(a)).projectId).toBe(a);expect(calls[0].url).toBe('https://example.test/projects/'+a+'/seo-intelligence');expect(calls[0].options.headers.Authorization).toBe('Bearer owner-token');await expect(client.applyIntelligentSeo(a,{action:'apply'})).rejects.toMatchObject({code:'SEO repair blocked',status:422});
});
