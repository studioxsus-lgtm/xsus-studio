// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {mountUnifiedView} from '../../assets/js/xsus-web/workspace/unified-view.mjs';
import {inferWebsiteLanguage,suggestWebsiteName} from '../../assets/js/xsus-web/workspace/prompt-language.mjs';
const request='Me bëj një web per muze. Ku shfaqen reklamat biletat dhe shitjet e biletave';
function fixture(){
 document.body.innerHTML='<section id="xsus-ai-workspace"></section>';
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
