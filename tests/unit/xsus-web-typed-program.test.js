import {describe,it,expect} from 'vitest';import {JSDOM} from 'jsdom';import {execFileSync} from 'node:child_process';
import {compileProgramArtifact,programScript,programScriptV2,programScriptV3,validProgramArtifact} from '../../assets/js/xsus-web/workspace/program-preview-runtime.mjs';
import {typedInputMarkup,validProgramInput} from '../../assets/js/xsus-web/workspace/program-input-domain.mjs';
import {createBrowserPreview} from '../../assets/js/xsus-web/workspace/browser-preview.mjs';
const graph={title:'Quote',inputs:[{key:'days',label:'Days',domain:{kind:'integer',min:1,max:30}},{key:'package',label:'Package',domain:{kind:'choice',options:[{label:'Basic',value:10},{label:'Premium',value:20}]}}],outputs:[{key:'base',label:'Base',program:['$days','$package','*']},{key:'total',label:'Total',program:['$base',1.2,'*']}]};
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function files(g=graph){return {'index.html':'<!doctype html><html lang="en"><head></head><body><main><section data-xs-program="'+esc(JSON.stringify(g))+'" data-xs-program-empty="empty" data-xs-program-bad="bad" aria-labelledby="xs-program-1"><h2 id="xs-program-1">Quote</h2>'+g.inputs.map(f=>'<label>'+f.label+typedInputMarkup(f,'en',esc)+'</label>').join('')+'<output data-xs-program-output="base">empty</output><output data-xs-program-output="total">empty</output></section></main><script src="xs-program.js" defer></script></body></html>','xs-program.js':compileProgramArtifact([{id:'xs-program-1',graph:g}])};}
describe('V9.3 typed generation preserves exact trusted source contracts',()=>{
 it('matches the independent engine compiler and legacy runtime bytes',()=>{
  // Vitest transforms function source. Compare native ESM bytes as the
  // production browser receives them, not the test transform's formatting.
  const source=`import {programScript,programScriptV2,compileProgramArtifact} from './assets/js/xsus-web/workspace/program-preview-runtime.mjs';import {createHash} from 'node:crypto';const graph=${JSON.stringify(graph)};console.log(JSON.stringify([programScript,programScriptV2,compileProgramArtifact([{id:'xs-program-1',graph}])].map(x=>createHash('sha256').update(x).digest('hex'))))`;
  expect(JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',source],{encoding:'utf8'}))).toEqual(['4a0e530ef3ea38d1f52e16f63333b15ad26fe5cc14fe938414467e64472b40d6','a3cadb337e2fcb22f2be7e67bdc694ce56ab80f2c1e78f245e4eff62dfeee22d','383c4614fb3886a756eeff73b2369d12ffeb00bd6c516924b6480ef05a5009b0']);
 });
 it('sandbox uses the trusted V2 runtime, never arbitrary project JavaScript',()=>{
  const dom=new JSDOM('<div id="preview"></div>');const document=dom.window.document,f=files();expect(validProgramArtifact(document,f)).toBe(true);
  const preview=createBrowserPreview({document,container:document.getElementById('preview'),files:f});expect(preview.initial.interactive).toBe(true);
  const iframe=document.querySelector('iframe');const src=iframe.srcdoc;expect(src).toContain(programScriptV2);expect(src).not.toContain(f['xs-program.js']);expect(src).toContain('select data-xs-program-input="package"');preview.dispose();
  const tampered={...f,'xs-program.js':f['xs-program.js']+'\nwindow.bad=true;'};expect(validProgramArtifact(document,tampered)).toBe(false);dom.window.close();
 });
 it('verifies typed option selection and bounds in the independent preview interpreter',()=>{
  const f=files(),dom=new JSDOM(f['index.html'].replace('<script src="xs-program.js" defer></script>',()=>'<script>'+programScriptV2+'</script>'),{runScripts:'dangerously'});const d=dom.window.document,days=d.querySelector('input'),pkg=d.querySelector('select'),outs=[...d.querySelectorAll('output')];
  const set=(el,v)=>{el.value=String(v);el.dispatchEvent(new dom.window.Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}))};
  set(days,3);set(pkg,20);expect(outs.map(o=>o.textContent)).toEqual(['60','72']);set(days,1.5);expect(outs.map(o=>o.textContent)).toEqual(['empty','empty']);set(days,31);expect(outs.map(o=>o.textContent)).toEqual(['empty','empty']);dom.window.close();
  expect(validProgramInput({...graph.inputs[0],domain:{kind:'integer',min:2,max:1}})).toBe(false);
 });
});

it('reviews the exact before/after range and choice values and rejects forged scope',async()=>{
 const {checkedProgramEdit}=await import('../../assets/js/xsus-web/workspace/program-edit-contract.mjs');
 const {typedProgramCss}=await import('../../assets/js/xsus-web/workspace/program-input-domain.mjs');
 const next=structuredClone(graph);next.inputs[0].domain.max=45;next.inputs[1].domain.options[1].value=25;next.outputs[1].program=['$base',5,'+'];
 const before={...files(),'design.css':'body{color:black}'+typedProgramCss},after={...files(next),'design.css':before['design.css']};
 const metadata={version:1,targets:[{path:'index.html',id:'xs-program-1',title:'Quote',operations:3}]},focus={kind:'section',path:'index.html',name:'Quote'},ops=['program-range','program-option-value','program-formula'].map(kind=>({kind,path:'index.html'}));
 const reviewed=checkedProgramEdit(metadata,before,after,ops,focus);
 expect(reviewed.domainChanges).toEqual([{path:'index.html',title:'Quote',field:'Days',before:'1 … 30',after:'1 … 45'},{path:'index.html',title:'Quote',field:'Package',before:'Basic = 10 | Premium = 20',after:'Basic = 10 | Premium = 25'}]);
 expect(()=>checkedProgramEdit(metadata,before,after,ops.map(o=>({...o,kind:'program-formula'})),focus)).toThrow('Invalid program edit proposal');
 expect(()=>checkedProgramEdit(metadata,before,{...after,'xs-program.js':after['xs-program.js']+'\nfetch("https://example.invalid")'},ops,focus)).toThrow('Invalid program edit proposal');
 const unchanged={...files({...graph,outputs:next.outputs}),'design.css':before['design.css']};
 expect(()=>checkedProgramEdit(metadata,before,unchanged,ops,focus)).toThrow('Invalid program edit proposal');
});

it('accepts a memory recall only when exact fields change and the current formula remains intact',async()=>{
 const {checkedProgramEdit}=await import('../../assets/js/xsus-web/workspace/program-edit-contract.mjs');
 const {typedProgramCss}=await import('../../assets/js/xsus-web/workspace/program-input-domain.mjs');
 const current=structuredClone(graph);current.inputs[0].domain.max=45;current.inputs[1].domain.options[1].value=25;current.outputs[1].program=['$base',5,'+'];
 const restored=structuredClone(current);restored.inputs=structuredClone(graph.inputs);
 const before={...files(current),'design.css':typedProgramCss},after={...files(restored),'design.css':typedProgramCss};
 const ops=[{kind:'program-memory-restore',path:'index.html'}],meta={version:1,targets:[{path:'index.html',id:'xs-program-1',title:'Quote',operations:1}]},focus={kind:'section',path:'index.html',name:'Quote'},recall={version:1,revision:1,path:'index.html',id:'xs-program-1',fieldKeys:['days','package']};
 expect(checkedProgramEdit(meta,before,after,ops,focus,recall).domainChanges).toHaveLength(2);
 expect(()=>checkedProgramEdit(meta,before,after,ops,focus)).toThrow('Invalid program edit proposal');
 expect(()=>checkedProgramEdit(meta,before,after,ops,focus,{...recall,fieldKeys:['days']})).toThrow('Invalid program edit proposal');
 expect(()=>checkedProgramEdit(meta,before,{...files(graph),'design.css':typedProgramCss},ops,focus,recall)).toThrow('Invalid program edit proposal');
});
describe('V16.3 fixed numeric functions',()=>{
 const extended=structuredClone(graph);extended.outputs[0].program=['$days','$package','min'];extended.outputs[1].program=['$base',3,'/','ceil'];
 it('matches exact independent engine script and offline compiler',()=>{
  const source=`import {programScriptV3,compileProgramArtifact} from './assets/js/xsus-web/workspace/program-preview-runtime.mjs';import {createHash} from 'node:crypto';const graph=${JSON.stringify(extended)};console.log(JSON.stringify([programScriptV3,compileProgramArtifact([{id:'xs-program-1',graph}])].map(x=>createHash('sha256').update(x).digest('hex'))))`;
  expect(JSON.parse(execFileSync(process.execPath,['--input-type=module','-e',source],{encoding:'utf8'}))).toEqual(['43699e67548422b870371159da0efd9d375199f53d12ccd972f11b236b143d01','f2ed5afa5e96720b2763490c785687c81c4e913930a68ad292bf3cc77cc07ed5']);
 });
 it('selects only the V3 trusted preview, validates bounds and computes results',()=>{
  const f=files(extended),shell=new JSDOM('<div id="preview"></div>'),document=shell.window.document;
  const preview=createBrowserPreview({document,container:document.getElementById('preview'),files:f});expect(preview.initial.interactive).toBe(true);expect(document.querySelector('iframe').srcdoc).toContain(programScriptV3);expect(document.querySelector('iframe').srcdoc).not.toContain(f['xs-program.js']);preview.dispose();shell.window.close();
  const dom=new JSDOM(f['index.html'].replace('<script src="xs-program.js" defer></script>',()=>'<script>'+programScriptV3+'</script>'),{runScripts:'dangerously'});const d=dom.window.document,a=d.querySelector('input'),b=d.querySelector('select'),out=[...d.querySelectorAll('output')];
  const set=(el,v)=>{el.value=String(v);el.dispatchEvent(new dom.window.Event(el.tagName==='SELECT'?'change':'input',{bubbles:true}))};
  set(a,25);set(b,10);expect(out.map(o=>o.textContent)).toEqual(['10','4']);set(a,31);expect(out.map(o=>o.textContent)).toEqual(['empty','empty']);expect(validProgramArtifact(d,{...f,'xs-program.js':f['xs-program.js']+'\nfetch("https://example.invalid")'})).toBe(false);dom.window.close();
 });
});
