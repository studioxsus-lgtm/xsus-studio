/** @vitest-environment jsdom */
import {describe,it,expect} from 'vitest';
import {createBrowserPreview} from '../../assets/js/xsus-web/workspace/browser-preview.mjs';
import {filterScript,filterScriptV2} from '../../assets/js/xsus-web/workspace/filter-preview-runtime.mjs';
import {createRegeneration} from '../../assets/js/xsus-web/workspace/regeneration.mjs';
import {createSourceEditor} from '../../assets/js/xsus-web/workspace/source-editor.mjs';
const html='<!doctype html><html lang="en"><head><title>Home</title></head><body><main><h1>Home</h1></main></body></html>';
const changed=html.replace('</main>','<section data-xs-filter="1"><h2>Filter</h2><input type="search" data-xs-filter-query="1" oninput="evil()"><script>evil()</script></section></main>');
const files={'index.html':html,'design.css':'body{color:black}'},candidate={...files,'index.html':changed,'xs-filter.js':filterScript};
describe('filter proposal preview',()=>{
 it('runs only exact built-in filter runtime in an opaque sandbox, strips arbitrary code',()=>{
  const container=document.createElement('div'),preview=createBrowserPreview({document,container,files:candidate,filterPreview:true});
  const frame=container.querySelector('iframe');expect(frame.getAttribute('sandbox')).toBe('allow-scripts');expect(frame.srcdoc).toContain(filterScript);expect(frame.srcdoc).not.toContain('evil()');expect(frame.srcdoc).toContain("form-action 'none'");expect(preview.initial.interactive).toBe(true);preview.dispose();
 });
 it('does not execute modified runtime or default previews',()=>{
  for(const [source,filterPreview] of [[{...candidate,'xs-filter.js':'evil()'},true],[candidate,false]]){
   const container=document.createElement('div'),p=createBrowserPreview({document,container,files:source,filterPreview});expect(container.querySelector('iframe').getAttribute('sandbox')).toBe('');expect(container.querySelector('iframe').srcdoc).not.toContain(filterScript);expect(p.initial.interactive).toBe(false);p.dispose();
  }
 });
 it('accepts a known add-filter-list proposal without altering saved source before approval',async()=>{
  const editor=createSourceEditor(files),r=createRegeneration({editor,propose:async()=>({files:candidate,reviewRequired:true,executable:false,contextualEditing:true,operations:[{kind:'add-filter-list',path:'index.html'}]})});
  const prop=await r.prepare('Filter list: records');expect(prop.operations).toEqual([{kind:'add-filter-list',path:'index.html'}]);expect(editor.snapshot().files).toEqual(files);expect(r.accept(0).snapshot().files).toEqual(candidate);
 });
 it('accepts a list-only edit proposal and keeps the existing runtime and saved source until approval',async()=>{
  const base={...candidate},next={...base,'index.html':changed.replace('Filter','Exhibitions')};
  const editor=createSourceEditor(base),r=createRegeneration({editor,propose:async()=>({files:next,reviewRequired:true,executable:false,contextualEditing:true,operations:[{kind:'filter-edit-description',path:'index.html'}],focus:{kind:'filter',path:'index.html',name:'Exhibitions'}})});
  const prop=await r.prepare('Change the description of entry "Maps" in list "Exhibitions" to "Plans"');
  expect(prop.operations[0].kind).toBe('filter-edit-description');expect(editor.snapshot().files).toEqual(base);expect(r.accept(0).snapshot().files).toEqual(next);
 });
 it('rejects a filter edit proposal changing scripts or unrelated files',async()=>{
  const editor=createSourceEditor(candidate),r=createRegeneration({editor,propose:async()=>({files:{...candidate,'xs-filter.js':'evil()'},reviewRequired:true,executable:false,contextualEditing:true,operations:[{kind:'filter-add-entry',path:'index.html'}]})});
  await expect(r.prepare('Add entry')).rejects.toThrow('Invalid filter edit proposal');expect(editor.snapshot().files).toEqual(candidate);
 });
});

describe('mixed filter and calculation proposals',()=>{
 const base={...candidate,'contact.html':html,'xs-calculation.js':'known calculation runtime'};
 const edited={...base,'index.html':changed.replace('Filter','Exhibitions').replace('Home</h1>','Updated</h1>')};
 const ops=[{kind:'filter-edit-description',path:'index.html'},{kind:'calculation-formula',path:'index.html'},{kind:'headline',path:'index.html'}];
 const setup=(next,operations=ops)=>{const editor=createSourceEditor(base),r=createRegeneration({editor,propose:async()=>({files:next,operations,reviewRequired:true,executable:false,contextualEditing:true})});return {editor,r}};
 it('checks one mixed proposal prior to approval',async()=>{
  const {editor,r}=setup(edited);const p=await r.prepare('Mixed request');expect(p.operations).toEqual(ops);expect(editor.snapshot().files).toEqual(base);expect(r.accept(0).snapshot().files).toEqual(edited);
 });
 it('rejects unknown changed pages and runtime files even in a mixed proposal',async()=>{
  for(const next of [{...edited,'contact.html':html.replace('Home','Hijacked')},{...edited,'xs-filter.js':'evil'},{...edited,'xs-calculation.js':'evil'},{...edited,'design.css':'evil'}]){
   const {editor,r}=setup(next);await expect(r.prepare('Mixed request')).rejects.toThrow('Invalid filter edit proposal');expect(editor.snapshot().files).toEqual(base);
  }
 });
 it('permits a scoped page style append, but never a stylesheet replacement',async()=>{
  const operations=[...ops,{kind:'page-style',path:'index.html'}];
  const {r}=setup({...edited,'design.css':base['design.css']+'\n.scoped{color:red}'},operations);await expect(r.prepare('Mixed request')).resolves.toBeTruthy();
  await expect(setup({...edited,'design.css':'body{color:red}'},operations).r.prepare('Mixed request')).rejects.toThrow('Invalid filter edit proposal');
 });
});

it('injects only matching paginated runtime and strips all unreviewed execution',()=>{
 const page=changed.replace('</section>','<div class="xs-filter-pagination" data-xs-filter-page-size="2"><button type="button" data-xs-filter-page-action="next">Next</button></div></section>');
 for(const [runtime,valid] of [[filterScriptV2,true],[filterScript,false],[filterScriptV2+'evil()',false]]){const container=document.createElement('div'),p=createBrowserPreview({document,container,files:{...files,'index.html':page,'xs-filter.js':runtime},filterPreview:true});const frame=container.querySelector('iframe');expect(p.initial.interactive).toBe(valid);expect(frame.srcdoc.includes(filterScriptV2)).toBe(valid);expect(frame.srcdoc).not.toContain('evil()');p.dispose()}
});
