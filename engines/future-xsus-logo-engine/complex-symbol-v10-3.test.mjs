import test from 'node:test';
import assert from 'node:assert/strict';
import {Resvg} from '@resvg/resvg-js';
import {composeCreative} from './creative-v2/compose.mjs';
import {interpret} from './creative-v2/intent.mjs';

const options={version:'2.0.0',seed:42};
async function generate(prompt,extra={},language='en',name='NOVA'){
 const result=await composeCreative({prompt,language,brief:{name},strategy:{},creative:{...options,...extra}});
 assert.equal(result.status,'generated',JSON.stringify(result.reasons));
 return result.kit.variants;
}
const architecture=v=>v.document.creative.architecture;
const isComplex=v=>architecture(v)?.startsWith('complex-');
for(const [lang,prompt] of [
 ['sq','Simbol kompleks, vetëm simbol, blu dhe e artë'],
 ['en','Interwoven symbol, icon only, blue and gold'],
 ['fr','Symbole complexe, symbole seul, bleu et or']
]){
 test(lang+' complex symbols retain both colors and fit the vector budget',async()=>{
  const results=await generate(prompt,{count:3},lang);
  assert.equal(results.length,3);
  for(const v of results){
   assert.ok(isComplex(v));
   assert.ok(v.quality.harmony.acceptable&&v.quality.fidelity.acceptable);
   assert.equal(v.document.layers.length,2);
   for(const layer of v.document.layers){
    assert.equal(layer.type,'path');
    assert.ok(layer.commands.length<=512);
    assert.ok(layer.commands.every(([, ...coords])=>coords.every(Number.isFinite)));
   }
  }
 });
}
test('twelve distinct constructions render at small sizes on transparent backgrounds',async()=>{
 const results=await generate('complex symbol icon only blue and gold',{count:12});
 assert.equal(new Set(results.map(architecture)).size,12);
 for(const v of results){
  assert.ok(isComplex(v));
  for(const size of [32,64]){
   const {pixels,width,height}=new Resvg(v.svg,{fitTo:{mode:'width',value:size}}).render();
   assert.equal(width,size);
   assert.equal(height,size);
   let ink=0;
   for(let i=3;i<pixels.length;i+=4)ink+=pixels[i]/255;
   assert.ok(ink>size*size*.02&&ink<size*size*.25,architecture(v));
  }
 }
});
test('connected marks keep closed counters in all twelve slots',async()=>{
 const results=await generate('complex symbol, negative space, avoid unnecessary fragments, icon only blue and gold',{count:12});
 assert.equal(results.length,12);
 for(const v of results){
  assert.ok(isComplex(v));
  assert.equal(v.quality.contourReview.components,1);
  assert.ok(v.quality.contourReview.holes>0);
 }
});
test('replay a single saved slot and vary brand or revision',async()=>{
 const prompt='complex symbol';
 const [first]=await generate(prompt);
 const [replay]=await generate(prompt,{slot:0});
 assert.equal(first.svg,replay.svg);
 for(const next of [await generate(prompt,{slot:0,revision:1}),await generate(prompt,{slot:0},'en','VERA')]){
  assert.notDeepEqual(next[0].document.layers[0].commands,first.document.layers[0].commands);
 }
});
test('protect catalog, letter and subject choices and simple V10.2 designs',async()=>{
 for(const prompt of ['complex symbol, monogram AB','complex symbol, mountain','complex symbol\n[XSUS symbol: rocket]','original symbol']){
  const [v]=await generate(prompt,{slot:0});
  assert.ok(!isComplex(v));
 }
});
test('brand names and exclusions do not trigger construction',()=>{
 for(const prompt of ['Logo for "Complex Symbol"','without interlocking rings']){
  assert.equal(interpret(prompt,{name:'Complex Symbol'},options).complexSymbol,false);
 }
});
