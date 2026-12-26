// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {suggestWebsiteName} from '../../assets/js/xsus-web/workspace/prompt-language.mjs';
import {publicBrand,renamePublicBrand,coverSource,removeCover,hasCover} from '../../assets/js/xsus-web/workspace/visual-identity.mjs';
import {inspectVisualPage,editVisualElement} from '../../assets/js/xsus-web/workspace/visual-editor.mjs';
import {createBrowserPreview} from '../../assets/js/xsus-web/workspace/browser-preview.mjs';
import {createWorkspaceController} from '../../assets/js/xsus-web/workspace/workspace-controller.mjs';
import {mountVisualIdentity} from '../../assets/js/xsus-web/workspace/visual-identity-view.mjs';
const jpeg='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAoHBwgHBgoICAgLCgoLDhgQDg0NDh0VFhEYIx8lJCIfIiEmKzcvJik0KSEiMEExNDk7Pj4+JS5ESUM8SDc9Pjv/2wBDAQoLCw4NDhwQEBw7KCIoOzs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozs7Ozv/wAARCAAQABADASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwDJoooryT6Q/9k=';
const source=(page)=>'<!doctype html><html lang="sq"><head><title>'+page+'</title></head><body><header><strong>Old name</strong><nav><a href="index.html">Home</a></nav></header><main><h1>'+page+'</h1><section><h2>Hero</h2><div class="xs-hero-art xs-art-restaurant" aria-hidden="true"><span></span><span></span><span></span></div></section></main><footer><p>Old name</p></footer></body></html>';
const files={'index.html':source('Home'),'contact.html':source('Contact'),'design.css':'body{color:black}'};
describe('XSUS Web V3 visual identity',()=>{
 it('generates sector-aware names and does not copy the command',()=>{
  expect(suggestWebsiteName('Krijo një website modern në shqip për një restorant italian, me 5 faqe','sq')).toBe('Restorant italian');
  expect(suggestWebsiteName('Create a website for a restaurant named "Bella Italia"','en')).toBe('Bella Italia');
  expect(suggestWebsiteName('Créez un site pour une école','fr')).toBe('École');
 });
 it('renames all public headers and matching footers without changing routes or original files',()=>{
  const edited=renamePublicBrand(files,'Bella & Italia');expect(publicBrand(edited)).toBe('Bella & Italia');expect(publicBrand(files)).toBe('Old name');
  expect(edited['contact.html']).toContain('<strong>Bella &amp; Italia</strong>');expect(edited['contact.html']).toContain('<h1>Contact</h1>');expect(edited['contact.html']).toContain('href="index.html"');
  const seo={...files,'index.html':files['index.html'].replace('<title>Home</title>','<title>Home | Old name</title>')};expect(renamePublicBrand(seo,'Bella Italia')['index.html']).toContain('<title>Home | Bella Italia</title>');
 });
 it('adds and replaces a validated JPEG, retains alt in preview, removes without touching other pages',()=>{
  const edited=coverSource(files,'index.html',jpeg,'Photo & description');expect(hasCover(edited,'index.html')).toBe(true);
  expect(edited['index.html']).not.toContain('aria-hidden="true"><span>');expect(edited['contact.html']).toBe(files['contact.html']);
  const replaced=coverSource(edited,'index.html',jpeg,'New photo');expect((replaced['index.html'].match(/xs-owner-cover/g)||[]).length).toBe(1);
  document.body.innerHTML='<div id="preview"></div>';const host=document.querySelector('#preview'),preview=createBrowserPreview({document,container:host,files:replaced});
  expect(host.querySelector('iframe').srcdoc).toContain(jpeg);expect(host.querySelector('iframe').srcdoc).toContain('alt="New photo"');preview.dispose();
  const removed=removeCover(replaced,'index.html');expect(hasCover(removed,'index.html')).toBe(false);expect(removed['index.html']).toContain('aria-hidden="true"');
  expect(()=>coverSource(files,'index.html','data:image/svg+xml;base64,AAAA','Bad')).toThrow();
 });
 it('replaces and removes a photo after visual frame styling without duplicating it',()=>{
  let next=coverSource(files,'index.html',jpeg,'Original');
  const img=inspectVisualPage(next,'index.html').find(x=>x.tag==='img');
  next=editVisualElement(next,'index.html',img.id,{kind:'style',group:'image-frame',value:'square'});
  expect(next['index.html']).toContain('xs-ve-image-frame-square');
  expect(()=>editVisualElement(next,'index.html',img.id,{kind:'style',group:'size',value:'xl'})).toThrow();
  next=coverSource(next,'index.html',jpeg,'Replacement');
  expect(next['index.html']).toContain('alt="Replacement"');expect(next['index.html']).toContain('xs-ve-image-frame-square');expect((next['index.html'].match(/xs-owner-cover/g)||[]).length).toBe(1);
  next=removeCover(next,'index.html');expect(hasCover(next,'index.html')).toBe(false)
 });
 it('saves public identity without mutating original, enforces exact source and server revision',async()=>{
  let rev=1,stored=structuredClone(files);
  const versions={list:async()=>({revision:rev,versions:[]}),get:async()=>({files:stored}),save:async(id,next,expected)=>{expect(expected).toBe(rev);stored=structuredClone(next);return {revision:++rev}}};
  const workspace=createWorkspaceController({versions,propose:async()=>({})});await workspace.open('p');
  const next=renamePublicBrand(files,'Bella Italia');await workspace.replaceAndSave(next,0,1);expect(workspace.snapshot().revision).toBe(2);expect(publicBrand(stored)).toBe('Bella Italia');
  expect(()=>workspace.replaceAndSave(next,0,1)).toThrow('Revision conflict');
  await workspace.replaceAndSave(coverSource(stored,'index.html',jpeg,'Test raster'),0,2);
  expect(workspace.snapshot().revision).toBe(3);expect(hasCover(stored,'index.html')).toBe(true);
 });
 it('renders actual public-name workflow and localizes the photo controls',async()=>{
  document.body.innerHTML='<div id="host"></div>';document.documentElement.lang='en';let rev=1,stored=structuredClone(files);
  const versions={list:async()=>({revision:rev,versions:[]}),get:async()=>({files:stored}),save:async(id,next)=>{stored=structuredClone(next);return {revision:++rev}}};
  const workspace=createWorkspaceController({versions,propose:async()=>({})});await workspace.open('p');
  const host=document.querySelector('#host'),view=mountVisualIdentity({document,container:host,workspace});
  host.querySelector('details').open=true;const input=host.querySelector('input');input.value='Bella Italia';input.dispatchEvent(new Event('input'));
  [...host.querySelectorAll('button')].find(x=>x.textContent==='Save public name').click();await new Promise(r=>setTimeout(r,0));expect(publicBrand(stored)).toBe('Bella Italia');
  document.documentElement.lang='sq';view.translate();expect(host.textContent).toContain('Dizajni dhe fotot');view.dispose()
 });
});
it('creates the first preview document directly at the selected page and device',()=>{
 document.body.innerHTML='<div id="preview"></div>';
 const host=document.querySelector('#preview'),view=createBrowserPreview({document,container:host,files:{'index.html':'<html><body>HOME</body></html>','archive.html':'<html><body>ARCHIVE</body></html>'},initialPage:'archive.html',initialDevice:'mobile'});
 expect(view.initial.page).toBe('archive.html');expect(view.initial.width).toBe(390);
 expect(host.querySelector('iframe').srcdoc).toContain('ARCHIVE');expect(host.querySelector('iframe').srcdoc).not.toContain('HOME');view.dispose()
});
it('recognizes, replaces and removes an AI stock cover and its disclosure without leaving stale dimensions',()=>{
 const stock='<figure class="xs-owner-cover xs-ai-stock"><img src="'+jpeg+'" alt="AI stock" width="720" height="480" loading="eager" decoding="async" fetchpriority="high"><figcaption>AI-generated illustration · not a photo of this business</figcaption></figure>';
 for(const inline of [false,true]){
  const original=files['index.html'];const inserted=inline?original.replace(' aria-hidden="true"','').replace('<span></span></div>','<span></span>'+stock+'</div>'):original.replace('</section>','</section>'+stock);
  const generated={...files,'index.html':inserted};expect(hasCover(generated,'index.html')).toBe(true);
  const replaced=coverSource(generated,'index.html',jpeg,'Owner photo');expect(replaced['index.html']).not.toContain('xs-ai-stock');expect(replaced['index.html']).not.toContain('AI-generated illustration');expect(replaced['index.html']).not.toContain('width="720"');expect(replaced['index.html']).toContain('alt="Owner photo"');expect((replaced['index.html'].match(/xs-owner-cover/g)||[]).length).toBe(1);
  expect(removeCover(generated,'index.html')['index.html']).toBe(original);expect(removeCover(replaced,'index.html')['index.html']).toBe(original);expect(replaced['contact.html']).toBe(files['contact.html']);
 }
});
