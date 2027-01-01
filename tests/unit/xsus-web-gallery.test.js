// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {mountUnifiedView} from '../../assets/js/xsus-web/workspace/unified-view.mjs';
import {galleryPresets} from '../../assets/js/xsus-web/workspace/gallery-presets.mjs';

const html=readFileSync('web.html','utf8');
const evidence=JSON.parse(readFileSync('assets/xsus-web/gallery/evidence.json','utf8'));
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const tick=()=>new Promise(r=>setTimeout(r,0));
describe('XSUS Web generated examples gallery',()=>{
 it('shows three current engine exports and six preserved design examples after the builder, with correct page counts and login fallback',()=>{
  const parsed=new DOMParser().parseFromString(html,'text/html'),gallery=parsed.querySelector('#studio-gallery');
  expect(gallery.previousElementSibling.id).toBe('xsus-ai-workspace');
  const cards=[...gallery.querySelectorAll('a[data-gallery-preset]')];expect(cards.map(a=>a.dataset.galleryPreset)).toEqual(['ember','lumen','verde','oro','lune','mare','forma','veloce','flux']);
  expect(gallery.querySelector('.studio-gallery-more').open).toBe(false);
  for(const [i,card] of cards.entries()){
   const sample=evidence.examples[i],tile=card.closest('article'),img=tile.querySelector('img');
   const path='assets/xsus-web/gallery/'+sample.preset;
   expect(tile.querySelector('.studio-gallery-image').getAttribute('href')).toBe(path+'/index.html');
   expect(hash(readFileSync(path+'/index.html'))).toBe(sample.homeSha256);
   expect(hash(readFileSync(path+'.zip'))).toBe(sample.downloadSha256);
   for(const page of sample.pages) expect(readFileSync(path+'/'+page,'utf8')).toMatch(/<main\b/);
   expect(galleryPresets.some(x=>x.id===card.dataset.galleryPreset)).toBe(true);
   expect(card.getAttribute('href')).toBe('auth.html');
   expect(img.getAttribute('src')).toBe(sample.image);
   expect(hash(readFileSync(sample.image))).toBe(sample.screenshotSha256);
   const mobile=tile.querySelector('.studio-gallery-phone img');expect(mobile.getAttribute('src')).toBe(sample.mobileImage);expect(hash(readFileSync(sample.mobileImage))).toBe(sample.mobileScreenshotSha256);expect(mobile.getAttribute('width')).toBe(String(sample.mobileViewport.width));expect(mobile.getAttribute('height')).toBe(String(sample.mobileViewport.height));expect(mobile.getAttribute('alt')).toBe('');expect(mobile.getAttribute('loading')).toBe('lazy');expect(img.closest('.studio-gallery-monitor')).not.toBeNull();
   expect(img.getAttribute('loading')).toBe('lazy');
   expect(img.getAttribute('width')).toBe(String(sample.viewport.width));
   expect(img.getAttribute('height')).toBe(String(sample.viewport.height));
   expect(tile.querySelector('p [lang=en]').textContent).toContain(sample.pages.length+' pages');
   if(sample.originalPrompt){
    expect(galleryPresets.find(x=>x.id===sample.preset).prompt.en).toBe(sample.originalPrompt);
    expect(readFileSync(path+'/prompt.txt','utf8').trim()).toBe(sample.originalPrompt);
    expect(tile.querySelector('.studio-gallery-prompt')).not.toBeNull();
    for(const page of sample.pages){const doc=new DOMParser().parseFromString(readFileSync(path+'/'+page,'utf8'),'text/html');expect(doc.querySelector('meta[name=robots]').content).toBe('noindex,follow');expect(doc.querySelector('meta[http-equiv=Content-Security-Policy]').content).toContain("form-action 'none'");for(const form of doc.querySelectorAll('form'))expect(form.querySelector('fieldset').disabled).toBe(true)}
   }
   expect([...tile.querySelector('h3').querySelectorAll('[lang]')].map(e=>e.lang)).toEqual(['en','sq','fr']);
  }
 });
 it('uses the localized gallery prompt, does not generate automatically, and restores the fallback when the workspace closes',async()=>{
  document.documentElement.lang='sq';
  document.body.innerHTML='<section id="xsus-ai-workspace"></section>'+new DOMParser().parseFromString(html,'text/html').querySelector('#studio-gallery').outerHTML;
  let state={id:null,source:null,busy:false,dirty:false},calls=[];const listeners=new Set();
  const workspace={snapshot:()=>state,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)}};
  const app={workspace,list:async()=>[],generate:async input=>{calls.push(input);state={id:'fixture',source:{revision:1,files:{'index.html':'<html><title>Fixture</title><body>Fixture</body></html>'}},busy:false,dirty:false};listeners.forEach(fn=>fn(state));return {id:'fixture'}}};
  const view=mountUnifiedView({document,container:document.getElementById('xsus-ai-workspace'),app});
  const gallery=document.querySelector('#studio-gallery'),card=gallery.querySelector('[data-gallery-preset=lune]'),field=document.querySelector('.studio-intelligence textarea');
  expect(card.getAttribute('href')).toBe('#xsus-ai-workspace');
  for(const preset of galleryPresets){gallery.querySelector('[data-gallery-preset='+preset.id+']').click();expect(field.value).toBe(preset.prompt.sq)}expect(calls).toHaveLength(0);
  document.querySelector('.studio-intelligence [data-copy=Generate]').click();await tick();expect(calls).toHaveLength(1);expect(gallery.hidden).toBe(true);
  view.dispose();expect(gallery.hidden).toBe(false);expect(card.getAttribute('href')).toBe('auth.html');
 });
});
