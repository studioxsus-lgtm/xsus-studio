import test from 'node:test';import assert from 'node:assert/strict';import {runInNewContext} from 'node:vm';
import {enhancePublishedAccessibility,publicationAccessibilityCss} from '../publication-accessibility.mjs';
import {measureVisualQuality} from '../visual-quality.mjs';import {measurePreviewPerformance} from '../performance-accessibility-measurement.mjs';import {privateLayoutScript} from '../publication-quality.mjs';
test('renderer skip link is localized and preserves existing destination IDs, collision and ambiguity are handled without rewriting source IDs',()=>{
 const simple='<html><body><main><h1>Title</h1></main></body></html>';
 for(const [lang,label] of [['en','Skip to main content'],['sq','Kalo te përmbajtja kryesore'],['fr','Aller au contenu principal']]){const html=enhancePublishedAccessibility(simple,lang);assert(html.includes(label));assert.match(html,/<main id="xsus-main-content" tabindex="-1">/);assert.equal((html.match(/<h1>/g)||[]).length,1)}
 const existing=simple.replace('<main>','<main id="content">');assert.match(enhancePublishedAccessibility(existing,'en'),/href="#content"/);assert.match(enhancePublishedAccessibility(existing,'en'),/<main id="content" tabindex="-1">/);
 const collision=simple.replace('<h1>','<h1 id="xsus-main-content">');assert.match(enhancePublishedAccessibility(collision,'en'),/href="#xsus-main-content-1"/);
 const duplicate=existing.replace('<h1>','<h1 id="content">');assert.equal(enhancePublishedAccessibility(duplicate,'en'),duplicate);
 assert.match(publicationAccessibilityCss,/focus-visible/);assert.match(publicationAccessibilityCss,/prefers-reduced-motion/);
});
test('contrast measures bounded sRGB color-mix and solid alpha layers, still abstains for gradients and excludes disabled text',()=>{
 const bg={color:'rgb(17, 17, 17)',backgroundColor:'rgb(255, 255, 255)',backgroundImage:'none',opacity:'1',filter:'none',mixBlendMode:'normal',visibility:'visible',display:'block',fontSize:'16px',fontWeight:'400',overflowX:'visible',overflowY:'visible'};
 const el=(over={},extra={})=>({style:{...bg,...over},parentElement:null,getBoundingClientRect:()=>({width:100,height:30}),childNodes:[{nodeType:3,textContent:'text'}],clientWidth:100,clientHeight:30,scrollWidth:100,scrollHeight:30,matches:()=>false,...extra});
 const parent=el(),mixed=el({color:'color(srgb 0.1 0.1 0.1)',backgroundColor:'color(srgb 0.9 0.9 0.9)'});
 const alpha=el({color:'rgba(0, 0, 0, 0.9)',backgroundColor:'color(srgb 0.9 0.9 0.9 / 0.5)'},{parentElement:parent});
 const low=el({color:'color(srgb 0.95 0.95 0.95)'});
 const gradient=el({backgroundColor:'rgba(0, 0, 0, 0)',backgroundImage:'linear-gradient(red,blue)'});
 const disabled=el({color:'rgb(250,250,250)'},{matches:q=>q===':disabled'});
 const doc={documentElement:{clientWidth:390},defaultView:{getComputedStyle:e=>e.style},querySelectorAll:s=>s.startsWith('h1')?[mixed,alpha,low,gradient,disabled]:[]};
 const q=runInNewContext('('+measureVisualQuality.toString()+')()', {document:doc});
 assert.equal(q.contrastChecked,3);assert.equal(q.contrastIssues,1);assert.equal(q.contrastUncertain,1);assert.equal(q.disabledTextExcluded,1);
});
test('preview timing leaves missing navigation/paint entries null instead of passing fabricated speed',()=>{
 const document={querySelectorAll:()=>[],getElementsByTagName:()=>Array(10)};
 const performance={getEntriesByType:type=>type==='navigation'?[{domContentLoadedEventEnd:12.4,loadEventEnd:19.2}]:[]};
 const r=runInNewContext('('+measurePreviewPerformance.toString()+')(8.9)',{document,performance});
 assert.equal(r.mode,'private-srcdoc');assert.equal(r.domReadyMs,12);assert.equal(r.loadMs,19);assert.equal(r.fontReadyMs,9);assert.equal(r.firstContentfulPaintMs,null);assert.equal(r.elements,10);
 assert.match(privateLayoutScript,/focusFailures/);assert.match(privateLayoutScript,/private-srcdoc/);
});
