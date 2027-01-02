import {describe,it,expect} from 'vitest';
import {JSDOM} from 'jsdom';
import {inspectSavedContent,mountContentReadiness} from '../../assets/js/xsus-web/workspace/content-readiness.mjs';
const doc=()=>new JSDOM('<div id="root"></div>').window.document;
const page=body=>'<html><head><title>Studio</title></head><body><header><nav>Links</nav></header><main>'+body+'</main></body></html>';
const checks=(source)=>inspectSavedContent(doc(),{'index.html':source}).rows[0].issues.map(x=>x.code);
describe('saved content review',()=>{
 it('flags a heading-only shell and default Albanian name',()=>expect(checks(page('<h1>Website i ri</h1><nav>Kontakti</nav>'))).toEqual(['empty','name']));
 it('flags an empty section even when another has substantial content',()=>expect(checks(page('<h1>Studio</h1><section><h2>About</h2><p>Our studio designs interiors.</p></section><section><h2>Services</h2></section>'))).toEqual(['section']));
 it('recognises actual booking, gallery and table content',()=>expect(checks(page('<h1>Studio</h1><section><h2>Reserve</h2><form><input><button>Send</button></form></section><section><h2>Gallery</h2><img alt="Studio"></section><section><h2>Data</h2><table><tr><td>12</td></tr></table></section>'))).toEqual([]));
 it('distinguishes actual placeholder and image alt text from decorated images',()=>expect(checks(page('<h1>Studio</h1><p>Lorem ipsum</p><img><img alt="">'))).toEqual(['placeholder','alt']));
 it('marks examples for owner review without manufacturing facts',()=>expect(checks(page('<h1>Studio</h1><p>Modele për t’u diskutuar me biznesin</p>'))).toEqual(['sample']));
 it('does not execute site scripts or insert source into the tool',()=>{let d=doc();let result=inspectSavedContent(d,{'index.html':page('<h1>Hi</h1><script>window.bad=true</script><img alt="x" onerror="window.bad=true">')});expect(d.defaultView.bad).toBeUndefined();expect(d.querySelector('img')).toBeNull();expect(result.rows[0].issues).toEqual([])});
 it('never counts unreadable/oversized content as checked',()=>expect(inspectSavedContent(doc(),{'index.html':'x'.repeat(2_000_001),'hello.html':page('<p>Hello</p>')})).toMatchObject({limited:true,checked:1,review:1}));
 it('flags duplicate/missing main',()=>expect(checks('<h1>Hi</h1>')).toEqual(['main']));
 it('translates, links the exact saved page and clears results for unsaved changes and project switches',()=>{
  let d=doc(),calls=[],ui=mountContentReadiness({document:d,container:d.getElementById('root'),onOpen:path=>calls.push(path)});
  const s={id:'a',revision:1,source:{files:{'index.html':page('<h1>Website i ri</h1>'),'about.html':page('<h1>About</h1><p>Hello.</p>')}}};
  ui.render(s,{locale:'sq'});expect(ui.root.textContent).toContain('1 faqe për shqyrtim');expect(ui.root.textContent).toContain('Emër ose titull standard');
  ui.root.querySelector('button').click();expect(calls).toEqual(['index.html']);
  ui.render(s,{locale:'fr'});expect(ui.root.textContent).toContain('pages à vérifier');
  ui.render({...s,dirty:true});expect(ui.root.querySelectorAll('button')).toHaveLength(0);
  ui.render({...s,revision:2,source:{files:{'index.html':page('<h1>Studio</h1><p>Welcome.</p>')}}});expect(ui.root.textContent).toContain('0 pages to review');
  ui.render({id:null});expect(ui.root.hidden).toBe(true);
 });
});
it('offers the real check without publishing and disables it for pending edits',()=>{
 const d=doc();let opened=0;
 const ui=mountContentReadiness({document:d,container:d.getElementById('root'),onRealCheck:()=>opened++});
 const s={id:'a',revision:4,source:{files:{'index.html':page('<p>Example site.</p>')}}};
 ui.render(s,{locale:'sq'});const b=ui.root.lastElementChild;expect(b.textContent).toBe('Hap kontrollin real të publikimit');b.click();expect(opened).toBe(1);
 ui.render(s,{blocked:true});expect(b.disabled).toBe(true);b.click();expect(opened).toBe(1);
});
