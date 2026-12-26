// @vitest-environment jsdom
import {it,expect} from 'vitest';
import {createBrowserPreview} from '../../assets/js/xsus-web/workspace/browser-preview.mjs';
it('allows embedded data fonts inside the sandboxed preview, not remote fonts, network or form submissions',()=>{
 const container=document.createElement('div');document.body.append(container);
 const preview=createBrowserPreview({document,container,files:{'index.html':'<html><head><link rel="stylesheet" href="xsus-typefaces.css"></head><body><h1>Ë ç É œ</h1></body></html>','design.css':'h1{font-family:"XSUS Example",serif}','xsus-typefaces.css':'@font-face{font-family:"XSUS Example";src:url("data:font/woff2;base64,d09GMg==") format("woff2")}'}});const frame=container.querySelector('iframe');
 const html=new DOMParser().parseFromString(frame.srcdoc,'text/html'),csp=html.querySelector('meta[http-equiv="Content-Security-Policy"]').content;
 expect(csp).toContain("font-src data:");expect(csp).toContain("default-src 'none'");expect(csp).toContain("form-action 'none'");expect(csp).not.toContain('https:');expect(frame.getAttribute('sandbox')).toBe('');expect(html.querySelector('style').textContent).toContain('data:font/woff2');preview.dispose();
});
