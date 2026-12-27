import {describe,it,expect} from 'vitest';import {JSDOM} from 'jsdom';import {execFileSync} from 'node:child_process';
import {compileProgramArtifact,programScript,programScriptV2,validProgramArtifact} from '../../assets/js/xsus-web/workspace/program-preview-runtime.mjs';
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
