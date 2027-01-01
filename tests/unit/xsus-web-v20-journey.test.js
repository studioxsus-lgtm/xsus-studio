// @vitest-environment jsdom
import {it,expect,vi} from 'vitest';
import {createPromptDrafts} from '../../assets/js/xsus-web/workspace/prompt-drafts.mjs';
import {mountUnifiedView} from '../../assets/js/xsus-web/workspace/unified-view.mjs';
const a='11111111-1111-4111-8111-111111111111',b='22222222-2222-4222-8222-222222222222',c='33333333-3333-4333-8333-333333333333',tick=()=>new Promise(r=>setTimeout(r,0)),files={'index.html':'<html><title>QA</title><body>QA</body></html>','info.html':'<html><title>Info</title><body>Info</body></html>'};
function fixture({quota=false,promptDrafts}={}){
 document.body.innerHTML='<section id="xsus-ai-workspace"></section>';document.documentElement.lang='en';
 const container=document.querySelector('#xsus-ai-workspace'),jobs=[{id:a,name:'Muzeu i Tiranës',language:'sq',revision:2,status:'completed'},{id:b,name:'Café Bruxelles',language:'fr',revision:2,status:'completed'},{id:c,name:'Archived',language:'en',revision:2,status:'trashed'}],listeners=new Set(),calls=[];
 let state={id:null,source:null,revision:0,dirty:false,busy:false};
 const change=p=>{state={...state,...p};listeners.forEach(f=>f(state))};
 const workspace={snapshot:()=>state,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)},prepare:async prompt=>{calls.push(['prepare',prompt]);change({proposal:{baseRevision:state.revision,files,changes:[],operations:[]}})},reject(){calls.push(['reject']);change({proposal:null})},acceptAndSave:async()=>{calls.push(['accept']);change({proposal:null,revision:state.revision+1});return state}};
 const app={workspace,list:async()=>jobs,open:async id=>{calls.push(['open',id]);change({id,source:{files,revision:1},revision:1,proposal:null,dirty:false})},generate:async input=>{calls.push(['generate',input]);if(quota)throw Object.assign(Error('quota'),{code:'Quota exceeded',status:507});change({id:a,source:{files,revision:1},revision:1});return {id:a}},manageProject:async()=>{throw Error('unexpected mutation')}};
 const view=mountUnifiedView({document,container,app,promptDrafts});const find=s=>container.querySelector(s),button=k=>find('[data-copy="'+k+'"]');
 return {view,container,find,button,change,calls};
}
it('V20.1 searches only completed projects, normalizes accents, preserves explicit selection and disables unavailable targets',async()=>{
 const f=fixture();try{await f.view.refresh();const search=f.find('.studio-project-search'),select=f.find('.studio-project-options>select');
 const inp=value=>{search.value=value;search.dispatchEvent(new Event('input'))};
 inp('cafe BRUX');expect([...select.options].map(x=>x.value)).toEqual([b]);expect(f.find('.studio-project-count').textContent).toContain('1/2');expect(f.calls).toEqual([]);
 inp('archived');expect(select.options.length).toBe(0);expect(f.button('Open project').disabled).toBe(true);expect(f.button('Move project to trash').disabled).toBe(true);
 inp('tirane');expect([...select.options].map(x=>x.value)).toEqual([a]);f.button('Open project').click();await tick();expect(f.calls).toEqual([['open',a]]);
 expect(f.find('.studio-journey-name').textContent).toBe('Muzeu i Tiranës');expect(f.find('.studio-journey-state').textContent).toBe('Saved · Version 1');
 inp('');expect(select.value).toBe(a);expect(select.options.length).toBe(2);
 }finally{f.view.dispose()}
});
it('V20.1 navigation uses real controls, preview before tools, proposal state blocks switching without approval',async()=>{
 const f=fixture();try{await f.view.refresh();expect(f.find('.studio-journey').hidden).toBe(true);f.button('Open project').click();await tick();
 expect(f.find('.studio-journey').hidden).toBe(false);expect(f.find('.studio-primary-preview').previousElementSibling.tagName).toBe('H2');
 f.button('Go to preview').click();expect(document.activeElement).toBe(f.find('.studio-primary-preview'));
 f.button('Find my projects').click();expect(f.find('.studio-project-options').open).toBe(true);expect(document.activeElement).toBe(f.find('.studio-project-search'));
 f.button('Edit with AI').click();const prompt=f.find('.studio-intelligence>textarea');expect(document.activeElement).toBe(prompt);
 expect(f.find('.studio-intelligence>button:not([hidden])')).toBe(f.button('Propose changes'));
 prompt.value='Change heading';f.button('Propose changes').click();await tick();
 expect(f.find('.studio-journey-state').textContent).toBe('Proposal awaiting approval');expect(f.button('Generate new website').disabled).toBe(true);expect(f.button('Open project').disabled).toBe(true);
 f.button('Review AI proposal').click();expect(document.activeElement).toBe(f.find('.studio-proposal-review h3'));
 f.button('Reject proposal').click();await tick();expect(f.find('.studio-journey-state').textContent).toBe('Saved · Version 1');expect(f.calls).toEqual([['open',a],['prepare','Change heading'],['reject']]);
 f.change({dirty:true});expect(f.find('.studio-journey-state').textContent).toBe('Unsaved changes');expect(f.button('Generate new website').disabled).toBe(true);
 document.documentElement.lang='sq';await tick();expect(f.find('.studio-journey-state').textContent).toBe('Ndryshime të paruajtura');expect(f.button('Find my projects').textContent).toBe('Gjej projektet e mia');expect(f.find('.studio-prompt-settings>summary').textContent).toBe('Cilësimet e projektit');expect(f.find('.studio-advanced>summary').textContent).toBe('Më shumë opsione');expect(f.find('.studio-editor-options>summary').textContent).toBe('Eksporto website-in');document.documentElement.lang='fr';await tick();expect(f.find('.studio-prompt-settings>summary').textContent).toBe('Paramètres du projet');
 }finally{f.view.dispose()}
});
it('V20.1 shows quota failure beside the prompt with a genuine project search action and no lost request',async()=>{
 const f=fixture({quota:true});try{await f.view.refresh();const prompt=f.find('.studio-intelligence>textarea');prompt.value='Create a museum website';f.button('Generate').click();await tick();
 expect(f.find('.studio-action-status').textContent).toContain('Storage quota reached. Open or export a saved project.');expect(f.find('.studio-action-status').dataset.tone).toBe('error');expect(prompt.value).toBe('Create a museum website');
 const action=f.find('.studio-quota-action');expect(action.hidden).toBe(false);action.click();expect(f.find('.studio-project-options').open).toBe(true);expect(document.activeElement).toBe(f.find('.studio-project-search'));expect(f.calls).toHaveLength(1);
 }finally{f.view.dispose()}
});
it('V20.1 keeps unsubmitted text attached to its project and clears only a successfully applied request',async()=>{
 const f=fixture();try{await f.view.refresh();const prompt=f.find('.studio-intelligence>textarea'),select=f.find('.studio-project-options>select');
 prompt.value='Unsaved first idea';select.value=a;f.button('Open project').click();await tick();
 expect(prompt.value).toBe('');expect(f.container.querySelectorAll('.studio-last-request')[1].textContent).toContain('Unsaved first idea');
 prompt.value='Unsaved edit for museum';select.value=b;f.button('Open project').click();await tick();expect(prompt.value).toBe('');
 prompt.value='Separate cafe edit';select.value=a;f.button('Open project').click();await tick();expect(prompt.value).toBe('Unsaved edit for museum');
 f.button('Propose changes').click();await tick();f.button('Accept proposal').click();await tick();expect(prompt.value).toBe('');expect(f.container.textContent).toContain('Unsaved edit for museum');
 select.value=b;f.button('Open project').click();await tick();expect(prompt.value).toBe('Separate cafe edit');
 prompt.value='Create a different website';f.button('Generate new website').click();await tick();expect(prompt.value).toBe('');expect(f.container.textContent).toContain('Create a different website');
 }finally{f.view.dispose()}
});

it('V20.9 reloads the exact unsent instruction and clears only an accepted or generated request',async()=>{
 sessionStorage.clear();
 const drafts=createPromptDrafts(sessionStorage,'owner'),f=fixture({promptDrafts:drafts});
 const fill=(f,s)=>{const p=f.find('.studio-intelligence>textarea');p.value=s;p.dispatchEvent(new Event('input',{bubbles:true}));return p};
 try{await f.view.refresh();fill(f,'First idea');expect(f.container.textContent).toContain('Instruction draft kept in this tab.');
 const select=f.find('.studio-project-options>select');select.value=a;f.button('Open project').click();await tick();fill(f,'Museum change draft');select.value=b;f.button('Open project').click();await tick();fill(f,'Cafe change draft');
 }finally{f.view.dispose()}
 const reloaded=createPromptDrafts(sessionStorage,'owner'),g=fixture({promptDrafts:reloaded});
 try{await g.view.refresh();expect(g.find('.studio-intelligence>textarea').value).toBe('First idea');const select=g.find('.studio-project-options>select');select.value=a;g.button('Open project').click();await tick();expect(g.find('.studio-intelligence>textarea').value).toBe('Museum change draft');
 g.button('Propose changes').click();await tick();g.button('Reject proposal').click();await tick();expect(reloaded.get(a)).toBe('Museum change draft');
 g.button('Propose changes').click();await tick();g.button('Accept proposal').click();await tick();expect(reloaded.get(a)).toBeUndefined();
 select.value=b;g.button('Open project').click();await tick();expect(g.find('.studio-intelligence>textarea').value).toBe('Cafe change draft');expect(reloaded.get(null)).toBe('First idea');
 }finally{g.view.dispose();sessionStorage.clear()}
});
