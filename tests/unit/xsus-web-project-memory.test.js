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
it('design memory is bound to saved source, excludes private extras and renders localized cues',async()=>{
 const source={...files,'design.css':':root{--bg:#FFFFFF;--fg:#172554;--accent:#1D4ED8;--surface:#F1F5F9}/* signature 1234567890abcdef; seal */','index.html':files['index.html'].replace('<body>','<body class="xs-motion-none">'),'visits.html':files['visits.html'].replace('<body>','<body class="xs-motion-none xs-redesign xs-redesign-nav-centered">').replace('<h2>','<h2 class="xs-ve-size-large">')};
 const m=makeMemory(2);m.analysis.designMemory={version:1,source:'saved-source',pageCount:2,complete:true,palette:{bg:'#FFFFFF',fg:'#172554',accent:'#1D4ED8',surface:'#F1F5F9'},typography:null,brand:{style:'seal',signature:'1234567890abcdef'},common:['xs-motion-none'],pages:[{path:'index.html',preferences:['xs-motion-none'],manualOverrides:0,fontsLinked:false,ownerLogo:false,illustration:false,depth:null},{path:'visits.html',preferences:['xs-motion-none','xs-redesign','xs-redesign-nav-centered'],manualOverrides:1,fontsLinked:false,ownerLogo:false,illustration:false,depth:null,privateRecords:['secret']}]};
 const checked=checkedProjectMemory(m,{id,revision:2,files:source});expect(checked.analysis.designMemory.palette.accent).toBe('#1D4ED8');expect(checked.analysis.designMemory.pages[1]).not.toHaveProperty('privateRecords');
 for(const mutate of [x=>x.palette.accent='#FF0000',x=>x.common.push('xs-motion-lively'),x=>x.pages[1].manualOverrides=9,x=>x.pages[1].preferences.push('xs-redesign-theme-dark'),x=>x.brand.signature='ffffffffffffffff']){
  const forged=structuredClone(m);mutate(forged.analysis.designMemory);expect(()=>checkedProjectMemory(forged,{id,revision:2,files:source})).toThrow('Invalid saved design memory')
 }
 document.body.innerHTML='<section id="workspace"></section>';document.documentElement.lang='sq';
 const workspace=createWorkspaceController({versions:{list:async()=>({revision:2}),get:async()=>({files:source,memory:m}),save:async()=>{}},propose:async()=>draft});
 const container=document.querySelector('#workspace'),v=mountUnifiedView({document,container,app:{workspace,list:async()=>[]}});
 await workspace.open(id);const panel=container.querySelector('.studio-design-memory');
 expect(panel.textContent).toContain('Kujtesa e dizajnit');expect(panel.textContent).toContain('Nga versioni i ruajtur 2');expect(panel.textContent).toContain('#1D4ED8');expect(panel.textContent).toContain('Rikthe ngjyrat nga versioni 1');expect(panel.textContent).not.toContain('secret');v.dispose()
});
it('historical design proposal requires exact visual-only changes and a quality plan',async()=>{
 const {createRegeneration}=await import('../../assets/js/xsus-web/workspace/regeneration.mjs'),{createSourceEditor}=await import('../../assets/js/xsus-web/workspace/source-editor.mjs');
 const before={...files,'design.css':':root{--bg:#FFFFFF;--fg:#172554;--accent:#1D4ED8;--surface:#F1F5F9}body{color:var(--fg)}'};
 const candidate={...before,'design.css':before['design.css'].replace('#1D4ED8','#0C7464')};
 const result={baseRevision:0,files:candidate,operations:[{kind:'palette',path:'design.css'}],contextualEditing:true,reviewRequired:true,executable:false,publicationAuthorized:false,restoredFrom:1,designRestore:{version:1,kind:'palette',revision:1},proposalId:receipt,qualityVerification:{version:1,required:true,sourceRevision:2,pages:['index.html','visits.html'],staticPassed:true,issues:[],issueCount:0}};
 const setup=(r)=>createRegeneration({editor:createSourceEditor(before),propose:async()=>r});
 const p=await setup(result).prepare('Restore the colors from version 1');expect(p.designRestore.revision).toBe(1);expect(p.qualityVerification.required).toBe(true);
 await expect(setup({...result,qualityVerification:undefined}).prepare('Restore the colors from version 1')).rejects.toThrow('Design memory verification required');
 await expect(setup({...result,files:{...candidate,'visits.html':files['visits.html'].replace('Details.','Deleted')}}).prepare('Restore the colors from version 1')).rejects.toThrow('Invalid design memory proposal');
 await expect(setup({...result,files:{...candidate,'design.css':candidate['design.css']+'body{display:none}'}}).prepare('Restore the colors from version 1')).rejects.toThrow('Invalid design memory proposal')
});
it('displays bounded own-project visual similarity in SQ, with no peer identifiers',async()=>{
 const m=makeMemory(2);m.analysis.visualSimilarity={version:1,method:'saved-source-visual-profile',scope:'own-projects',compared:3,unindexed:2,threshold:85,nearest:96,structural:100,similar:1,publicAccess:false,peerName:'private name'};
 const checked=checkedProjectMemory(m,{id,revision:2,files});expect(checked.analysis.visualSimilarity.nearest).toBe(96);expect(checked.analysis.visualSimilarity).not.toHaveProperty('peerName');
 for(const mutate of [x=>x.nearest=101,x=>x.publicAccess=true,x=>x.scope='all-accounts',x=>x.similar=4,x=>x.nearest=21]){
  const bad=structuredClone(m);mutate(bad.analysis.visualSimilarity);expect(()=>checkedProjectMemory(bad,{id,revision:2,files})).toThrow('Invalid visual similarity report')
 }
 document.body.innerHTML='<section id="workspace"></section>';document.documentElement.lang='sq';
 const workspace=createWorkspaceController({versions:{list:async()=>({revision:2}),get:async()=>({files,memory:m}),save:async()=>{}},propose:async()=>draft});
 const container=document.querySelector('#workspace'),v=mountUnifiedView({document,container,app:{workspace,list:async()=>[]}});
 await workspace.open(id);const panel=container.querySelector('.studio-visual-similarity');
 expect(panel.textContent).toContain('Ngjashmëria vizuale');expect(panel.textContent).toContain('96/100');expect(panel.textContent).toContain('U identifikua një dizajn i ngjashëm');expect(panel.textContent).not.toContain('private name');v.dispose()
});
it('displays the V8 goal plan in the private project memory without claiming activation',async()=>{
 const memory=makeMemory(1);memory.origin.businessGoals=['reservations'];
 memory.analysis.businessIntelligence={version:1,sourceReady:true,configurationVerified:false,publicationAuthorized:false,paymentsEnabled:false,goals:[{goal:'reservations',actor:'visitor',operation:'booking.request',ownerActions:['booking.configure','booking.status'],requiredConfiguration:['opening-hours','time-zone','capacity'],routes:['visits.html'],sourceReady:true,privateRecords:['secret']}]};
 const checked=checkedProjectMemory(memory,{id,revision:1,files});expect(checked.analysis.businessIntelligence.goals[0]).not.toHaveProperty('privateRecords');
 for(const edit of [m=>m.analysis.businessIntelligence.paymentsEnabled=true,m=>m.analysis.businessIntelligence.goals[0].actor='employee',m=>m.analysis.businessIntelligence.goals[0].routes=['missing.html'],m=>m.origin.businessGoals=['orders'],m=>m.analysis.businessIntelligence.configurationVerified=true]){
  const invalid=structuredClone(memory);edit(invalid);expect(()=>checkedProjectMemory(invalid,{id,revision:1,files})).toThrow('Invalid business intelligence');
 }
 document.body.innerHTML='<section id="workspace"></section>';document.documentElement.lang='en';
 const workspace=createWorkspaceController({versions:{list:async()=>({revision:1}),get:async()=>({files,memory}),save:async()=>{}},propose:async()=>draft});
 const view=mountUnifiedView({document,container:document.getElementById('workspace'),app:{workspace,list:async()=>[]}});await workspace.open(id);
 const panel=document.querySelector('.studio-project-memory');expect(panel.textContent).toContain('Business intelligence · 1');expect(panel.textContent).toContain('Accept reservation requests');expect(panel.textContent).toContain('Online payments are inactive');expect(panel.textContent).not.toContain('secret');view.dispose();
});

it('shows compact accepted decision history even after an old full source snapshot expires',async()=>{
 const m=makeMemory(3);m.decisionMemory={version:1,limit:100,oldestRevision:1,truncated:false,entries:[
  {revision:1,kind:'generated',operations:[],changedPaths:['index.html','visits.html'],restoredFrom:null,sourceRetained:false,recallable:false,programs:[]},
  {revision:2,kind:'targeted-edit',operations:[{kind:'rename-page',path:'visits.html'}],changedPaths:['visits.html'],restoredFrom:null,sourceRetained:true,recallable:false,programs:[]},
  {revision:3,kind:'targeted-edit',operations:[{kind:'text',path:'visits.html'}],changedPaths:['visits.html'],restoredFrom:null,sourceRetained:true,recallable:false,programs:[]}
 ]};
 expect(checkedProjectMemory(m,{id,revision:3,files}).decisionMemory).toEqual(m.decisionMemory);
 const forged=structuredClone(m);forged.decisionMemory.entries[1].operations[0].kind='delete-account';expect(()=>checkedProjectMemory(forged,{id,revision:3,files})).toThrow('Invalid project decision memory');
 const missing=structuredClone(m);missing.decisionMemory.entries.splice(1,1);expect(()=>checkedProjectMemory(missing,{id,revision:3,files})).toThrow('Invalid project decision memory');
 document.body.innerHTML='<section id="workspace"></section>';document.documentElement.lang='en';
 const workspace=createWorkspaceController({versions:{list:async()=>({revision:3}),get:async()=>({files,memory:m}),save:async()=>{}},propose:async()=>draft});
 const view=mountUnifiedView({document,container:document.getElementById('workspace'),app:{workspace,list:async()=>[]}});await workspace.open(id);
 const panel=document.querySelector('.studio-decision-memory');expect(panel.textContent).toContain('Project decision memory · 3');expect(panel.textContent).toContain('Decision memory only');expect(panel.textContent).toContain('Rename page');view.dispose();
});
it('restores configurator operation history and typed focus',()=>{
 const memory=makeMemory(2,{kind:'configurator',path:'visits.html',name:'Estimate'});
 memory.lastChange.operations=['price','base','add','rename','limits','remove'].map(k=>({kind:'component-configurator-'+k,path:'visits.html'}));
 expect(checkedProjectMemory(memory,{id,revision:2,files}).lastChange.operations).toEqual(memory.lastChange.operations);
});
