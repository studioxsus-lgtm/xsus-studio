import {test} from 'node:test';import assert from 'node:assert/strict';
import {JSDOM,VirtualConsole} from 'jsdom';
import {generateFromPrompt} from '../../intelligence.mjs';
import {prepareProgramEdit} from '../../program-edits.mjs';
import {cases,prompt,transport} from '../fixtures/v14-natural-business-edit-fixtures.mjs';
for(const [language,c] of Object.entries(cases))test('original and revised exported calculations run at the exact decision boundaries '+language,async()=>{
 const generated=await generateFromPrompt({name:'QA V14.7',prompt:prompt(c),language},transport);assert.equal(generated.status,'draft');
 const before=generated.result.project.files,after=prepareProgramEdit(before,c.command,language).files;
 for(const [files,expected] of [[before,c.expected],[after,c.edited]]){
  const errors=[],vc=new VirtualConsole();vc.on('jsdomError',e=>errors.push(e));
  const html=files[c.path].replace('<script src="xs-program.js" defer></script>',()=>'<script>'+files['xs-program.js']+'</script>');
  const dom=new JSDOM(html,{url:'https://example.invalid/',runScripts:'dangerously',pretendToBeVisual:true,virtualConsole:vc});
  try{
   const box=dom.window.document.querySelector('[data-xs-program]'),inputs=[...box.querySelectorAll('input[data-xs-program-input]')],outputs=[...box.querySelectorAll('output[data-xs-program-output]')];
   assert.equal(inputs.length,4);assert.equal(outputs.length,c.results.length);
   for(const [i,vector] of c.vectors.entries()){
    vector.forEach((value,j)=>{inputs[j].value=String(value);inputs[j].dispatchEvent(new dom.window.Event('input',{bubbles:true}))});
    assert.deepEqual(outputs.map(o=>Number(o.textContent)),expected[i]);
   }
   assert.deepEqual(errors,[]);
  }finally{dom.window.close()}
 }
});
