import {describe,it,expect} from 'vitest';
import {JSDOM} from 'jsdom';
import {compileProgramArtifact,validProgramArtifact,programScript} from '../../assets/js/xsus-web/workspace/program-preview-runtime.mjs';
import {checkedProgramEdit} from "../../assets/js/xsus-web/workspace/program-edit-contract.mjs";
import {createBrowserPreview} from '../../assets/js/xsus-web/workspace/browser-preview.mjs';
import {previewTransferRoute,previewTransferScript} from '../../assets/js/xsus-web/workspace/program-transfer-preview.mjs';
const binding='12345678-1234-1234-1234-123456789abc',mapping=[{from:'total',to:'amount'}];
const a={title:'Quote',inputs:[{key:'hours',label:'Hours'}],outputs:[{key:'base',label:'Base',program:['$hours',20,'*']},{key:'total',label:'Total',program:['$base',1.2,'*']}],link:{direction:'send',binding,peer:'xs-program-2',path:'estimate.html',mapping}};
const b={title:'Estimate',inputs:[{key:'amount',label:'Amount'},{key:'extra',label:'Extra'}],outputs:[{key:'subtotal',label:'Subtotal',program:['$amount','$extra','+']},{key:'final',label:'Final',program:['$subtotal',1.1,'*']}],link:{direction:'receive',binding,peer:'xs-program-1',mapping}};
const markup=(g,id)=>'<!doctype html><html lang="en"><head><title>QA</title></head><body><main><section data-xs-program="'+JSON.stringify(g).replaceAll('"','&quot;')+'" aria-labelledby="'+id+'" data-xs-program-empty="empty" data-xs-program-bad="bad"><h2 id="'+id+'">'+g.title+'</h2>'+g.inputs.map(n=>'<input type="number" data-xs-program-input="'+n.key+'">').join('')+g.outputs.map(n=>'<output data-xs-program-output="'+n.key+'"></output>').join('')+'<div class="xs-program-transfer">'+(g.link?.direction==='send'?'<a class="xs-program-transfer-go" href="estimate.html" hidden>Continue</a>':'')+'<p class="xs-program-transfer-status"></p></div></section></main><script src="xs-program.js" defer></script></body></html>';
const files={'index.html':markup(a,'xs-program-1'),'estimate.html':markup(b,'xs-program-2'),'xs-program.js':compileProgramArtifact([{id:'xs-program-2',graph:b},{id:'xs-program-1',graph:a}])};
const hash='#xsus-transfer='+binding+'&amount=72';
describe('XSUS bounded private cross-page program preview',()=>{
 it('validates actual generated artifact, reciprocal page and exact numeric fields',()=>{
  const {window}=new JSDOM();expect(validProgramArtifact(window.document,files)).toBe(true);
  expect(previewTransferRoute(window.document,files,'index.html',hash)).toEqual({path:'estimate.html',hash});
  for(const bad of [hash+'&amount=1',hash+'&unknown=9',hash.replace('72','1e20'),hash.replace(binding,'00000000-0000-0000-0000-000000000000'),hash.replace('72','javascript:alert(1)')])expect(previewTransferRoute(window.document,files,'index.html',bad)).toBeNull();
  expect(previewTransferRoute(window.document,files,'estimate.html',hash)).toBeNull();window.close();
 });
 it('passes validated numeric values in sandbox only, rejects wrong frame and nonce',()=>{
  const {window}=new JSDOM('<main></main>'),d=window.document,navigated=[],view=createBrowserPreview({document:d,container:d.querySelector('main'),files,onNavigate:p=>navigated.push(p)}),frame=d.querySelector('iframe');
  expect(frame.getAttribute('sandbox')).toBe('allow-scripts');const nonce=/nonce="([^"]+)"/.exec(frame.srcdoc)[1];
  const send=(source,channel,hashValue=hash)=>window.dispatchEvent(new window.MessageEvent('message',{source,origin:'null',data:{type:'xsus-program-transfer-v1',channel,hash:hashValue}}));
  send(window,nonce);send(frame.contentWindow,'wrong');send(frame.contentWindow,nonce,hash+'&amount=1');expect(navigated).toEqual([]);
  send(frame.contentWindow,nonce);expect(navigated).toEqual(['estimate.html']);expect(frame.srcdoc).toContain(hash.replace('&','&'));expect(frame.srcdoc).toContain('Estimate');
  expect(frame.srcdoc).toContain("form-action 'none'");view.dispose();window.close();
 });
 it('copies values only via fixed scripts, re-runs destination calculation',()=>{
  const d=new JSDOM(markup(a,'xs-program-1'),{runScripts:'outside-only',url:'https://example.invalid/index.html'}),w=d.window;
  const messages=[];w.postMessage=x=>messages.push(x);w.eval(programScript);w.eval(previewTransferScript('abc',''));
  const field=w.document.querySelector('input'),go=w.document.querySelector('a');expect(go.hidden).toBe(true);
  field.value='3';field.dispatchEvent(new w.Event('input'));expect(go.hidden).toBe(false);go.click();
  expect(messages).toEqual([{type:'xsus-program-transfer-v1',channel:'abc',hash}]);d.window.close();
  const target=new JSDOM(markup(b,'xs-program-2'),{runScripts:'outside-only'});target.window.eval(programScript);target.window.eval(previewTransferScript('def',hash));
  const fields=target.window.document.querySelectorAll('input');expect(fields[0].value).toBe('72');fields[1].value='8';fields[1].dispatchEvent(new target.window.Event('input'));expect([...target.window.document.querySelectorAll('output')].map(o=>o.textContent)).toEqual(['80','88']);target.window.close();
 });
});

describe('cross-page AI program edit approval contract',()=>{
 it('requires both reciprocal blocks and exact derived peer operation; rejects tampered bindings',()=>{
  const aa=structuredClone(a),bb=structuredClone(b),newBinding='12345678-9999-1234-1234-123456789abc',newMap=[{from:'base',to:'amount'}];
  aa.link={...aa.link,binding:newBinding,mapping:newMap};bb.link={...bb.link,binding:newBinding,mapping:newMap};
  aa.outputs[0].program=['$hours',20,'*',100,10,'+',100,'/','*'];
  const build=(x,y)=>({'index.html':markup(x,'xs-program-1'),'estimate.html':markup(y,'xs-program-2'),'xs-program.js':compileProgramArtifact([{id:'xs-program-2',graph:y},{id:'xs-program-1',graph:x}])});
  const candidate=build(aa,bb),ops=[{kind:'program-relative',path:'index.html'},{kind:'program-link-map',path:'index.html'},{kind:'program-link-peer',path:'estimate.html'}],raw={version:1,targets:[{path:'index.html',id:'xs-program-1',title:'Quote',operations:2},{path:'estimate.html',id:'xs-program-2',title:'Estimate',operations:1}]},focus={kind:'section',path:'estimate.html',name:'Estimate'};
  expect(checkedProgramEdit(raw,files,candidate,ops,focus)).toEqual(raw);
  expect(()=>checkedProgramEdit(raw,files,build(aa,b),ops,focus)).toThrow('Invalid program edit proposal');
  expect(()=>checkedProgramEdit(raw,files,candidate,ops.map(o=>o.kind==='program-link-peer'?{...o,kind:'program-formula'}:o),focus)).toThrow('Invalid program edit proposal');
  const stale=structuredClone(bb);stale.link.binding=binding;expect(()=>checkedProgramEdit(raw,files,build(aa,stale),ops,focus)).toThrow('Invalid program edit proposal');
 });
});
it('accepts a new reciprocal link only when both created definitions are authorized',()=>{
 const aa=structuredClone(a),bb=structuredClone(b);delete aa.link;delete bb.link;
 const standalone={'index.html':markup(aa,'xs-program-1'),'estimate.html':markup(bb,'xs-program-2'),'xs-program.js':compileProgramArtifact([{id:'xs-program-2',graph:bb},{id:'xs-program-1',graph:aa}])};
 const ops=[{kind:'program-link-peer',path:'estimate.html'},{kind:'program-link-create',path:'index.html'}],raw={version:1,targets:[{path:'estimate.html',id:'xs-program-2',title:'Estimate',operations:1},{path:'index.html',id:'xs-program-1',title:'Quote',operations:1}]};
 expect(checkedProgramEdit(raw,standalone,files,ops,{kind:'section',path:'index.html',name:'Quote'})).toEqual(raw);
 expect(()=>checkedProgramEdit(raw,standalone,files,[{...ops[0],kind:'program-formula'},ops[1]],{kind:'section',path:'index.html',name:'Quote'})).toThrow('Invalid program edit proposal');
});
