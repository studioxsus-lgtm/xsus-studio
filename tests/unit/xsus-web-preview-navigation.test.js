// @vitest-environment jsdom
import {describe,it,expect} from 'vitest';
import {createBrowserPreview,previewLinkTarget} from '../../assets/js/xsus-web/workspace/browser-preview.mjs';
const files={
 'index.html':'<html><body><h1>Home</h1><nav><a href="rreth-nesh.html" target="_top" onclick="evil()">Rreth nesh</a><a href="nested/catalog.html#products">Katalogu</a><a href="https://example.invalid" data-xs-preview-nav="1">Outside</a><a href="javascript:evil()">Script</a><a href="missing.html">Missing</a><a href="//example.invalid">External</a></nav><script>evil()</script><form action="/submit"><input><button>Send</button></form></body></html>',
 'rreth-nesh.html':'<html><body><h1>Kush jemi</h1><a href="index.html">Kreu</a></body></html>',
 'nested/catalog.html':'<html><body><h1 id="products">Products</h1><a href="../index.html">Kreu</a></body></html>'
};
describe('Isolated project link navigation',()=>{
 it('resolves only existing in-project HTML links',()=>{
  const pages=Object.keys(files);
  expect(previewLinkTarget('./rreth-nesh.html','index.html',pages)).toEqual({path:'rreth-nesh.html',fragment:''});
  expect(previewLinkTarget('../index.html','nested/catalog.html',pages)).toEqual({path:'index.html',fragment:''});
  expect(previewLinkTarget('nested/catalog.html#products','index.html',pages)).toEqual({path:'nested/catalog.html',fragment:'products'});
  for(const bad of ['https://example.invalid','//example.invalid','/rreth-nesh.html','javascript:alert(1)','missing.html','../index.html','%2e%2e/index.html','rreth-nesh.html?x=1'])expect(previewLinkTarget(bad,'index.html',pages)).toBeNull();
 });
 it('only enables safe links and accepts current opaque-frame messages with exact route IDs',()=>{
  document.body.innerHTML='<main></main>';const host=document.querySelector('main'),navigated=[];
  let allowed=true;
  const view=createBrowserPreview({document,container:host,files,linkNavigation:true,onNavigate:p=>navigated.push(p),canNavigate:()=>allowed});
  const frame=host.querySelector('iframe'),nonce=()=>/nonce="([^"]+)"/.exec(frame.srcdoc)[1];
  const html=new DOMParser().parseFromString(frame.srcdoc,'text/html');
  expect(frame.getAttribute('sandbox')).toBe('allow-scripts');
  expect(html.querySelectorAll('a[data-xs-preview-nav]')).toHaveLength(2);
  expect(html.querySelectorAll('a[href],a[target],a[onclick],form')).toHaveLength(0);
  expect(html.querySelectorAll('a[role=link][tabindex="0"]')).toHaveLength(2);
  expect(frame.srcdoc).not.toContain('evil()');
  expect(frame.srcdoc).toContain("connect-src 'none'");
  expect(frame.srcdoc).toContain("form-action 'none'");
  const old=nonce(),send=(id,channel=nonce(),source=frame.contentWindow,origin='null')=>window.dispatchEvent(new MessageEvent('message',{source,origin,data:{type:'xsus-preview-navigate-v1',channel,id}}));
  send(0,'wrong');send(0,old,window);send(0,old,frame.contentWindow,'https://example.invalid');send(2);send('0');send(-1);
  allowed=false;send(0);allowed=true;expect(navigated).toEqual([]);
  send(0);expect(navigated).toEqual(['rreth-nesh.html']);expect(frame.srcdoc).toContain('Kush jemi');
  send(0,old);expect(navigated).toHaveLength(1);
  send(0);expect(navigated).toEqual(['rreth-nesh.html','index.html']);
  send(1);expect(navigated.at(-1)).toBe('nested/catalog.html');expect(frame.srcdoc).toContain('Products');
  view.dispose();expect(host.querySelector('iframe')).toBeNull();
 });
 it('leaves navigation disabled when not explicitly enabled and in visual edit mode',()=>{
  document.body.innerHTML='<main></main>';const host=document.querySelector('main');
  for(const opts of [{onNavigate(){}},{linkNavigation:true,onNavigate(){},onSelect(){}}]){
   const view=createBrowserPreview({document,container:host,files,...opts}),frame=host.querySelector('iframe');
   const html=new DOMParser().parseFromString(frame.srcdoc,'text/html');
   expect(html.querySelectorAll('a[data-xs-preview-nav]')).toHaveLength(0);expect(html.querySelectorAll('a[href]')).toHaveLength(0);
   view.dispose();
  }
 });
});
