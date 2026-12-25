/** @vitest-environment jsdom */
import {describe,it,expect} from 'vitest';
import {createBrowserPreview} from '../../assets/js/xsus-web/workspace/browser-preview.mjs';
import {filterScript} from '../../assets/js/xsus-web/workspace/filter-preview-runtime.mjs';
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
});
