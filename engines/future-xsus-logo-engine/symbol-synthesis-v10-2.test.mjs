import test from 'node:test';
import assert from 'node:assert/strict';
import {composeCreative} from './creative-v2/compose.mjs';
import {interpret} from './creative-v2/intent.mjs';

const options={version:'2.0.0',seed:42};
async function generate(prompt,extra={},name='NOVA',language='en'){
 const result=await composeCreative({prompt,language,brief:{name},strategy:{},creative:{...options,...extra}});
 assert.equal(result.status,'generated',JSON.stringify(result.reasons));
 return result.kit.variants;
}
const paths=v=>v.document.layers.filter(l=>l.type==='path').map(l=>l.commands);
const direction=v=>v.document.creative.architecture;
for(const [language,prompt] of [
 ['sq','simbol origjinal, vetëm simbol, blu dhe e artë'],
 ['en','original symbol icon only blue and gold'],
 ['fr','symbole unique, symbole seul, bleu et or']
]){
 test(language+' generates twelve distinct vector constructions',async()=>{
  const results=await generate(prompt,{count:12},'NOVA',language);
  assert.equal(results.length,12);
  assert.equal(new Set(results.map(direction)).size,12);
  for(const v of results){
   assert.match(direction(v),/^synthesis-/);
   assert.ok(v.quality.fidelity.acceptable&&v.quality.harmony.acceptable);
   assert.equal(paths(v).length,2);
   assert.equal(v.document.layers.length,2);
   assert.doesNotMatch(v.svg,/NaN|Infinity|<image/);
  }
 });
}
test('brand and revision alter contours while a saved seed reproduces them',async()=>{
 const prompt='original symbol, blue';
 const slot={slot:1};
 const [base]=await generate(prompt,slot);
 assert.deepEqual(paths(base),paths((await generate(prompt))[1]));
 assert.notDeepEqual(paths(base),paths((await generate(prompt,slot,'VERA'))[0]));
 assert.notDeepEqual(paths(base),paths((await generate(prompt,{...slot,revision:1}))[0]));
});
test('soft and angular requests select different structures',async()=>{
 const [soft]=await generate('original symbol rounded',{slot:0});
 const [sharp]=await generate('original symbol angular',{slot:0});
 assert.equal(direction(soft),'synthesis-bloom');
 assert.equal(direction(sharp),'synthesis-facets');
});
test('keep counters and connected geometry on request',async()=>{
 const results=await generate('original symbol, negative space, avoid unnecessary fragments',{count:6});
 for(const v of results){
  assert.ok(v.quality.contourReview.holes>0);
  assert.equal(v.quality.contourReview.components,1);
 }
});
test('literal brand and excluded instructions cannot switch on synthesis',()=>{
 for(const prompt of ['Logo for "Original Symbol"','avoid original symbol','logo for NOVA']){
  assert.equal(interpret(prompt,{name:'Original Symbol'},options).originalSymbol,false);
 }
});
test('honor monograms, named subjects and explicit catalog selections',async()=>{
 for(const prompt of ['original symbol, monogram AB','original symbol, mountain','original symbol\n[XSUS symbol: rocket]']){
  const [v]=await generate(prompt,{slot:0});
  assert.ok(!direction(v)?.startsWith('synthesis-'));
 }
});
