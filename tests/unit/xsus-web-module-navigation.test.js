// @vitest-environment jsdom
import {readFileSync} from 'node:fs';
import {URL} from 'node:url';
import {describe,it,expect} from 'vitest';
import {bindModuleMenu} from '../../assets/js/xsus-web/navigation.js';
const source=path=>readFileSync(new URL('../../'+path,import.meta.url),'utf8');
describe('XSUS Web module navigation',()=>{
 it('exposes all module links, highlights the current module, and expands the mobile menu',()=>{
  const header=source('web.html').match(/<header\b[\s\S]*?<\/header>/)[0];document.body.innerHTML=header;
  const links=[...document.querySelectorAll('#module-nav a')];expect(links.map(a=>a.getAttribute('href'))).toEqual(['index.html','ai.html','app.html','web.html','game.html','logo.html','domain.html']);
  expect(links.filter(a=>a.getAttribute('aria-current')==='page').map(a=>a.getAttribute('href'))).toEqual(['web.html']);
  bindModuleMenu();const toggle=document.querySelector('.module-menu-toggle');toggle.click();expect(toggle.getAttribute('aria-expanded')).toBe('true');expect(toggle.closest('header').hasAttribute('data-menu-open')).toBe(true);
  toggle.click();expect(toggle.getAttribute('aria-expanded')).toBe('false');
 });
 it('does not hide navigation when the studio opens',()=>{
  const css=source('assets/css/xsus-web/page.css');expect(css).not.toMatch(/body:has\([^\n]*\)\s+\.module-nav\s*\{[^}]*display\s*:\s*none/);
  const header=source('assets/css/xsus-web/header.css');expect(header).toContain('.top[data-menu-open] .module-nav { display: grid');expect(header).toMatch(/@media \(max-width: 850px\)[\s\S]*?\.module-nav\s*\{\s*display: flex/);
 });
});
