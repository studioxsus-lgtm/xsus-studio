// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {inspectVisualPage,editVisualElement,addVisualSection,visualPreviewFiles,internalTarget} from '../../assets/js/xsus-web/workspace/visual-editor.mjs';
import {createBrowserPreview} from '../../assets/js/xsus-web/workspace/browser-preview.mjs';
import {createWorkspaceController} from '../../assets/js/xsus-web/workspace/workspace-controller.mjs';
import {mountVisualEditor} from '../../assets/js/xsus-web/workspace/visual-editor-view.mjs';
const main='<!doctype html><html lang="sq"><head><meta charset="utf-8"><title>Home</title><link rel="stylesheet" href="design.css"></head><body><header><strong>Bella Italia</strong><nav><a href="index.html">Home</a><a href="contact.html">Contact</a></nav></header><main><h1>Home</h1><section aria-labelledby="section-0" data-section-kind="hero"><h2 id="section-0">Welcome</h2><p>Original message</p><div class="items"><article class="item"><h3>One</h3><p>First</p></article><article class="item"><h3>Two</h3><p>Second</p></article></div></section><section data-section-kind="cta"><h2>Visit us</h2><p>Details</p></section></main><footer><p>Bella Italia</p></footer></body></html>';
const files={'index.html':main,'contact.html':main.replace('Home</title>','Contact</title>'),'design.css':':root{--accent:#1d4ed8;--bg:#eff6ff;--fg:#172554;--surface:#fff}body{color:var(--fg)}'};
const find=(f,tag,label)=>inspectVisualPage(f,'index.html').find(d=>d.tag===tag&&d.label===label);
describe('XSUS Web visual editor',()=>{
 it('changes only the selected leaf and escapes markup',()=>{
  const selected=find(files,'p','Original message');const next=editVisualElement(files,'index.html',selected.id,{kind:'text',value:'Fresh & <seasonal>'});
  expect(next['index.html']).toBe(main.replace('Original message','Fresh &amp; &lt;seasonal&gt;'));expect(next['contact.html']).toBe(files['contact.html']);expect(files['index.html']).toBe(main);
  expect(()=>editVisualElement(files,'index.html',find(files,'section','Welcome').id,{kind:'text',value:'Overwrite'})).toThrow();
 });
 it('edits real internal link, validates path, applies grouped styles with no duplicates',()=>{
  const h=find(files,'h2','Welcome');let next=editVisualElement(files,'index.html',h.id,{kind:'style',group:'align',value:'center'});
  next=editVisualElement(next,'index.html',h.id,{kind:'style',group:'align',value:'left'});expect(next['index.html']).toContain('class="xs-ve-align-left"');expect(next['index.html']).not.toContain('xs-ve-align-center');
  expect(next['design.css'].match(/XSUS V3 visual editor/g)).toHaveLength(1);
  next=editVisualElement(next,'index.html',h.id,{kind:'style',group:'align',value:'default'});expect(next['index.html']).toBe(main);
  const a=find(files,'a','Contact');const link=editVisualElement(files,'index.html',a.id,{kind:'link',value:'index.html'});expect(link['index.html']).toContain('href="index.html">Contact');
  expect(()=>editVisualElement(files,'index.html',a.id,{kind:'link',value:'https://outside.test'})).toThrow();
  expect(internalTarget('nested/page.html','../contact.html',files)).toBe('contact.html');
 });
 it('moves cards and sections, adds escaped section, protects structural elements',()=>{
  const second=find(files,'section','Visit us');const moved=editVisualElement(files,'index.html',second.id,{kind:'move',direction:'up'});
  expect(moved['index.html'].indexOf('Visit us')).toBeLessThan(moved['index.html'].indexOf('Welcome'));
  const two=find(files,'article','Two');const cards=editVisualElement(files,'index.html',two.id,{kind:'move',direction:'up'});expect(cards['index.html'].indexOf('>Two<')).toBeLessThan(cards['index.html'].indexOf('>One<'));
  const added=addVisualSection(files,'index.html','Offer & news','Details <safe>');expect(added['index.html']).toContain('Offer &amp; news');expect(added['index.html']).toContain('Details &lt;safe&gt;');
  const removed=editVisualElement(added,'index.html',find(added,'section','Offer & news').id,{kind:'remove'});expect(removed['index.html']).toBe(main);
  expect(()=>editVisualElement(files,'index.html',find(files,'h1','Home').id,{kind:'remove'})).toThrow('Protected element');
 });
 it('annotates only draft preview, keeps untrusted scripts removed and validates the message source/channel',()=>{
  const markup={...files,'index.html':main.replace('</body>','<script>window.bad=true</script></body>')};
  const h=find(markup,'h2','Welcome');const draft=visualPreviewFiles(markup,'index.html',h.id);expect(draft['index.html']).toContain('data-xs-visual-selected="true"');expect(markup['index.html']).not.toContain('data-xs-visual-index');
  document.body.innerHTML='<div id="preview"></div>';const container=document.querySelector('#preview'),received=[];
  const view=createBrowserPreview({document,container,files:draft,onSelect:id=>received.push(id)});const frame=container.querySelector('iframe');
  expect(frame.getAttribute('sandbox')).toBe('allow-scripts');expect(frame.srcdoc).not.toContain('window.bad=true');expect(frame.srcdoc).toContain('script-src');expect(frame.srcdoc).not.toContain('allow-same-origin');
  const channel=frame.srcdoc.match(/<script nonce="([a-f0-9]+)"/)?.[1];expect(channel).toBeTruthy();
  window.dispatchEvent(new MessageEvent('message',{source:window,origin:'null',data:{type:'xsus-visual-select',channel,id:h.id}}));expect(received).toEqual([]);
  window.dispatchEvent(new MessageEvent('message',{source:frame.contentWindow,origin:'null',data:{type:'xsus-visual-select',channel,id:h.id}}));expect(received).toEqual([h.id]);view.dispose();
 });
 it('keeps edit draft separate, supports undo/redo and saves atomically to the next version',async()=>{
  document.body.innerHTML='<div id="host"></div>';document.documentElement.lang='en';let rev=1,stored=structuredClone(files),dirty=[];
  const versions={list:async()=>({revision:rev,versions:[]}),get:async()=>({files:stored}),save:async(id,next,expected)=>{expect(expected).toBe(rev);stored=structuredClone(next);return {revision:++rev}}};
  const workspace=createWorkspaceController({versions,propose:async()=>({})});await workspace.open('p');
  const host=document.querySelector('#host'),view=mountVisualEditor({document,container:host,workspace,onDraftChange:v=>dirty.push(v)});host.querySelector('details').open=true;host.querySelector('details').dispatchEvent(new Event('toggle'));
  const select=host.querySelector('.studio-ve-toolbar label:nth-child(2) select');select.value=String(find(files,'h2','Welcome').id);select.dispatchEvent(new Event('change'));
  const ta=host.querySelector('textarea');ta.value='New title';[...host.querySelectorAll('button')].find(x=>x.textContent==='Apply content').click();
  expect(stored['index.html']).toBe(main);expect(host.querySelector('iframe').srcdoc).toContain('New title');
  [...host.querySelectorAll('button')].find(x=>x.textContent==='Undo visual change').click();expect(host.querySelector('iframe').srcdoc).not.toContain('New title');
  [...host.querySelectorAll('button')].find(x=>x.textContent==='Redo visual change').click();expect(host.querySelector('iframe').srcdoc).toContain('New title');
  [...host.querySelectorAll('button')].find(x=>x.textContent==='Save visual changes').click();await new Promise(r=>setTimeout(r,0));
  expect(rev).toBe(2);expect(stored['index.html']).toContain('New title');expect(stored['index.html']).not.toContain('data-xs-visual-index');expect(dirty.at(-1)).toBe(false);
  document.documentElement.lang='sq';view.translate();expect(host.textContent).toContain('Editori vizual');view.dispose()
 });
});
it('keeps an existing cross-page anchor target selected instead of losing it',async()=>{
 const {internalTarget}=await import('../../assets/js/xsus-web/workspace/visual-editor.mjs');
 const f={'index.html':'<section id="home"></section>','nested/visits.html':'<section id="hours"></section>'};
 expect(internalTarget('index.html','nested/visits.html#hours',f)).toBe('nested/visits.html#hours');
 expect(internalTarget('nested/visits.html','../index.html#home',f)).toBe('index.html#home');
 expect(internalTarget('nested/visits.html','#hours',f)).toBe('nested/visits.html#hours');
 expect(internalTarget('index.html','nested/visits.html#missing',f)).toBe('');
});
