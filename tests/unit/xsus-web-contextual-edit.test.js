// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {mountUnifiedView} from '../../assets/js/xsus-web/workspace/unified-view.mjs';
import {createWorkspaceController} from '../../assets/js/xsus-web/workspace/workspace-controller.mjs';
const old={'index.html':'<html lang="sq"><title>Home</title><body>Original home</body></html>','menu.html':'<html><title>Menu</title><body>Pizza 12 €</body></html>','design.css':'body{color:black}'};
const candidate={...old,'design.css':'body{color:blue}','gallery.html':'<html><title>Gallery</title><body>New gallery</body></html>'};
const tick=()=>new Promise(r=>setTimeout(r,0));
async function fixture({conflict=false,proposalFiles=candidate,operations,errorCode,repairReport}={}){
 document.body.innerHTML='<section id="xsus-ai-workspace"></section>';document.documentElement.lang='en';
 const container=document.querySelector('#xsus-ai-workspace');
 const history=[structuredClone(old)];let writes=0,proposes=0;
 const versions={list:async()=>({revision:history.length,versions:history.map((_,i)=>({revision:i+1}))}),get:async(_,rev)=>({revision:rev,files:structuredClone(history[rev-1])}),save:async(_,files,expected)=>{if(conflict||expected!==history.length)throw Object.assign(Error('Revision conflict'),{status:409});writes++;history.push(structuredClone(files));return {revision:history.length}},restore:async(_,target,expected)=>{if(expected!==history.length)throw Error('Conflict');history.push(structuredClone(history[target-1]));return {revision:history.length}}};
 const workspace=createWorkspaceController({versions,propose:async()=>{proposes++;if(errorCode)throw Object.assign(Error(errorCode),{status:422,code:errorCode});return {files:proposalFiles,...(operations===undefined?{}:{operations}),...(repairReport?{repairReport}:{}),contextualEditing:true,reviewRequired:true,executable:false,publicationAuthorized:false}}});
 const app={workspace,list:async()=>[]};
 const view=mountUnifiedView({document,container,app});
 const button=label=>[...container.querySelectorAll('button')].find(x=>x.textContent===label);
 return {container,view,workspace,history,button,counts:()=>({writes,proposes})};
}
describe('Contextual editing workspace',()=>{
 it('starts with no extra edit control; opens a project, previews changes without writes, then saves a new revision and restores',async()=>{
  const f=await fixture();expect(f.button('Propose changes').hidden).toBe(true);
  await f.workspace.open('project');expect(f.button('Propose changes').hidden).toBe(false);
  f.container.querySelector('.studio-intelligence textarea').value='Ndrysho ngjyrat në blu dhe shto një galeri';
  f.button('Propose changes').click();await tick();
  expect(f.counts()).toEqual({writes:0,proposes:1});
  expect(f.container.querySelector('.studio-proposal-review').hidden).toBe(false);
  expect(f.container.querySelector('.studio-proposal-preview iframe').srcdoc).toContain('New gallery');
  expect(f.container.querySelector('.studio-preview-surface iframe').srcdoc).toContain('Original home');
  expect(f.workspace.snapshot().revision).toBe(1);
  f.button('Accept proposal').click();await tick();
  expect(f.counts().writes).toBe(1);expect(f.workspace.snapshot().revision).toBe(2);expect(f.workspace.snapshot().dirty).toBe(false);
  expect(f.history[0]).toEqual(old);expect(f.history[1]).toEqual(candidate);
  expect(f.container.querySelector('.studio-preview-surface iframe').srcdoc).toContain('body{color:blue}');
  expect(f.container.querySelector('.studio-proposal-review').hidden).toBe(true);
  f.container.querySelector('.studio-advanced').open=true;const details=f.container.querySelector('.studio-version-history');details.open=true;details.dispatchEvent(new Event('toggle'));await tick();await tick();
  const select=details.querySelector('select');expect([...select.options].map(x=>x.value)).toEqual(['2','1']);select.value='1';select.dispatchEvent(new Event('change'));f.button('Restore selected version').click();await tick();expect(f.workspace.snapshot().revision).toBe(3);expect(f.workspace.snapshot().source.files).toEqual(old);
  expect(f.container.querySelector('.studio-preview-surface iframe').srcdoc).toContain('body{color:black}');
  f.view.dispose();
 });
 it('rejects without changing project or version',async()=>{
  const f=await fixture();await f.workspace.open('project');
  f.container.querySelector('.studio-intelligence textarea').value='Change colors to blue';f.button('Propose changes').click();await tick();
  f.button('Reject proposal').click();await tick();expect(f.history.length).toBe(1);expect(f.workspace.snapshot().proposal).toBeNull();expect(f.workspace.snapshot().source.files).toEqual(old);f.view.dispose();
 });
 it('a stale save leaves the source and pending proposal intact',async()=>{
  const f=await fixture({conflict:true});await f.workspace.open('project');await f.workspace.prepare('Change colors to blue');
  await expect(f.workspace.acceptAndSave(f.workspace.snapshot().proposal.baseRevision)).rejects.toThrow('Revision conflict');
  expect(f.workspace.snapshot().source.files).toEqual(old);expect(f.workspace.snapshot().proposal.files).toEqual(candidate);expect(f.history.length).toBe(1);f.view.dispose();
 });
 it('unsaved source cannot be the base of a conversational edit',async()=>{
  const f=await fixture();await f.workspace.open('project');f.workspace.edit('update','index.html','unsaved',0);
  expect(()=>f.workspace.prepare('Change colors to blue')).toThrow('Unsaved changes');f.view.dispose();
 });
 it('shows localized assistant commands only in an open project and previews the named changed page first',async()=>{
  const edited={...old,'menu.html':'<html><title>Menu</title><body>New menu description</body></html>'};
  const f=await fixture({proposalFiles:edited,operations:[{kind:'section-text',path:'menu.html'}]});
  const help=f.container.querySelector('.studio-assistant-help');
  expect(help.hidden).toBe(true);
  await f.workspace.open('project');expect(help.hidden).toBe(false);expect(help.querySelector('summary').textContent).toBe('Examples of changes');
  f.container.querySelector('.studio-intelligence textarea').value='Change the text of the section "Menu" on page "Menu" to "New menu description"';
  f.button('Propose changes').click();await tick();
  expect(f.counts()).toEqual({writes:0,proposes:1});
  expect(f.container.querySelector('.studio-proposal-review pre').textContent).toContain('Edit section text: menu.html');
  expect(f.container.querySelector('.studio-proposal-review select').value).toBe('menu.html');
  expect(f.container.querySelector('.studio-proposal-preview iframe').srcdoc).toContain('New menu description');
  expect(f.workspace.snapshot().source.files).toEqual(old);
  f.button('Accept proposal').click();await tick();expect(f.history[1]).toEqual(edited);f.view.dispose();
 });
 it('unknown or ambiguous names explain how to recover without writing a version',async()=>{
  const f=await fixture({errorCode:'Invalid contextual target'});await f.workspace.open('project');
  f.container.querySelector('.studio-intelligence textarea').value='Change text on page "Missing" to X';f.button('Propose changes').click();await tick();
  expect(f.container.querySelector('.xsus-web-unified > [role=status]').textContent).toContain('Use the exact name.');
  expect(f.counts().writes).toBe(0);expect(f.workspace.snapshot().proposal).toBeNull();expect(f.workspace.snapshot().source.files).toEqual(old);f.view.dispose();
 });
 it('rejects invalid operation metadata instead of displaying invented paths',async()=>{
  const f=await fixture({operations:[{kind:'rename-page',path:'missing.html'}]});await f.workspace.open('project');
  await expect(f.workspace.prepare('Rename page "Menu" to "Products"')).rejects.toThrow('Invalid proposal operations');
  expect(f.workspace.snapshot().proposal).toBeNull();expect(f.history.length).toBe(1);f.view.dispose();
 });
 it('advanced style guidance and section layout proposals use the exact edited page',async()=>{
  const edited={...old,'menu.html':'<html><title>Menu</title><body><div class="items xs-ve-layout-two">Pizza 12 €</div></body></html>'};
  const f=await fixture({proposalFiles:edited,operations:[{kind:'section-layout',path:'menu.html'}]});await f.workspace.open('project');
  const help=f.container.querySelector('.studio-assistant-help');
  expect(help.textContent).toContain('Change design style to minimalist');expect(help.textContent).toContain('Enable subtle animations');expect(help.textContent).toContain('two columns');
  f.container.querySelector('.studio-intelligence textarea').value='Set section "Items" on page Menu to two columns';
  f.button('Propose changes').click();await tick();
  expect(f.container.querySelector('.studio-proposal-review pre').textContent).toContain('Change section layout: menu.html');
  expect(f.container.querySelector('.studio-proposal-review select').value).toBe('menu.html');expect(f.counts().writes).toBe(0);
  f.button('Accept proposal').click();await tick();expect(f.history[1]).toEqual(edited);f.view.dispose()
 });
});
describe('Natural language section proposals',()=>{
 it('shows and accepts reviewed order and heading changes without writing before approval',async()=>{
  const edited={...old,'menu.html':'<html><title>Menu</title><body>Our story, then Menu</body></html>'};
  const f=await fixture({proposalFiles:edited,operations:[{kind:'move-section',path:'menu.html'},{kind:'rename-section',path:'menu.html'}]});await f.workspace.open('project');
  const help=f.container.querySelector('.studio-assistant-help');
  expect(help.textContent).toContain('Make the website more elegant');expect(help.textContent).toContain('Move section "About"');expect(help.textContent).toContain('Rename section "About"');
  f.container.querySelector('.studio-intelligence textarea').value='Move section "About" before section "Services"; rename section "About" to "Our story"';
  f.button('Propose changes').click();await tick();
  expect(f.counts()).toEqual({writes:0,proposes:1});expect(f.container.querySelector('.studio-proposal-review pre').textContent).toContain('Move section: menu.html');expect(f.container.querySelector('.studio-proposal-review pre').textContent).toContain('Rename section: menu.html');
  expect(f.container.querySelector('.studio-proposal-review iframe').srcdoc).toContain('Our story, then Menu');expect(f.workspace.snapshot().source.files).toEqual(old);
  f.button('Accept proposal').click();await tick();expect(f.history[1]).toEqual(edited);f.view.dispose()
 });
});
describe('Advanced conversation proposals',()=>{
 it('shows all advanced operations and accepts only after review',async()=>{
  const edited={...old,'menu.html':'<html><title>Menu</title><body>New editorial cards and paragraph</body></html>'};
  const operations=['duplicate-card','move-card','remove-card','add-paragraph','replace-copy','remove-section'].map(kind=>({kind,path:'menu.html'}));
  const f=await fixture({proposalFiles:edited,operations});await f.workspace.open('project');
  f.container.querySelector('.studio-intelligence textarea').value='Duplicate card "First" as "New"; move card "New" after card "Second"';
  f.button('Propose changes').click();await tick();
  const review=f.container.querySelector('.studio-proposal-review pre').textContent;
  for(const label of ['Duplicate content card','Reorder content card','Remove content card','Add paragraph','Replace paragraph text','Remove section'])expect(review).toContain(label+': menu.html');
  expect(f.container.querySelector('.studio-proposal-review select').value).toBe('menu.html');expect(f.counts().writes).toBe(0);
  expect(f.workspace.snapshot().source.files).toEqual(old);f.button('Accept proposal').click();await tick();expect(f.history[1]).toEqual(edited);f.view.dispose()
 });
});
it('mounts the changed page as the initial document instead of navigating from an unrelated home frame',async()=>{
 const edited={...old,'menu.html':'<html><title>Menu</title><body>Changed menu</body></html>'};
 const f=await fixture({proposalFiles:edited,operations:[{kind:'replace-copy',path:'menu.html'}]});await f.workspace.open('project');
 await f.workspace.prepare('Replace "Pizza" with "Menu" on page Menu');
 const frame=f.container.querySelector('.studio-proposal-preview iframe');expect(frame.srcdoc).toContain('Changed menu');expect(frame.srcdoc).not.toContain('Original home');
 expect(f.container.querySelector('.studio-proposal-review select').value).toBe('menu.html');f.view.dispose()
});
describe('Automatic repair review',()=>{
 const repaired={...old,'menu.html':'<html><title>Menu</title><body>Repaired menu</body></html>'};
 const operations=[{kind:'repair-link',path:'menu.html'}];
 const report={method:'static',beforeCount:2,afterCount:0,truncated:false,fixes:[{path:'menu.html',code:'repair-link'}]};
 it('button makes a reviewed proposal with exact findings and requires approval',async()=>{
  const f=await fixture({proposalFiles:repaired,operations,repairReport:report});await f.workspace.open('project');
  const button=f.button('Check and propose repairs');expect(button.hidden).toBe(false);button.click();await tick();
  expect(f.counts()).toEqual({writes:0,proposes:1});
  const summary=f.container.querySelector('.studio-proposal-review pre').textContent;expect(summary).toContain('Static findings before repair: 2');expect(summary).toContain('Static findings after repair: 0');expect(summary).toContain('Repair internal link: menu.html');
  expect(f.workspace.snapshot().source.files).toEqual(old);expect(f.container.querySelector('.studio-proposal-preview iframe').srcdoc).toContain('Repaired menu');
  f.button('Accept proposal').click();await tick();expect(f.history[1]).toEqual(repaired);f.view.dispose()
 });
 it('rejects invented or unresolved repair reports',async()=>{
  for(const repairReport of [{...report,afterCount:1},{...report,fixes:[{path:'missing.html',code:'repair-link'}]},{...report,fixes:[{path:'menu.html',code:'invent-payment'}]}]){
   const f=await fixture({proposalFiles:repaired,operations,repairReport});await f.workspace.open('project');
   await expect(f.workspace.prepare('Check and repair website errors')).rejects.toThrow('Invalid repair report');
   expect(f.history.length).toBe(1);f.view.dispose();
  }
 });
 it('reports a clean static check without inventing a change',async()=>{
  const f=await fixture({errorCode:'No repair needed'});await f.workspace.open('project');f.button('Check and propose repairs').click();await tick();
  expect(f.container.querySelector('.xsus-web-unified > [role=status]').textContent).toContain('No blocking static issues detected.');
  expect(f.counts().writes).toBe(0);expect(f.workspace.snapshot().proposal).toBeNull();f.view.dispose()
 });
});
