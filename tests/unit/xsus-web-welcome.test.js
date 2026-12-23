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
