// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {mountUnifiedView} from '../../assets/js/xsus-web/workspace/unified-view.mjs';
import {websitePresets} from '../../assets/js/xsus-web/workspace/prompt-presets.mjs';

const html=readFileSync('web.html','utf8');
const evidence=JSON.parse(readFileSync('assets/xsus-web/gallery/evidence.json','utf8'));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const tick=()=>new Promise(r=>setTimeout(r,0));
describe('XSUS Web generated examples gallery',()=>{
 it('shows three actual exported screenshot assets after the builder, with correct page counts and login fallback',()=>{
  const parsed=new DOMParser().parseFromString(html,'text/html'),gallery=parsed.querySelector('#studio-gallery');
  expect(gallery.previousElementSibling.id).toBe('xsus-ai-workspace');
  const cards=[...gallery.querySelectorAll('a[data-gallery-preset]')];expect(cards.map(a=>a.dataset.galleryPreset)).toEqual(['restaurant','shop','portfolio']);
  for(const [i,card] of cards.entries()){
   const sample=evidence.examples[i],img=card.querySelector('img');
   expect(websitePresets.some(x=>x.id===card.dataset.galleryPreset)).toBe(true);
   expect(card.getAttribute('href')).toBe('auth.html');
   expect(img.getAttribute('src')).toBe(sample.image);
   expect(hash(readFileSync(sample.image))).toBe(sample.screenshotSha256);
   expect(img.getAttribute('loading')).toBe('lazy');
   expect(img.getAttribute('width')).toBe(String(sample.viewport.width));
   expect(img.getAttribute('height')).toBe(String(sample.viewport.height));
   expect(card.querySelector('p [lang=en]').textContent).toContain(sample.pages.length+' pages');
   expect([...card.querySelector('h3').querySelectorAll('[lang]')].map(e=>e.lang)).toEqual(['en','sq','fr']);
  }
 });
 it('uses the same localized prompt as the quick-start controls, does not generate automatically, and restores the fallback when the workspace closes',async()=>{
  document.documentElement.lang='sq';
  document.body.innerHTML='<section id="xsus-ai-workspace"></section>'+new DOMParser().parseFromString(html,'text/html').querySelector('#studio-gallery').outerHTML;
  let state={id:null,source:null,busy:false,dirty:false},calls=[];const listeners=new Set();
  const workspace={snapshot:()=>state,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)}};
  const app={workspace,list:async()=>[],generate:async input=>{calls.push(input);state={id:'fixture',source:{revision:1,files:{'index.html':'<html><title>Fixture</title><body>Fixture</body></html>'}},busy:false,dirty:false};listeners.forEach(fn=>fn(state));return {id:'fixture'}}};
  const view=mountUnifiedView({document,container:document.getElementById('xsus-ai-workspace'),app});
  const gallery=document.querySelector('#studio-gallery'),card=gallery.querySelector('[data-gallery-preset=shop]'),field=document.querySelector('.studio-intelligence textarea');
  expect(card.getAttribute('href')).toBe('#xsus-ai-workspace');
  card.click();expect(field.value).toBe(websitePresets.find(x=>x.id==='shop').prompt.sq);expect(calls).toHaveLength(0);
  document.querySelector('.studio-intelligence [data-copy=Generate]').click();await tick();expect(calls).toHaveLength(1);expect(gallery.hidden).toBe(true);
  view.dispose();expect(gallery.hidden).toBe(false);expect(card.getAttribute('href')).toBe('auth.html');
 });
});
