// @vitest-environment jsdom
import {it,expect,vi} from 'vitest';
import {mountPublicationPreview} from '../../assets/js/xsus-web/workspace/publication-preview-view.mjs';
const tick=()=>new Promise(r=>setTimeout(r,0));
const input={sourceRevision:2,operationsRevision:3,expectedRelease:null,includeCatalog:true,includeOrders:true,indexable:false};
function result(id,request,html='<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; form-action \'none\'"></head><body>Real pizza</body></html>'){
 const {path,sourceRevision,operationsRevision,expectedRelease,includeCatalog,includeOrders,indexable}=request;
 return {projectId:id,publicAccess:false,submissionsEnabled:false,path,sourceRevision,operationsRevision,expectedRelease,options:{includeCatalog,includeOrders,indexable},html};
}
function fixDialog(){HTMLDialogElement.prototype.showModal=function(){this.open=true};HTMLDialogElement.prototype.close=function(){this.open=false};document.body.replaceChildren()}
it('renders authorized visitor HTML in a forms-disabled opaque sandbox and uses exact options for each page',async()=>{
 fixDialog();const fetchPage=vi.fn(async(id,r)=>result(id,r));const view=mountPublicationPreview({document,fetchPage});
 view.open({id:'qa',input,pages:['index.html','menu.html']});await tick();const dialog=document.querySelector('dialog'),frame=dialog.querySelector('iframe');
 expect(frame.getAttribute('sandbox')).toBe('allow-scripts');expect(frame.getAttribute('referrerpolicy')).toBe('no-referrer');expect(frame.srcdoc).toContain('Real pizza');
 const page=dialog.querySelector('select');page.value='menu.html';page.dispatchEvent(new Event('change'));expect(dialog.querySelector('iframe')).toBeNull();await tick();
 expect(fetchPage).toHaveBeenLastCalledWith('qa',{...input,path:'menu.html'});expect(dialog.querySelector('iframe')).not.toBeNull();view.close();expect(dialog.querySelector('iframe')).toBeNull();view.dispose()
});
it('does not render a stale, public, or mismatched response; close removes the frame',async()=>{
 fixDialog();let resolve;const view=mountPublicationPreview({document,fetchPage:(id,r)=>new Promise(fn=>{resolve=()=>fn({...result(id,r),publicAccess:true})})});
 view.open({id:'qa',input,pages:['index.html']});resolve();await tick();expect(document.querySelector('iframe')).toBeNull();expect(document.querySelector('.xsus-full-preview-status').textContent).toContain('Preview unavailable');view.close();view.dispose();
 fixDialog();let later;const v=mountPublicationPreview({document,fetchPage:(id,r)=>new Promise(fn=>{later=()=>fn(result(id,r))})});v.open({id:'qa',input,pages:['index.html']});v.close();later();await tick();expect(document.querySelector('iframe')).toBeNull();v.dispose()
});

it('reports actual iframe geometry only for the current opaque frame and matching device',async()=>{
 fixDialog();const v=mountPublicationPreview({document,fetchPage:async(id,r)=>result(id,r)});const surface=document.querySelector('.xsus-full-preview-surface');Object.defineProperties(surface,{clientWidth:{value:390},clientHeight:{value:600}});
 v.open({id:'qa',input,pages:['index.html','menu.html']});await tick();const frame=document.querySelector('iframe');
 const send=(source,origin,width=390,scrollWidth=390,errors=0)=>window.dispatchEvent(new MessageEvent('message',{source,origin,data:{type:'xsus-layout-v1',width,scrollWidth,errors}}));
 send(window,'null');send(frame.contentWindow,'https://example.test');send(frame.contentWindow,'null',768,768);
 expect(document.body.textContent).toContain('Measuring actual layout');send(frame.contentWindow,'null');expect(document.body.textContent).toContain('Layout fits this viewport');
 send(frame.contentWindow,'null',390,600);expect(document.body.textContent).toContain('Horizontal overflow detected');send(frame.contentWindow,'null',390,390,1);expect(document.body.textContent).toContain('Script errors detected');
 const page=document.querySelector('select');page.value='menu.html';page.dispatchEvent(new Event('change'));await tick();send(frame.contentWindow,'null');expect(document.body.textContent).toContain('Measuring actual layout');v.dispose()
});
