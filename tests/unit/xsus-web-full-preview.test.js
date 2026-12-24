// @vitest-environment jsdom
import {describe,it,expect,vi} from 'vitest';
import {mountWorkspaceView} from '../../assets/js/xsus-web/workspace/workspace-view.mjs';
import {fullPreviewGeometry} from '../../assets/js/xsus-web/workspace/full-preview-view.mjs';
const source={'index.html':'<html><title>Home</title><body>Home <script>alert(1)</script><a href="https://example.invalid">outside</a><form action="/submit"></form></body></html>','contact.html':'<html><title>Contact</title><body>Contact fixture</body></html>','style.css':'body{color:black}'};
function fixture(){
 document.documentElement.lang='sq';document.body.innerHTML='<div id="container"></div>';
 const container=document.querySelector('#container'),calls=[],listeners=new Set();
 let state={id:'a',revision:2,source:{revision:1,files:source},busy:false,dirty:false};
 const workspace={snapshot:()=>state,subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)},edit(...args){calls.push(args)},save(){calls.push('save')}};
 const view=mountWorkspaceView({document,container,workspace});view.translate();
 const dialog=document.querySelector('dialog.xsus-full-preview');
 dialog.showModal=()=>dialog.setAttribute('open','');dialog.close=()=>{dialog.removeAttribute('open');dialog.dispatchEvent(new Event('close'))};
 const surface=dialog.querySelector('.xsus-full-preview-surface');Object.defineProperty(surface,'clientWidth',{value:700});Object.defineProperty(surface,'clientHeight',{value:500});
 const toolbar=container.querySelector('.studio-preview-toolbar'),full=toolbar.querySelector('.studio-full-preview-button');
 const set=(el,v)=>{el.value=v;el.dispatchEvent(new Event('change'))};
 return {container,dialog,toolbar,full,calls,view,set,change(p){state={...state,...p};for(const fn of listeners)fn(state)}};
}
describe('XSUS Web full screen read-only preview',()=>{
 it('fits true 1280/768/390 device widths instead of shrinking the inner viewport',()=>{
  const g=fullPreviewGeometry('desktop',360,600);
  expect(g.width).toBe(1280);expect(g.displayWidth).toBe(360);expect(g.height).toBe(Math.floor(600/g.scale));
  expect(fullPreviewGeometry('tablet',1000,600)).toEqual({width:768,height:600,scale:1,displayWidth:768,displayHeight:600});
  expect(fullPreviewGeometry('mobile',700,500).width).toBe(390);expect(fullPreviewGeometry('missing',700,500)).toBeNull();expect(fullPreviewGeometry('toString',700,500)).toBeNull();
 });
 it('opens the current saved page/device, changes preview independently, keeps sandboxing and closes without writing',()=>{
  const f=fixture(),[page,device]=f.toolbar.querySelectorAll('select');
  f.set(page,'contact.html');f.set(device,'tablet');const original=f.container.querySelector('iframe');
  expect(f.full.textContent).toBe('Parapamje në ekran të plotë');f.full.click();
  expect(f.dialog.open).toBe(true);expect(f.dialog.getAttribute('aria-label')).toBe('Parapamje në ekran të plotë');
  const [dialogPage,dialogDevice]=f.dialog.querySelectorAll('select');expect(dialogPage.value).toBe('contact.html');expect(dialogDevice.value).toBe('tablet');
  const frame=f.dialog.querySelector('iframe');expect(frame.getAttribute('sandbox')).toBe('');expect(frame.getAttribute('referrerpolicy')).toBe('no-referrer');expect(frame.srcdoc).toContain('Contact fixture');expect(frame.style.width).toBe('768px');
  f.set(dialogPage,'index.html');f.set(dialogDevice,'mobile');expect(frame.style.width).toBe('390px');expect(frame.srcdoc).toContain('Home');expect(frame.srcdoc).not.toContain('alert(1)');expect(frame.srcdoc).not.toContain('https://example.invalid');expect(frame.srcdoc).not.toContain('<form');
  expect(page.value).toBe('contact.html');expect(device.value).toBe('tablet');expect(original.srcdoc).toContain('Contact fixture');
  f.dialog.dispatchEvent(new Event('cancel',{cancelable:true}));expect(f.dialog.open).toBe(false);expect(f.dialog.querySelector('iframe')).toBeNull();expect(document.activeElement).toBe(f.full);expect(f.calls).toEqual([]);f.view.dispose();
 });
 it('fails closed with an unsaved draft, closes when the project changes, restores the modal after refresh, and disposes it completely',()=>{
  const f=fixture();f.full.click();expect(f.dialog.open).toBe(true);
  f.change({id:'b',revision:3});expect(f.dialog.open).toBe(false);expect(f.dialog.querySelector('iframe')).toBeNull();
  f.change({dirty:true});expect(f.full.disabled).toBe(true);f.full.click();expect(f.dialog.open).toBe(false);
  f.change({dirty:false});expect(f.full.disabled).toBe(false);f.full.click();expect(f.dialog.open).toBe(true);
  document.documentElement.lang='fr';f.view.translate();expect(f.dialog.getAttribute('aria-label')).toBe('Aperçu plein écran');
  f.dialog.querySelector('.xsus-full-preview-close').click();expect(f.dialog.open).toBe(false);f.view.dispose();expect(document.querySelector('dialog.xsus-full-preview')).toBeNull();expect(f.calls).toEqual([]);
 });
});
