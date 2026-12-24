// @vitest-environment jsdom
import {describe,it,expect,vi} from 'vitest';
import {mountUnifiedView} from '../../assets/js/xsus-web/workspace/unified-view.mjs';
import {inferWebsiteLanguage,suggestWebsiteName} from '../../assets/js/xsus-web/workspace/prompt-language.mjs';
const request='Me bëj një web per muze. Ku shfaqen reklamat biletat dhe shitjet e biletave';
function fixture(){
 document.body.innerHTML='<select id="language"><option>en</option><option>sq</option><option>fr</option></select><section id="xsus-ai-workspace"></section>';
 document.documentElement.lang='en';
 const container=document.querySelector('#xsus-ai-workspace');
 let state={id:null,source:null,busy:false,dirty:false};
 const listeners=new Set(),calls=[];
 const workspace={snapshot:()=>state,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)}};
 const publish=()=>listeners.forEach(fn=>fn(state));
 const app={workspace,list:async()=>[],generate:async input=>{calls.push(input);state={id:'fixture',source:{revision:1,files:{'index.html':'<html><title>Kreu</title><body>Home fixture</body></html>','tickets.html':'<html><title>Biletat</title><body>Ticket fixture</body></html>','design.css':'body{color:black}'}},busy:false,dirty:false};publish();return {id:'fixture'}}};
 const view=mountUnifiedView({document,container,app});return {container,view,calls};
}
const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
describe('Web Studio focused preview',()=>{
 it('infers Albanian from the exact museum request, with neutral fallback',()=>{
  expect(inferWebsiteLanguage(request,'en')).toBe('sq');expect(suggestWebsiteName(request,'sq')).toBe('Muzeu');
  expect(inferWebsiteLanguage('Museum','fr')).toBe('fr');expect(inferWebsiteLanguage('Créer un site pour un musée avec des billets','en')).toBe('fr');
 });
 it('generates with inferred language and leaves code collapsed while preview pages are switchable',async()=>{
  const {container,view,calls}=fixture();
  const panel=container.querySelector('.studio-intelligence');panel.querySelector('textarea').value=request;panel.querySelector('button').click();await tick();
  expect(calls[0].language).toBe('sq');expect(calls[0].name).toBe('Muzeu');
  const code=container.querySelector('.studio-code-panel');expect(code.open).toBe(false);expect(code.querySelector('textarea')).not.toBeNull();
  const pages=container.querySelector('.studio-preview-toolbar select');expect([...pages.options].map(x=>x.value)).toEqual(['index.html','tickets.html']);
  const iframe=container.querySelector('.studio-preview-surface iframe');expect(iframe.srcdoc).toContain('Home fixture');
  pages.value='tickets.html';pages.dispatchEvent(new Event('change'));
  expect(container.querySelector('.studio-preview-surface iframe').srcdoc).toContain('Ticket fixture');
  expect(code.querySelector('textarea').value).toContain('Home fixture');view.dispose();
 });
 it('honors an explicit generation language choice',async()=>{
  const {container,view,calls}=fixture();
  const panel=container.querySelector('.studio-intelligence');panel.querySelector('textarea').value=request;
  const selector=panel.querySelector('select');selector.value='fr';selector.dispatchEvent(new Event('change'));
  panel.querySelector('button').click();await tick();expect(calls[0].language).toBe('fr');view.dispose();
 });
});

describe('Quick start website examples',()=>{
 const setLocale=lang=>{document.documentElement.lang=lang;document.querySelector('#language').dispatchEvent(new Event('change'))};
 it('shows five secondary examples below Generate, fills a real localized prompt and never auto-generates',async()=>{
  const {container,view,calls}=fixture(),panel=container.querySelector('.studio-intelligence'),group=panel.querySelector('.studio-presets'),prompt=panel.querySelector('textarea');
  expect(group.previousElementSibling.textContent).toBe('Propose changes');
  expect([...group.querySelectorAll('button')].map(b=>b.textContent)).toEqual(['Restaurant','Online store','Bookings','Portfolio','Museum']);
  setLocale('sq');expect(group.getAttribute('aria-label')).toBe('Fillo me një model');
  expect([...group.querySelectorAll('button')].map(b=>b.textContent)).toEqual(['Restorant','Dyqan online','Rezervime','Portofol','Muze']);
  const shop=group.querySelector('[data-preset=shop]');shop.click();expect(prompt.value).toMatch(/dyqan online/);expect(prompt.value).toContain('pa pagesa online');expect(shop.getAttribute('aria-pressed')).toBe('true');expect(calls).toHaveLength(0);
  group.querySelector('[data-preset=restaurant]').click();expect(prompt.value).toContain('restorant');expect(shop.getAttribute('aria-pressed')).toBe('false');
  panel.querySelector('[data-copy=Generate]').click();await tick();expect(calls[0].language).toBe('sq');expect(calls[0].prompt).toContain('restorant');expect(group.hidden).toBe(true);view.dispose();
 });
 it('honors explicit website language and preserves typed instructions unless the user approves replacement',()=>{
  const {container,view,calls}=fixture(),panel=container.querySelector('.studio-intelligence'),group=panel.querySelector('.studio-presets'),prompt=panel.querySelector('textarea'),select=panel.querySelector('select');
  setLocale('sq');select.value='fr';select.dispatchEvent(new Event('change'));
  prompt.value='Custom unsaved instructions';prompt.dispatchEvent(new Event('input'));
  const confirm=vi.spyOn(window,'confirm').mockReturnValue(false);
  group.querySelector('[data-preset=museum]').click();expect(prompt.value).toBe('Custom unsaved instructions');
  confirm.mockReturnValue(true);group.querySelector('[data-preset=museum]').click();expect(prompt.value).toContain('musée');expect(select.value).toBe('fr');expect(calls).toHaveLength(0);
  setLocale('fr');expect(group.getAttribute('aria-label')).toBe('Commencez avec un modèle');expect(group.querySelector('[data-preset=shop]').textContent).toBe('Boutique en ligne');
  expect(prompt.value).toContain('musée');confirm.mockRestore();view.dispose();
 });
});
it('uses the exact explicitly declared project name rather than a generic category',()=>{
 expect(suggestWebsiteName('Create a complete modern website.\n\nPROJECT NAME:\nAlbanian Cultural Center Belgium\n\nWEBSITE STRUCTURE:\n1. HERO SECTION','en')).toBe('Albanian Cultural Center Belgium')
});
