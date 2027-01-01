// @vitest-environment jsdom
import {describe,it,expect,vi} from 'vitest';
import {mountUnifiedView} from '../../assets/js/xsus-web/workspace/unified-view.mjs';
import {inferWebsiteLanguage,suggestWebsiteName} from '../../assets/js/xsus-web/workspace/prompt-language.mjs';
import {websitePresets} from '../../assets/js/xsus-web/workspace/prompt-presets.mjs';
const request='Me bëj një web per muze. Ku shfaqen reklamat biletat dhe shitjet e biletave';
function fixture(draft){
 document.body.innerHTML='<select id="language"><option>en</option><option>sq</option><option>fr</option></select><section id="xsus-ai-workspace"></section>';
 document.documentElement.lang='en';
 const container=document.querySelector('#xsus-ai-workspace');
 let state={id:null,source:null,busy:false,dirty:false};
 const listeners=new Set(),calls=[];
 const workspace={snapshot:()=>state,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)}};
 const publish=()=>listeners.forEach(fn=>fn(state));
 const app={workspace,list:async()=>[],generate:async input=>{calls.push(input);state={id:'fixture',source:{revision:1,files:{'index.html':'<html><title>Kreu</title><body>Home fixture</body></html>','tickets.html':'<html><title>Biletat</title><body>Ticket fixture</body></html>','design.css':'body{color:black}'}},busy:false,dirty:false};publish();return {id:'fixture'}}};
 const view=mountUnifiedView({document,container,app,promptDrafts:draft?new Map([[null,draft]]):undefined});return {container,view,calls};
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
 it('shows five secondary examples below Generate, fills English instructions with a localized website target and never auto-generates',async()=>{
  const {container,view,calls}=fixture(),panel=container.querySelector('.studio-intelligence'),group=panel.querySelector('.studio-presets'),prompt=panel.querySelector('textarea');
  expect(group.previousElementSibling.textContent).toBe('Propose changes');
  expect([...group.querySelectorAll('button')].map(b=>b.textContent)).toEqual(['Restaurant','Online store','Bookings','Portfolio','Museum']);
  setLocale('sq');expect(group.getAttribute('aria-label')).toBe('Fillo me një model');
  expect([...group.querySelectorAll('button')].map(b=>b.textContent)).toEqual(['Restorant','Dyqan online','Rezervime','Portofol','Muze']);
  const shop=group.querySelector('[data-preset=shop]');shop.click();expect(prompt.value).toContain('online store');expect(prompt.value).toContain('Website language: Albanian (sq).');expect(prompt.value).toContain('No online payments');expect(shop.getAttribute('aria-pressed')).toBe('true');expect(calls).toHaveLength(0);
  group.querySelector('[data-preset=restaurant]').click();expect(prompt.value).toContain('restaurant');expect(shop.getAttribute('aria-pressed')).toBe('false');
  panel.querySelector('[data-copy=Generate]').click();await tick();expect(calls[0].language).toBe('sq');expect(calls[0].prompt).toContain('restaurant');expect(group.hidden).toBe(true);view.dispose();
 });
 it('uses the selected website language for every English quick prompt',async()=>{
  for(const preset of websitePresets)for(const locale of ['en','sq','fr']){
   const {container,view,calls}=fixture();const panel=container.querySelector('.studio-intelligence'),prompt=panel.querySelector('textarea');setLocale(locale);
   panel.querySelector('[data-preset='+preset.id+']').click();expect(prompt.value).toBe(preset.prompt[locale]);expect(inferWebsiteLanguage(prompt.value,'en')).toBe(locale);expect(calls).toHaveLength(0);
   panel.querySelector('[data-copy=Generate]').click();await tick();expect(calls[0].language).toBe(locale);expect(calls[0].prompt).toBe(preset.prompt[locale]);view.dispose();
  }
 });
 it('restores a saved English instruction draft with the chosen website language',async()=>{
  const saved=websitePresets[4].prompt.fr;const {container,view,calls}=fixture(saved);const panel=container.querySelector('.studio-intelligence');expect(panel.querySelector('textarea').value).toBe(saved);expect(panel.querySelector('select').value).toBe('fr');panel.querySelector('[data-copy=Generate]').click();await tick();expect(calls[0].language).toBe('fr');view.dispose();
 });
 it('updates untouched quick prompts when language changes but keeps manually edited prompts intact',()=>{
  const {container,view,calls}=fixture(),panel=container.querySelector('.studio-intelligence'),prompt=panel.querySelector('textarea'),select=panel.querySelector('select');
  panel.querySelector('[data-preset=booking]').click();setLocale('sq');expect(prompt.value).toBe(websitePresets[2].prompt.sq);expect(select.value).toBe('sq');
  select.value='fr';select.dispatchEvent(new Event('change'));expect(prompt.value).toBe(websitePresets[2].prompt.fr);
  prompt.value+=' Custom request.';prompt.dispatchEvent(new Event('input'));setLocale('en');expect(prompt.value.endsWith('Custom request.')).toBe(true);expect(select.value).toBe('fr');expect(calls).toHaveLength(0);view.dispose();
 });
 it('honors explicit website language and preserves typed instructions unless the user approves replacement',()=>{
  const {container,view,calls}=fixture(),panel=container.querySelector('.studio-intelligence'),group=panel.querySelector('.studio-presets'),prompt=panel.querySelector('textarea'),select=panel.querySelector('select');
  setLocale('sq');select.value='fr';select.dispatchEvent(new Event('change'));
  prompt.value='Custom unsaved instructions';prompt.dispatchEvent(new Event('input'));
  const confirm=vi.spyOn(window,'confirm').mockReturnValue(false);
  group.querySelector('[data-preset=museum]').click();expect(prompt.value).toBe('Custom unsaved instructions');
  confirm.mockReturnValue(true);group.querySelector('[data-preset=museum]').click();expect(prompt.value).toContain('museum');expect(prompt.value).toContain('Website language: French (fr).');expect(select.value).toBe('fr');expect(calls).toHaveLength(0);
  setLocale('fr');expect(group.getAttribute('aria-label')).toBe('Commencez avec un modèle');expect(group.querySelector('[data-preset=shop]').textContent).toBe('Boutique en ligne');
  expect(prompt.value).toContain('museum');expect(prompt.value).toContain('Website language: French (fr).');confirm.mockRestore();view.dispose();
 });
});
it('uses the exact explicitly declared project name rather than a generic category',()=>{
 expect(suggestWebsiteName('Create a complete modern website.\n\nPROJECT NAME:\nAlbanian Cultural Center Belgium\n\nWEBSITE STRUCTURE:\n1. HERO SECTION','en')).toBe('Albanian Cultural Center Belgium')
});

it('respects the customer’s natural brand and a website-language declaration after the opening paragraph',async()=>{
 const prompt='Create a premium, modern website for NOVA BLOOM, a fictional floral design and event decoration studio.\n\nWebsite language: Albanian (sq).\n\nDesign: Elegant editorial style, ivory backgrounds, deep forest green, champagne gold accents.\nPages: Kreu, Rreth nesh, Shërbimet, Galeria, Rezervime, Kontakt.';
 expect(inferWebsiteLanguage(prompt,'en')).toBe('sq');expect(suggestWebsiteName(prompt,'sq')).toBe('NOVA BLOOM');
 const {container,view,calls}=fixture();
 try{
  const panel=container.querySelector('.studio-intelligence');panel.querySelector('textarea').value=prompt;panel.querySelector('[data-copy=Generate]').click();await tick();
  expect(calls[0]).toEqual({name:'NOVA BLOOM',language:'sq',prompt});
 }finally{view.dispose()}
});
it('recognizes new proper brand names and does not override explicit project language',async()=>{
 expect(suggestWebsiteName('Create a website for Willow Atelier, a floral design studio.','en')).toBe('Willow Atelier');
 expect(suggestWebsiteName('Krijo një website për Arta Lule, një studio dekorimi.','sq')).toBe('Arta Lule');
 expect(suggestWebsiteName('Créez un site pour Atelier Rosier, une boutique.','fr')).toBe('Atelier Rosier');
 expect(suggestWebsiteName('Create a website for a restaurant, a modern business.','en')).toBe('Restaurant');
 expect(inferWebsiteLanguage('Create a studio.\nWebsite language: French (fr).','sq')).toBe('fr');
 expect(inferWebsiteLanguage('Create a site.\nWebsite language: French (fr).\nWebsite language: Albanian (sq).','en')).toBe('en');
 const {container,view,calls}=fixture();
 try{
  const panel=container.querySelector('.studio-intelligence');panel.querySelector('textarea').value='Create a website for Willow Atelier, a floral design studio.\nWebsite language: Albanian (sq).';
  const selector=panel.querySelector('select');selector.value='fr';selector.dispatchEvent(new Event('change'));
  panel.querySelector('[data-copy=Generate]').click();await tick();expect(calls[0].language).toBe('fr');
 }finally{view.dispose()}
});
