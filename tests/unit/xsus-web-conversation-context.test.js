// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {createWorkspaceController} from '../../assets/js/xsus-web/workspace/workspace-controller.mjs';
import {mountUnifiedView} from '../../assets/js/xsus-web/workspace/unified-view.mjs';
import {createWebClient} from '../../assets/js/xsus-web/workspace/browser-client.mjs';
const source={'index.html':'<html><title>Home</title><body>Original</body></html>','design.css':'body{color:black}'};
const tick=()=>new Promise(r=>setTimeout(r,0));
const focus={kind:'section',path:'index.html',name:'Our story'};
const record=(files,context=focus)=>({files,operations:[{kind:'rename-section',path:'index.html'}],...(context?{focus:context}:{}),contextualEditing:true,reviewRequired:true,executable:false,publicationAuthorized:false});
function setup({failSave=false}={}){
 const histories=new Map([['one',[source]],['two',[source]]]),calls=[];
 const versions={list:async id=>({revision:histories.get(id).length,versions:histories.get(id).map((_,i)=>({revision:i+1}))}),get:async(id,r)=>({revision:r,files:histories.get(id)[r-1]}),save:async(id,files,expected)=>{if(failSave)throw Error('Revision conflict');const rows=histories.get(id);if(rows.length!==expected)throw Error('Revision conflict');rows.push(files);return {revision:rows.length}},restore:async(id,target,expected)=>{const rows=histories.get(id);if(rows.length!==expected)throw Error('Revision conflict');rows.push(rows[target-1]);return {revision:rows.length}}};
 let response;
 const workspace=createWorkspaceController({versions,propose:async input=>{calls.push(input);return response}});
 return {workspace,calls,histories,setResponse:r=>response=r};
}
describe('Conversational focus is accepted, validated and reset',()=>{
 it('passes focus only after successful acceptance, rejects without changing context, clears on project switch',async()=>{
  const f=setup(),w=f.workspace;await w.open('one');
  const first={...source,'index.html':'<html><title>Home</title><body>Our story</body></html>'};f.setResponse(record(first));
  await w.prepare('Rename section About to Our story');
  expect(f.calls[0].focus).toBeUndefined();expect(w.snapshot().focus).toBeNull();expect(w.snapshot().proposal.focus).toEqual(focus);
  await w.acceptAndSave(w.snapshot().proposal.baseRevision);expect(w.snapshot().focus).toEqual(focus);expect(w.snapshot().revision).toBe(2);
  const next={...first,'index.html':'<html><title>Home</title><body>Our story, revised</body></html>'};f.setResponse(record(next,{kind:'card',path:'index.html',name:'New card'}));
  await w.prepare('Change its text to revised');expect(f.calls[1].focus).toEqual(focus);
  w.reject();expect(w.snapshot().focus).toEqual(focus);expect(w.snapshot().revision).toBe(2);
  await w.open('two');expect(w.snapshot().focus).toBeNull();expect(w.snapshot().revision).toBe(1);
 });
 it('clears context on manual edit, explicit global acceptance, restore and manual reset',async()=>{
  const f=setup(),w=f.workspace;await w.open('one');f.setResponse(record({...source,'index.html':'<html><title>Home</title><body>Our story</body></html>'}));await w.prepare('Rename section About to Our story');await w.acceptAndSave(w.snapshot().proposal.baseRevision);
  w.clearFocus();expect(w.snapshot().focus).toBeNull();
  f.setResponse(record({...source,'index.html':'<html><title>Home</title><body>Another story</body></html>'}));await w.prepare('Rename section About to Our story');await w.acceptAndSave(w.snapshot().proposal.baseRevision);
  await w.restoreSavedVersion(1);expect(w.snapshot().focus).toBeNull();
  f.setResponse(record({...source,'index.html':'<html><title>Home</title><body>Third story</body></html>'}));await w.prepare('Rename section About to Our story');await w.acceptAndSave(w.snapshot().proposal.baseRevision);expect(w.snapshot().focus).toEqual(focus);
  w.edit('update','index.html','manual',w.snapshot().source.revision);expect(w.snapshot().focus).toBeNull();
 });
 it('never promotes an unaccepted or failed save focus and rejects malformed response',async()=>{
  const f=setup({failSave:true}),w=f.workspace;await w.open('one');f.setResponse(record({...source,'index.html':'changed'}));await w.prepare('Rename section About to Our story');await expect(w.acceptAndSave(w.snapshot().proposal.baseRevision)).rejects.toThrow('Revision conflict');expect(w.snapshot().focus).toBeNull();
  w.reject();f.setResponse(record({...source,'index.html':'changed'}, {...focus,path:'missing.html'}));await expect(w.prepare('Rename section About to Our story')).rejects.toThrow('Invalid proposal context');expect(w.snapshot().focus).toBeNull();
 });
 it('UI displays reviewed scoped operations, shows last saved focus, and allows clearing it',async()=>{
  document.body.innerHTML='<section id="xsus-ai-workspace"></section>';document.documentElement.lang='en';
  const f=setup(),w=f.workspace,container=document.querySelector('#xsus-ai-workspace'),view=mountUnifiedView({document,container,app:{workspace:w,list:async()=>[]}});
  const button=label=>[...container.querySelectorAll('button')].find(x=>x.textContent===label);
  await w.open('one');const candidate={...source,'index.html':'<html><title>Home</title><body>Our story</body></html>'};
  f.setResponse({...record(candidate),operations:[{kind:'section-style',path:'index.html'},{kind:'add-card',path:'index.html'}]});
  container.querySelector('textarea').value='Make it more elegant';button('Propose changes').click();await tick();
  expect(container.querySelector('.studio-edit-context').hidden).toBe(true);
  expect(container.querySelector('.studio-proposal-review pre').textContent).toContain('Change section design: index.html');
  expect(container.querySelector('.studio-proposal-review pre').textContent).toContain('Add content card: index.html');
  button('Accept proposal').click();await tick();expect(container.querySelector('.studio-edit-context').hidden).toBe(false);expect(container.querySelector('.studio-edit-context').textContent).toContain('Our story');
  button('Clear context').click();expect(container.querySelector('.studio-edit-context').hidden).toBe(true);expect(w.snapshot().focus).toBeNull();view.dispose()
 });
 it('authenticated request includes only the selected focus on the same revision',async()=>{
  let body;const client=createWebClient({baseUrl:'https://example.test',getToken:async()=> 'token',fetchImpl:async(_,init)=>{body=JSON.parse(init.body);return new Response('{}',{headers:{'Content-Type':'application/json'}})}});
  await client.proposeVersion('11111111-1111-4111-8111-111111111111',{name:'Site',prompt:'Change its text to X',files:source,expectedRevision:2,focus});
  expect(body.focus).toEqual(focus);expect(body.expectedRevision).toBe(2);expect(body.executionAllowed).toBe(false);
 });
});
import {projectPreferences} from '../../assets/js/xsus-web/workspace/project-preferences.mjs';
it('device-local context is keyed by owner, project and exact version; opening validates the heading in the saved source',async()=>{
 const store=new Map(),storage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
 const p=projectPreferences(storage,'owner'),other=projectPreferences(storage,'other');
 p.remember('one',{name:'Site',language:'en'});p.rememberFocus('one',2,focus);p.remember('one',{name:'Site',language:'en'});
 expect(p.focusFor('one',2)).toEqual(focus);expect(p.focusFor('one',1)).toBeNull();expect(p.focusFor('two',2)).toBeNull();expect(other.focusFor('one',2)).toBeNull();
 const f=setup(),w=f.workspace;await w.open('one');f.setResponse(record({...source,'index.html':'<html><title>Home</title><body><main><section><h2>Our story</h2><p>Old</p></section></main></body></html>'}));
 await w.prepare('Rename section About to Our story');await w.acceptAndSave(w.snapshot().proposal.baseRevision);
 await w.open('one');expect(w.snapshot().focus).toBeNull();w.restoreFocus(p.focusFor('one',2),2);expect(w.snapshot().focus).toEqual(focus);
 w.clearFocus();w.restoreFocus({...focus,name:'Missing'},2);expect(w.snapshot().focus).toBeNull();w.restoreFocus(focus,1);expect(w.snapshot().focus).toBeNull();p.rememberFocus('one',2,null);expect(p.focusFor('one',2)).toBeNull()
});
it('recognizes page-focused proposals, preserves scope after restore and displays new structural operation labels',async()=>{
 document.documentElement.lang='en';document.body.innerHTML='<section id="workspace"></section>';
 const f=setup(),w=f.workspace,container=document.querySelector('#workspace'),v=mountUnifiedView({document,container,app:{workspace:w,list:async()=>[]}});
 await w.open('one');
 const pageFocus={kind:'page',path:'visits.html',name:'Visits'};
 const candidate={...source,'visits.html':'<!doctype html><html lang="en"><title>Visits</title><body><main><h1>Visits</h1><section><h2>Info</h2><p>Details</p></section></main></body></html>'};
 f.setResponse({...record(candidate,pageFocus),operations:[{kind:'add-page',path:'visits.html'},{kind:'link-button',path:'index.html'},{kind:'move-page',path:'visits.html'},{kind:'page-style',path:'visits.html'}]});
 await w.prepare('Add page Visits');expect(w.snapshot().focus).toBeNull();expect(w.snapshot().proposal.focus).toEqual(pageFocus);
 expect(container.querySelector('.studio-proposal-review pre').textContent).toContain('Change button destination: index.html');
 await w.acceptAndSave(w.snapshot().proposal.baseRevision);expect(container.querySelector('.studio-edit-context').textContent).toContain('Page · Visits');expect(container.querySelector('.studio-preview-toolbar select').value).toBe('visits.html');
 await w.open('one');w.restoreFocus(pageFocus,2);expect(w.snapshot().focus).toEqual(pageFocus);
 f.setResponse({...record({...candidate,'visits.html':candidate['visits.html'].replace('Details','New details')},pageFocus),operations:[{kind:'text',path:'visits.html'}]});
 await w.prepare('Change its text to New details');expect(f.calls.at(-1).focus).toEqual(pageFocus);w.reject();
 w.clearFocus();w.restoreFocus({...pageFocus,name:'Missing'},2);expect(w.snapshot().focus).toBeNull();v.dispose();
});
it('reviews a smart button before saving, rejects unrelated file changes, and recognizes localized operation labels',async()=>{
 document.documentElement.lang='sq';document.body.innerHTML='<section id="workspace"></section>';
 const f=setup(),w=f.workspace,container=document.querySelector('#workspace'),v=mountUnifiedView({document,container,app:{workspace:w,list:async()=>[]}});
 await w.open('one');
 const pageFocus={kind:'page',path:'index.html',name:'Home'},candidate={...source,'index.html':'<html><title>Home</title><body><main><h1>Home</h1><a href="index.html" class="xs-smart-button">Rezervo tani</a></main></body></html>','design.css':source['design.css']+'\n.xs-smart-button{min-height:44px}'};
 const response={...record(candidate,pageFocus),operations:[{kind:'add-button',path:'index.html'}]};
 f.setResponse({...response,files:{...candidate,'extra.html':'<html><body>Unrelated</body></html>'}});await expect(w.prepare('Shto butonin')).rejects.toThrow('Invalid smart button proposal');
 f.setResponse(response);await w.prepare('Shto butonin');expect(w.snapshot().revision).toBe(1);expect(w.snapshot().source.files).toEqual(source);expect(w.snapshot().proposal.operations).toEqual(response.operations);
 expect(container.querySelector('.studio-proposal-review pre').textContent).toContain('Shto buton navigimi: index.html');
 w.reject();expect(w.snapshot().source.files).toEqual(source);await w.prepare('Shto butonin');await w.acceptAndSave(w.snapshot().proposal.baseRevision);expect(w.snapshot().source.files).toEqual(candidate);expect(w.snapshot().revision).toBe(2);v.dispose();
});
it('reviews global menu changes and rejects modifications outside headers',async()=>{
 document.documentElement.lang='sq';document.body.innerHTML='<section id="workspace"></section>';
 const f=setup(),w=f.workspace,container=document.querySelector('#workspace'),v=mountUnifiedView({document,container,app:{workspace:w,list:async()=>[]}});
 await w.open('one');
 const original={...source,'index.html':'<html><title>Home</title><body><header><nav><a href="index.html">Home</a></nav></header><main><h1>Home</h1></main></body></html>'};
 w.edit('update','index.html',original['index.html'],w.snapshot().source.revision);await w.save();
 const candidate={...original,'index.html':original['index.html'].replace('<nav>','<nav class="xs-professional-nav">'),'design.css':original['design.css']+'\n.xs-professional-nav {min-width:0}'};
 const response={...record(candidate,null),operations:[{kind:'menu-compact'}]};
 f.setResponse({...response,files:{...candidate,'index.html':candidate['index.html'].replace('<h1>Home</h1>','<h1>Unauthorized</h1>')}});await expect(w.prepare('Përdor menunë kompakte')).rejects.toThrow('Invalid professional menu proposal');
 f.setResponse(response);await w.prepare('Përdor menunë kompakte');expect(w.snapshot().source.files).toEqual(original);expect(w.snapshot().proposal.operations).toEqual(response.operations);expect(container.querySelector('.studio-proposal-review pre').textContent).toContain('Ndrysho kompozimin e menusë');
 w.reject();expect(w.snapshot().source.files).toEqual(original);await w.prepare('Përdor menunë kompakte');await w.acceptAndSave(w.snapshot().proposal.baseRevision);expect(w.snapshot().source.files).toEqual(candidate);v.dispose();
});
