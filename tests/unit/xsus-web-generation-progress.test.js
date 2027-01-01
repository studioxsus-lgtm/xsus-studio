// @vitest-environment jsdom
import {describe,it,expect,vi} from 'vitest';
import {mountGenerationProgress} from '../../assets/js/xsus-web/workspace/generation-progress.mjs';
import {createUnifiedWorkspace} from '../../assets/js/xsus-web/workspace/unified-workspace.mjs';
import {mountUnifiedView} from '../../assets/js/xsus-web/workspace/unified-view.mjs';
const id='11111111-1111-4111-8111-111111111111';
const files={'index.html':'<!doctype html><html lang="en"><head><title>QA</title></head><body><main><h1>QA</h1></main></body></html>'};
const deferred=()=>{let resolve,reject;const promise=new Promise((a,b)=>{resolve=a;reject=b});return{promise,resolve,reject}};
const reply=(body,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json'}});
const input={name:'QA',prompt:'Create a website',language:'en'};
describe('Observable website generation lifecycle',()=>{
 it('does not claim server completion before the verified completed job or draft completion before loaded saved source',async()=>{
  const server=deferred(),source=deferred(),events=[];
  const app=createUnifiedWorkspace({baseUrl:'https://example.test',getToken:async()=> 'test',fetchImpl:async(url,init)=>{
   if(url.pathname==='/projects'&&init.method==='POST')return server.promise;
   if(url.pathname.endsWith('/versions'))return reply({revision:1});
   if(url.pathname.endsWith('/versions/1'))return source.promise;
   throw Error(url.pathname);
  }});
  const pending=app.generate(input,{onProgress:s=>events.push(s)});expect(events).toEqual(['server']);server.resolve(reply({job:{id,status:'completed'}},201));
  await vi.waitFor(()=>expect(events).toEqual(['server','load']));expect(app.workspace.snapshot().id).toBeNull();
  source.resolve(reply({revision:1,files}));const saved=await pending;expect(saved.id).toBe(id);expect(saved.revision).toBe(1);expect(events).toEqual(['server','load','studio']);
 });
 it('does not emit later stages on rejection or a stale session',async()=>{
  const server=deferred(),events=[];const app=createUnifiedWorkspace({baseUrl:'https://example.test',getToken:async()=> 'test',fetchImpl:async()=>server.promise});
  const pending=app.generate(input,{onProgress:s=>events.push(s)});const rejected=expect(pending).rejects.toThrow('Session changed');app.reset();server.resolve(reply({job:{id,status:'completed'}},201));await rejected;expect(events).toEqual(['server']);
  const refused=createUnifiedWorkspace({baseUrl:'https://example.test',getToken:async()=> 'test',fetchImpl:async()=>reply({error:'Clarification required',questions:['Which pages?']},422)});const seen=[];await expect(refused.generate(input,{onProgress:s=>seen.push(s)})).rejects.toMatchObject({code:'Clarification required'});expect(seen).toEqual(['server']);
 });
 it('keeps waiting steps truthful, localizes the current stage and honours cleanup',()=>{
  document.documentElement.lang='sq';const v=mountGenerationProgress({document});document.body.append(v.root);expect(v.root.hidden).toBe(true);v.begin();expect(v.root.hidden).toBe(false);expect(v.root.dataset.stage).toBe('server');expect([...v.root.querySelectorAll('li')].map(e=>e.dataset.state)).toEqual(['active','waiting','waiting']);
  v.advance('load');expect(v.root.querySelector('[aria-current=step]').textContent).toContain('Ngarkimi');v.advance('server');expect(v.root.dataset.stage).toBe('load');document.documentElement.lang='fr';v.translate();expect(v.root.querySelector('[role=status]').textContent).toContain('Le serveur a terminé');v.advance('studio');expect([...v.root.querySelectorAll('li')].map(e=>e.dataset.state)).toEqual(['complete','complete','active']);expect(v.root.textContent).not.toContain('%');v.finish();expect(v.root.hidden).toBe(true);v.dispose();expect(v.root.isConnected).toBe(false);
 });
 it('shows progress only for generation, ends it on failure, and leaves the instructions intact',async()=>{
  document.body.innerHTML='<select id="language"><option>en</option></select><section id="xsus-ai-workspace"></section>';document.documentElement.lang='en';const listeners=new Set(),pending=deferred();let progress;
  const state={id:null,source:null,busy:false,dirty:false};const workspace={snapshot:()=>state,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)}};
  const app={workspace,list:async()=>[],generate:async(_input,options)=>{progress=options.onProgress;return pending.promise}};
  const container=document.querySelector('#xsus-ai-workspace'),view=mountUnifiedView({document,container,app}),card=container.querySelector('.studio-generation-progress'),prompt=container.querySelector('textarea');expect(card.hidden).toBe(true);prompt.value='Create a restaurant website';container.querySelector('[data-copy=Generate]').click();await vi.waitFor(()=>expect(card.dataset.stage).toBe('server'));progress('load');expect(card.dataset.stage).toBe('load');pending.reject(Object.assign(Error('failed'),{code:'Generation timeout'}));await vi.waitFor(()=>expect(card.hidden).toBe(true));expect(prompt.value).toBe('Create a restaurant website');expect(container.querySelector('.studio-action-status').textContent).toContain('timed out');view.dispose();
 });
});
