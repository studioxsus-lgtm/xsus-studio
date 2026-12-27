// @vitest-environment jsdom
import {describe,it,expect,vi} from 'vitest';
import {mountUnifiedView} from '../../assets/js/xsus-web/workspace/unified-view.mjs';
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',tick=()=>new Promise(r=>setTimeout(r,0)),files={'index.html':'<html><title>QA</title><body>QA</body></html>'};
function fixture(){
 document.documentElement.lang='sq';document.body.innerHTML='<section id="xsus-ai-workspace"></section>';
 const container=document.querySelector('#xsus-ai-workspace'),calls=[],listeners=new Set();
 const jobs=[{id:a,name:'QA A',language:'sq',revision:2,status:'completed'},{id:b,name:'QA B',language:'en',revision:2,status:'completed'}];
 let state={id:null,source:null,revision:0,dirty:false,busy:false};
 const notify=()=>listeners.forEach(fn=>fn(state));
 const workspace={snapshot:()=>state,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)}};
 const app={workspace,list:async()=>structuredClone(jobs),open:async id=>{state={id,source:{revision:1,files},revision:1,dirty:false,busy:false};notify()},manageProject:async(id,input)=>{
  calls.push({id,input});const job=jobs.find(j=>j.id===id);job.revision++;
  if(input.action==='save'){job.name=input.name;job.language=input.language}
  if(input.action==='trash'){job.status='trashed';if(state.id===id){state={id:null,source:null,revision:0,dirty:false,busy:false};notify()}}
  if(input.action==='restore')job.status='completed';return structuredClone(job)
 }};
 const view=mountUnifiedView({document,container,app});const button=copy=>container.querySelector('[data-copy="'+copy+'"]');
 const project=()=>container.querySelector('.studio-project-options>select'),trash=()=>container.querySelector('.studio-project-trash select');
 return {view,container,button,project,trash,jobs,calls,snapshot:()=>state,change(p){state={...state,...p};notify()}};
}
describe('XSUS Web my projects',()=>{
 it('saves current project metadata, confirms exact deletion, clears current workspace and restores the project',async()=>{
  const f=fixture();await f.view.refresh();expect(f.container.querySelector('.studio-project-options>summary').textContent).toBe('Projektet e mia');
  expect(f.project().options.length).toBe(2);f.project().value=a;f.button('Open project').click();await tick();
  const name=f.container.querySelector('.studio-prompt-settings input');name.value='QA A saved';name.dispatchEvent(new Event('input'));
  f.button('Save current project').click();await tick();expect(f.calls[0]).toEqual({id:a,input:{action:'save',expectedRevision:2,name:'QA A saved',language:'sq',sourceRevision:1}});
  expect(f.project().selectedOptions[0].textContent).toBe('QA A saved');
  const confirm=vi.spyOn(window,'confirm').mockReturnValue(false);
  f.button('Move project to trash').click();expect(f.calls.length).toBe(1);expect(confirm.mock.calls[0][0]).toContain('QA A saved');
  confirm.mockReturnValue(true);f.button('Move project to trash').click();await tick();
  expect(f.calls[1]).toEqual({id:a,input:{action:'trash',expectedRevision:3,approved:true}});
  expect([...f.project().options].map(o=>o.value)).toEqual([b]);expect(f.trash().value).toBe(a);
  expect(f.container.querySelector('.studio-v2').classList.contains('studio-has-source')).toBe(false);
  f.button('Restore project').click();await tick();expect(f.calls[2]).toEqual({id:a,input:{action:'restore',expectedRevision:4,approved:true}});expect([...f.project().options].map(o=>o.value)).toEqual([a,b]);
  confirm.mockRestore();f.view.dispose()
 });
 it('does not delete or save from a dirty workspace and never targets the current project instead of the selected project',async()=>{
  const f=fixture();await f.view.refresh();f.project().value=a;f.button('Open project').click();await tick();f.change({dirty:true});
  expect(f.button('Save current project').disabled).toBe(true);expect(f.button('Move project to trash').disabled).toBe(true);expect(f.calls.length).toBe(0);
  f.change({dirty:false});f.project().value=b;f.project().dispatchEvent(new Event('change'));
  const confirm=vi.spyOn(window,'confirm').mockReturnValue(true);f.button('Move project to trash').click();await tick();
  expect(f.calls[0].id).toBe(b);expect(f.jobs[0].status).toBe('completed');expect(f.container.querySelector('.studio-v2').classList.contains('studio-has-source')).toBe(true);
  confirm.mockRestore();f.view.dispose()
 });
});
it('keeps a single collapsed project manager between generation and the editor on empty and open projects',async()=>{
 const f=fixture();await f.view.refresh();const root=f.container.querySelector('.studio-v2'),panels=()=>[...root.querySelectorAll(':scope > .studio-panel')].map(e=>[...e.classList].find(c=>['studio-intelligence','studio-projects','studio-editor'].includes(c)));
 expect(panels()).toEqual(['studio-intelligence','studio-projects','studio-editor']);
 expect(root.querySelectorAll('.studio-project-options')).toHaveLength(1);
 const manager=root.querySelector('.studio-project-options');expect(manager.open).toBe(false);manager.open=true;f.project().value=a;f.button('Open project').click();await tick();
 expect(root.classList.contains('studio-has-source')).toBe(true);expect(panels()).toEqual(['studio-intelligence','studio-projects','studio-editor']);
 expect(root.querySelectorAll('.studio-project-options')).toHaveLength(1);expect(manager.open).toBe(true);
 expect(f.button('Save current project').disabled).toBe(false);f.view.dispose()
});

it('updates the project label after the portal changes document language, even if its change event fired first',async()=>{
 const f=fixture();await f.view.refresh();const summary=f.container.querySelector('.studio-project-options>summary');
 expect(summary.textContent).toBe('Projektet e mia');document.documentElement.lang='fr';await tick();expect(summary.textContent).toBe('Mes projets');
 document.documentElement.lang='en';await tick();expect(summary.textContent).toBe('My projects');
 document.documentElement.lang='sq';await tick();expect(summary.textContent).toBe('Projektet e mia');f.view.dispose()
});

it('opens an exact owned project from XSUS Domain, never loads an unknown or trashed project',async()=>{
 for(const [id,expected] of [[b,b],['33333333-3333-4333-8333-333333333333',null],[a,null]]){
  history.replaceState(null,'','/web.html?project='+id);const f=fixture();try{if(id===a)f.jobs[0].status='trashed';await f.view.refresh();await tick();expect(f.snapshot().id).toBe(expected);if(expected)expect(f.project().value).toBe(expected);else expect(f.container.textContent).toContain('Projekti i lidhur nuk është i disponueshëm.')}finally{f.view.dispose();history.replaceState(null,'','/')}
 }
});
