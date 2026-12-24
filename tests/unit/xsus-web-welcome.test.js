// @vitest-environment jsdom
import {readFileSync} from 'node:fs';
import {URL} from 'node:url';
import {describe,it,expect} from 'vitest';

const source=path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');

describe('XSUS Web welcome',()=>{
 it('places a translated, non-interactive introduction directly before the existing generator',()=>{
  const html=source('web.html');
  document.body.innerHTML=html.match(/<main>[\s\S]*?<\/main>/)[0];
  const hero=document.querySelector('.studio-welcome');
  expect(hero.nextElementSibling.id).toBe('xsus-ai-workspace');
  expect(hero.getAttribute('aria-labelledby')).toBe(hero.querySelector('h1').id);
  for(const node of [hero.querySelector('h1'),hero.querySelector('p')]){
   expect([...node.querySelectorAll('span[lang]')].map(span=>span.lang)).toEqual(['en','sq','fr']);
   expect([...node.querySelectorAll('span[lang]')].every(span=>span.textContent.trim().length>0)).toBe(true);
  }
  expect(hero.querySelectorAll('button,input,textarea,a')).toHaveLength(0);
  expect(hero.querySelector('h1 [lang=en]').textContent).toBe('Your vision. Your website.');
 });
 it('keeps the existing workspace hidden by default and scopes welcome styling to the active workspace',()=>{
  expect(source('web.html')).toContain('assets/css/xsus-web/page.css?v=9');
  const css=source('assets/css/xsus-web/page.css');
  expect(css).toContain('.studio-welcome{display:none}');
  expect(css).toContain('main:has(>#xsus-ai-workspace:not([hidden]))>.studio-welcome');
  for(const lang of ['sq','fr'])expect(css).toContain('html[lang="'+lang+'"] .studio-welcome [lang="'+lang+'"]');
  expect(css).toContain('html:not([lang="sq"]):not([lang="fr"]) .studio-welcome [lang="en"]');
 });
});

describe('XSUS Web three-step guide',()=>{
 it('places a non-interactive, localized ordered guide below the generated gallery',()=>{
  const html=source('web.html');
  document.body.innerHTML=html.match(/<main>[\s\S]*?<\/main>/)[0];
  const guide=document.querySelector('#studio-how');
  expect(guide.previousElementSibling.id).toBe('studio-gallery');
  expect(guide.getAttribute('aria-labelledby')).toBe(guide.querySelector('h2').id);
  const items=[...guide.querySelectorAll('ol>li')];expect(items).toHaveLength(3);
  expect(items.map(x=>x.querySelector('h3 [lang=sq]').textContent)).toEqual(['Përshkruaj idenë','Personalizo','Publiko']);
  for(const node of [guide.querySelector('h2'),...items.flatMap(el=>[el.querySelector('h3'),el.querySelector('p')])]){
   expect([...node.querySelectorAll('span[lang]')].map(span=>span.lang)).toEqual(['en','sq','fr']);
  }
  expect(guide.querySelectorAll('a,button,input,textarea,select')).toHaveLength(0);
  expect(items[2].querySelector('p [lang=en]').textContent).toContain('approve publication');
 });
 it('uses the guide only on the landing view and preserves responsive one-column layout',()=>{
  const html=source('web.html'),css=source('assets/css/xsus-web/gallery.css');
  expect(html).toContain('gallery.css?v=2');
  expect(css).toContain('main:has(#xsus-ai-workspace .studio-has-source)>.studio-how{display:none!important}');
  expect(css).toContain('.studio-how-steps{grid-template-columns:minmax(0,1fr)');
 });
});
