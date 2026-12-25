// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {createWorkspaceController} from '../../assets/js/xsus-web/workspace/workspace-controller.mjs';
import {createUnifiedWorkspace} from '../../assets/js/xsus-web/workspace/unified-workspace.mjs';
import {checkedProjectMemory} from '../../assets/js/xsus-web/workspace/project-memory.mjs';
import {mountUnifiedView} from '../../assets/js/xsus-web/workspace/unified-view.mjs';
const id='11111111-1111-4111-8111-111111111111',receipt='22222222-2222-4222-8222-222222222222';
const files={'index.html':'<html lang="en"><title>Home</title><body><main><h1>Home</h1></main></body></html>','visits.html':'<html lang="en"><title>Visits</title><body><main><h1>Visits</h1><section><h2>Info</h2><p>Details.</p></section></main></body></html>','design.css':'body{color:black}'};
const focus={kind:'page',path:'visits.html',name:'Visits'};
const makeMemory=(revision,context=focus)=>({version:1,projectId:id,revision,focusManaged:true,focus:context,lastChange:{kind:'targeted-edit',operations:[{kind:'add-page',path:'visits.html'}],changedPaths:['visits.html'],restoredFrom:null},origin:{language:'en',required:['booking'],excluded:['contact'],informationalOnly:[],conditions:['booking'],declaredPages:['Home','Visits'],declaredCount:2},analysis:{pageCount:2,sectionCount:1,cardCount:0,linkCount:2,issueCount:0,pages:[{path:'index.html',title:'Home',sectionCount:0,cardCount:0,linkCount:1,sections:[],cards:[],valid:true},{path:'visits.html',title:'Visits',sectionCount:1,cardCount:0,linkCount:1,sections:['Info'],cards:[],valid:true}],features:{contact:false,booking:true,catalog:false},community:{events:false,support:false},ordersAllowed:true,excluded:['contact'],valid:true,truncated:false},publicAccess:false});
const edited={...files,'visits.html':files['visits.html'].replace('Details.','New details.')};
const draft={files:edited,operations:[{kind:'text',path:'visits.html'}],focus,proposalId:receipt,contextualEditing:true,reviewRequired:true,executable:false,publicationAuthorized:false,baseRevision:1,mode:'targeted-edit'};
describe('server project memory',()=>{
 it('fresh workspace restores server focus, refuses stale local preferences and clears on server',async()=>{
  let rev=1,ctx=makeMemory(1),calls=[];
  const versions={list:async()=>({revision:rev}),get:async()=>({revision:rev,files,memory:ctx}),save:async()=>{},clearFocus:async(project,expected)=>{calls.push([project,expected]);ctx=makeMemory(rev,null);return {revision:rev,memory:ctx}}};
  const first=createWorkspaceController({versions,propose:async()=>draft});await first.open(id);
  expect(first.snapshot().focus).toEqual(focus);expect(first.snapshot().memory.analysis.pageCount).toBe(2);
  first.restoreFocus({kind:'page',path:'index.html',name:'Home'},1);expect(first.snapshot().focus).toEqual(focus);
  await first.clearFocus();expect(calls).toEqual([[id,1]]);expect(first.snapshot().focus).toBeNull();
  const second=createWorkspaceController({versions,propose:async()=>draft});await second.open(id);expect(second.snapshot().focus).toBeNull();
  second.restoreFocus(focus,1);expect(second.snapshot().focus).toBeNull();
 });
 it('uses server-issued receipt on accept and explicit version-bound focus, does not update saved memory before approval',async()=>{
  let rev=1,stored=files,ctx=makeMemory(1),calls=[];
  const reply=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json'}});
  const app=createUnifiedWorkspace({baseUrl:'https://example.test',getToken:async()=> 'test',fetchImpl:async(url,init)=>{
   const path=url.pathname,body=init.body?JSON.parse(init.body):null;calls.push({path,body});
   if(path.endsWith('/versions')&&init.method==='GET')return reply({revision:rev});
   if(path.endsWith('/versions/'+rev))return reply({revision:rev,files:stored,memory:ctx});
   if(path.endsWith('/regenerate'))return reply({...draft,baseRevision:rev});
   if(path.endsWith('/versions')&&init.method==='POST'){expect(body.proposalId).toBe(receipt);stored=body.files;rev++;ctx=makeMemory(rev);return reply({revision:rev,memory:ctx},201)}
   throw Error(path);
  }});
  await app.open(id,{name:'QA',language:'en'});await app.workspace.prepare('Change its text to New details.');
  expect(calls.at(-1).body.focus).toEqual(focus);expect(app.workspace.snapshot().revision).toBe(1);expect(app.workspace.snapshot().source.files).toEqual(files);
  expect(app.workspace.snapshot().proposal.proposalId).toBe(receipt);
  await app.workspace.acceptAndSave(app.workspace.snapshot().proposal.baseRevision);expect(app.workspace.snapshot().revision).toBe(2);expect(app.workspace.snapshot().memory.revision).toBe(2);expect(app.workspace.snapshot().source.files).toEqual(edited);
 });
 it('memory is checked against project ID, revision and existing paths',()=>{
  expect(checkedProjectMemory(makeMemory(1),{id,revision:1,files}).focus).toEqual(focus);
  expect(()=>checkedProjectMemory(makeMemory(2),{id,revision:1,files})).toThrow('Invalid project memory');
  expect(()=>checkedProjectMemory({...makeMemory(1),projectId:receipt},{id,revision:1,files})).toThrow('Invalid project memory');
  expect(()=>checkedProjectMemory(makeMemory(1,{...focus,path:'missing.html'}),{id,revision:1,files})).toThrow('Invalid project memory');
 });
 it('shows derived saved structure and accepted server context without another control on the main surface',async()=>{
  document.body.innerHTML='<section id="workspace"></section>';document.documentElement.lang='en';
  const workspace=createWorkspaceController({versions:{list:async()=>({revision:1}),get:async()=>({files,memory:makeMemory(1)}),save:async()=>{}},propose:async()=>draft});
  const container=document.querySelector('#workspace'),v=mountUnifiedView({document,container,app:{workspace,list:async()=>[]}});
  await workspace.open(id);const panel=container.querySelector('.studio-project-memory');expect(panel.hidden).toBe(false);expect(panel.open).toBe(false);
  expect(panel.textContent).toContain('2 Pages');expect(panel.textContent).toContain('Original requested pages');expect(panel.textContent).toContain('Home · Visits');expect(panel.textContent).toContain('Excluded functions: Contact forms');
  expect(container.querySelector('.studio-edit-context').textContent).toContain('Saved context on server');expect(container.querySelector('.studio-preview-toolbar select').value).toBe('visits.html');
  v.dispose();
 });
});
it('recognizes saved advanced changes but rejects unknown operation kinds',()=>{
 const memory=makeMemory(2);memory.lastChange.operations=[{kind:'duplicate-card',path:'visits.html'},{kind:'move-card',path:'visits.html'},{kind:'remove-card',path:'visits.html'},{kind:'add-paragraph',path:'visits.html'},{kind:'remove-section',path:'visits.html'},{kind:'replace-copy'}];
 expect(checkedProjectMemory(memory,{id,revision:2,files}).lastChange.operations).toEqual(memory.lastChange.operations);
 memory.lastChange.operations.push({kind:'delete-account'});expect(()=>checkedProjectMemory(memory,{id,revision:2,files})).toThrow('Invalid project memory');
});
it('recognizes saved repair operations bound to existing files',()=>{
 const m=makeMemory(2);m.lastChange.operations=[{kind:'repair-metadata',path:'visits.html'},{kind:'repair-link',path:'visits.html'},{kind:'repair-resource'},{kind:'repair-accessibility',path:'visits.html'}];
 expect(checkedProjectMemory(m,{id,revision:2,files}).lastChange.operations).toEqual(m.lastChange.operations);
});
it('recognizes saved list edits and rejects unknown list operation kinds',()=>{
 const m=makeMemory(2,{kind:'filter',path:'visits.html',name:'Info'});
 m.lastChange.operations=['filter-add-entry','filter-remove-entry','filter-edit-title','filter-edit-category','filter-edit-description','filter-rename-category'].map(kind=>({kind,path:'visits.html'}));
 expect(checkedProjectMemory(m,{id,revision:2,files}).lastChange.operations).toEqual(m.lastChange.operations);
 m.lastChange.operations.push({kind:'filter-execute-script',path:'visits.html'});expect(()=>checkedProjectMemory(m,{id,revision:2,files})).toThrow('Invalid project memory');
});
it('displays typed component inventory and adopts server context without exposing extra data',async()=>{
 const typed={kind:'table',path:'visits.html',name:'Tickets'},m=makeMemory(1,typed);
 m.analysis.components={version:1,total:2,complete:true,components:[{path:'visits.html',kind:'table',title:'Tickets',sortable:true,rows:3,columns:2,privateRecords:['secret']},{path:'index.html',kind:'faq',title:'Visitor questions',exclusive:true,questions:2}]};
 const checked=checkedProjectMemory(m,{id,revision:1,files});expect(checked.focus).toEqual(typed);expect(checked.analysis.components.components[0]).not.toHaveProperty('privateRecords');
 expect(()=>checkedProjectMemory({...m,focus:{...typed,name:'Unknown'}},{id,revision:1,files})).toThrow('Invalid project memory');
 const invalid=structuredClone(m);invalid.analysis.components.components[0].path='missing.html';expect(()=>checkedProjectMemory(invalid,{id,revision:1,files})).toThrow('Invalid project memory');
 document.body.innerHTML='<section id="workspace"></section>';document.documentElement.lang='en';
 const workspace=createWorkspaceController({versions:{list:async()=>({revision:1}),get:async()=>({files,memory:m}),save:async()=>{}},propose:async()=>draft});
 const container=document.querySelector('#workspace'),v=mountUnifiedView({document,container,app:{workspace,list:async()=>[]}});
 await workspace.open(id);expect(container.querySelector('.studio-project-memory').textContent).toContain('Editable components · 2');
 expect(container.querySelector('.studio-project-memory').textContent).toContain('Tickets (visits.html) · 3 Rows · 2 Columns · Sorting enabled');
 expect(container.querySelector('.studio-project-memory').textContent).toContain('Visitor questions (index.html) · 2 Questions · One question at a time');
 expect(container.querySelector('.studio-edit-context').textContent).toContain('Comparison table · Tickets');
 expect(container.querySelector('.studio-project-memory').textContent).not.toContain('secret');
 v.dispose();
});
it('displays the typed saved business journey and rejects forged or inconsistent rows',async()=>{
 const source={...files,'index.html':files['index.html'].replace('</main>','<section id="xs-business-intent-1-services">Services</section></main>'),'visits.html':files['visits.html'].replace('</main>','<section id="xs-business-intent-2-booking">Booking</section></main>')};
 const flow={version:1,complete:true,steps:[{step:1,path:'index.html',action:'services',effect:'information',available:true,next:'visits.html'},{step:2,path:'visits.html',action:'booking',effect:'owner-confirmation',available:true,next:null}]};
 const memory=makeMemory(1);memory.analysis.businessFlow=flow;
 expect(checkedProjectMemory(memory,{id,revision:1,files:source}).analysis.businessFlow).toEqual(flow);
 for(const edit of [m=>m.analysis.businessFlow.steps[1].effect='payment',m=>m.analysis.businessFlow.steps[0].next='index.html',m=>m.analysis.businessFlow.steps[1].path='index.html']){
  const forged=structuredClone(memory);edit(forged);expect(()=>checkedProjectMemory(forged,{id,revision:1,files:source})).toThrow('Invalid project memory');
 }
 document.body.innerHTML='<section id="workspace"></section>';document.documentElement.lang='en';
 const workspace=createWorkspaceController({versions:{list:async()=>({revision:1}),get:async()=>({files:source,memory}),save:async()=>{}},propose:async()=>draft});
 const view=mountUnifiedView({document,container:document.getElementById('workspace'),app:{workspace,list:async()=>[]}});await workspace.open(id);
 const panel=document.querySelector('.studio-project-memory');expect(panel.textContent).toContain('Business journey');expect(panel.textContent).toContain('Owner confirmation required');expect(panel.textContent).toContain('Publication and business configuration are separate');view.dispose();
});
