// @vitest-environment jsdom
import {it,expect,vi} from 'vitest';
import {createBrowserPreview} from '../../assets/js/xsus-web/workspace/browser-preview.mjs';
import {parseInertSource,isolatedPreviewDocument} from '../../assets/js/xsus-web/workspace/preview-isolation.mjs';
import {configuratorScript} from '../../assets/js/xsus-web/workspace/configurator-preview-runtime.mjs';
const unsafe='<script src="remote.js"></script><script>window.untrusted=1</script><iframe src="/trap"></iframe><svg><a xlink:href="/trap"><text>Foreign</text></a></svg><math><mtext>Math</mtext></math><object data="/trap"></object><template><img src="/trap"></template><x-custom><img src="/trap"></x-custom><a href="/trap" ping="/trap" target="_top">Link</a><img src="/trap" srcset="/trap 2x" onerror="evil()"><input type="file"><input type="password"><button formaction="/trap" onclick="evil()">Button</button><style>@import "/trap";</style><form action="/trap"><input name="secret"></form>';
const html='<!doctype html><html lang="sq"><head><title>QA</title><link rel="preload" href="/trap"><meta http-equiv="refresh" content="0;url=/trap"></head><body class="xs-theme" data-xs-brief><main><h1>Test</h1>'+unsafe+'</main></body></html>';
it('removes active elements, foreign namespaces, navigation, form overrides, sensitive input types and resource URLs without using DOMParser',()=>{
 const parser=vi.spyOn(window.DOMParser.prototype,'parseFromString').mockImplementation(()=>{throw Error('DOMParser forbidden')});
 try{
  expect(parseInertSource(document,html).querySelector('iframe')).not.toBeNull();
  const doc=isolatedPreviewDocument(document,html);
  expect(doc.documentElement.lang).toBe('sq');expect(doc.title).toBe('QA');expect(doc.body.className).toBe('xs-theme');expect(doc.body.hasAttribute('data-xs-brief')).toBe(true);
  expect(doc.querySelector('main h1').textContent).toBe('Test');
  expect(doc.querySelector('svg,math,iframe,object,script,template,x-custom,style,form,link,meta,input[type=file],input[type=password]')).toBeNull();
  expect(doc.body.innerHTML).not.toContain('/trap');expect(doc.body.innerHTML).not.toContain('evil');expect(doc.querySelector('button').type).toBe('button');
  expect(doc.querySelector('a').hasAttribute('href')).toBe(false);expect(doc.querySelector('img').hasAttribute('srcset')).toBe(false);
  expect(parser).not.toHaveBeenCalled();
 }finally{parser.mockRestore()}
});
it('only enables an exact reviewed component runtime and emits an opaque no-network iframe',()=>{
 const body='<section data-xs-component="configurator"><div class="xs-config-panel"></div></section>';
 const files={'index.html':html.replace('</main>',body+'</main>'),'design.css':'body{color:red} </style><script>unsafe()</script>','xs-configurator.js':configuratorScript};
 for(const trusted of [true,false]){
  const c=document.createElement('div'),preview=createBrowserPreview({document,container:c,files:{...files,...(!trusted?{'xs-configurator.js':'window.untrusted=1'}:{})}}),frame=c.querySelector('iframe');
  expect(frame.getAttribute('sandbox')).toBe(trusted?'allow-scripts':'');expect(frame.getAttribute('allow')).toContain("payment 'none'");
  const doc=new DOMParser().parseFromString(frame.srcdoc,'text/html'),policy=doc.querySelector('meta[http-equiv="Content-Security-Policy"]').content;
  for(const key of ['connect-src','frame-src','child-src','object-src','worker-src','media-src','manifest-src','form-action','base-uri'])expect(policy).toContain(key+" 'none'");
  expect(doc.querySelectorAll('script').length).toBe(trusted?1:0);if(trusted)expect(doc.querySelector('script').textContent).toBe(configuratorScript);
  expect(doc.querySelector('script[src],iframe,form,svg,math')).toBeNull();expect(doc.querySelector('style').textContent).not.toContain('</style>');preview.dispose();
 }
});
