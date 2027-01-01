// @vitest-environment jsdom
import {describe,it,expect,vi,beforeEach,afterEach} from 'vitest';
import {createProjectLocation} from '../../assets/js/xsus-web/workspace/project-location.mjs';
import {mountUnifiedView} from '../../assets/js/xsus-web/workspace/unified-view.mjs';
import {createPromptDrafts} from '../../assets/js/xsus-web/workspace/prompt-drafts.mjs';
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',foreign='33333333-3333-4333-8333-333333333333';
const url=()=>new URL(window.location.href),tick=()=>new Promise(r=>setTimeout(r,0));
const files={'index.html':'<html><title>Home</title><body>Home</body></html>','about.html':'<html><title>About</title><body>About saved project</body></html>'};
let cleanups=[];
beforeEach(()=>{history.replaceState({custom:true},'','/web.html?v=183#work');sessionStorage.clear()});
afterEach(()=>{for(const fn of cleanups.splice(0))fn();history.replaceState(null,'','/');sessionStorage.clear();vi.restoreAllMocks()});
function fixture({drafts=createPromptDrafts(sessionStorage,'owner'),failed=false,trashed=false}={}){
 document.body.innerHTML='<section id="xsus-ai-workspace"></section>';document.documentElement.lang='en';
 const container=document.querySelector('#xsus-ai-workspace'),navigation=createProjectLocation(document),listeners=new Set();
 const jobs=[{id:a,name:'Project A',language:'en',revision:2,status:trashed?'trashed':'completed'},{id:b,name:'Project B',language:'en',revision:1,status:'completed'}];
 let state={id:null,source:null,revision:0,dirty:false,busy:false};
 const change=p=>{state={...state,...p};listeners.forEach(f=>f(state))};
 const loaded=id=>({id,source:{files,revision:id===a?2:1},revision:id===a?2:1,busy:false,dirty:false});
 const open=vi.fn(async id=>{if(failed)throw Error('Unavailable');change(loaded(id))});
 const workspace={snapshot:()=>state,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)}};
 const app={workspace,list:async()=>structuredClone(jobs),open,generate:async()=>{change(loaded(a));return {id:a}}};
 const view=mountUnifiedView({document,container,app,promptDrafts:drafts,navigation});cleanups.push(()=>view.dispose());
 const find=s=>container.querySelector(s),button=k=>find('[data-copy="'+k+'"]');
 return {view,find,button,open,drafts,change,snapshot:()=>state,navigation};
}
describe('Active project URL recovery',()=>{
 it('changes only the navigation parameters and keeps history state, cache version, and fragment',()=>{
  const n=createProjectLocation(document);n.remember(a,'about.html');
  expect(n.read()).toEqual({id:a,page:'about.html'});expect(url().searchParams.get('v')).toBe('183');expect(url().hash).toBe('#work');expect(history.state).toEqual({custom:true});
  n.remember(b);expect(n.read()).toEqual({id:b,page:null});
  n.remember('invalid','../private.html');expect(n.read()).toEqual({id:b,page:null});
  n.clear();expect(n.read()).toEqual({id:null,page:null});expect(url().searchParams.get('v')).toBe('183');
 });
 it('remembers a successful open and chosen page; a reload reopens exactly the saved project and tab draft',async()=>{
  const f=fixture();await f.view.refresh();const select=f.find('select[data-label-key="Existing project"]');select.value=a;f.button('Open project').click();await tick();
  expect(f.navigation.read().id).toBe(a);
  const page=f.find('.studio-preview-toolbar select');page.value='about.html';page.dispatchEvent(new Event('change'));
  expect(f.navigation.read()).toEqual({id:a,page:'about.html'});
  const prompt=f.find('textarea[data-label-key="Website instructions"]');prompt.value='Unsent private edit';prompt.dispatchEvent(new Event('input',{bubbles:true}));f.view.dispose();
  const g=fixture();await g.view.refresh();expect(g.open).toHaveBeenCalledWith(a,expect.any(Object));expect(g.snapshot().revision).toBe(2);
  expect(g.find('.studio-preview-toolbar select').value).toBe('about.html');
  expect(g.find('.studio-preview-surface iframe').srcdoc).toContain('About saved project');
  expect(g.find('textarea[data-label-key="Website instructions"]').value).toBe('Unsent private edit');
  expect(g.navigation.read()).toEqual({id:a,page:'about.html'});
 });
 it('records generated projects, never follows the old ID after opening another project, and retains independent drafts',async()=>{
  const f=fixture();await f.view.refresh();const prompt=f.find('textarea[data-label-key="Website instructions"]');prompt.value='Generate a site';f.button('Generate').click();await tick();expect(f.navigation.read()).toEqual({id:a,page:'index.html'});
  prompt.value='First project edit';prompt.dispatchEvent(new Event('input',{bubbles:true}));
  const select=f.find('select[data-label-key="Existing project"]');select.value=b;f.button('Open project').click();await tick();expect(f.navigation.read().id).toBe(b);expect(f.drafts.get(a)).toBe('First project edit');expect(prompt.value).toBe('');
 });
 it('refuses inaccessible and trashed project IDs, and falls back when a page no longer exists',async()=>{
  for(const [id,trashed] of [[foreign,false],[a,true]]){
   history.replaceState(null,'','/web.html?project='+id+'&preview=about.html');const f=fixture({trashed});await f.view.refresh();expect(f.open).not.toHaveBeenCalled();expect(f.snapshot().id).toBeNull();expect(f.navigation.read().id).toBeNull();f.view.dispose();
  }
  history.replaceState(null,'','/web.html?project='+a+'&preview=removed.html');const f=fixture();await f.view.refresh();expect(f.snapshot().id).toBe(a);expect(f.find('.studio-preview-toolbar select').value).toBe('index.html');expect(f.navigation.read().page).toBe('index.html');
 });
 it('does not replace the URL if the project load failed',async()=>{
  const f=fixture({failed:true});await f.view.refresh();f.find('select[data-label-key="Existing project"]').value=a;f.button('Open project').click();await tick();expect(f.navigation.read().id).toBeNull();
 });
});
