import test from 'node:test';
import assert from 'node:assert/strict';
import {composeCreative} from './creative-v2/compose.mjs';
import {interpret} from './creative-v2/intent.mjs';
import {enhance} from './graphic-v3/professional.mjs';
const brief={name:'AURORA'},creative={version:'2.0.0',seed:42,count:3};
const generate=async(prompt,language='en',extra={})=>{
 const result=await composeCreative({prompt,language,brief,strategy:{},creative:{...creative,...extra}});
 assert.equal(result.status,'generated');
 return result.kit;
};
const family=v=>v.document.creative.architecture;
for(const [style,expected,phrases] of [
 ['fluid',['tide','flame','iris'],['fluid artistic symbol','simbol artistik me forma të rrjedhshme','symbole fluide']],
 ['geometric',['prism','axis','summit'],['geometric symbol','simbol gjeometrik','symbole artistique géométrique']],
 ['dynamic',['vortex','sprint','wing'],['dynamic artistic symbol','simbol dinamik','symbole dynamique']]
]){
 test(style+' responds to the same direction in EN/SQ/FR',async()=>{
  for(const [i,prompt] of phrases.entries()){
   const language=['en','sq','fr'][i];
   assert.equal(interpret(prompt,brief,creative).artStyle,style);
   const kit=await generate(prompt,language);
   assert.deepEqual(kit.variants.map(family),expected.map(f=>'synthesis-art-'+f));
  }
 });
 test(style+' keeps twelve distinct silhouettes and reproducible slots',async()=>{
  const prompt=phrases[0]+' gold and black';
  const kit=await generate(prompt,'en',{count:12});
  assert.equal(new Set(kit.variants.map(family)).size,12);
  const replay=await generate(prompt,'en',{slot:1});
  assert.deepEqual(replay.variants[0].document.layers,kit.variants[1].document.layers);
  const variants=enhance({...kit,variants:kit.variants.slice(0,3)},{layout:'vertical',finish:'solid'},prompt).variants;
  for(const v of variants){
   assert.equal(v.quality.pixel.edgeInk,0);
   assert.ok(v.quality.visual.acceptable);
   assert.doesNotMatch(v.svg,/NaN|Infinity|<image/);
  }
 });
}
test('excluded styles, literal names, specific motifs and negative space retain priority',async()=>{
 assert.equal(interpret('Logo for "Dynamic Symbol"',{name:'Dynamic Symbol'},creative).artStyle,undefined);
 assert.equal(interpret('artistic symbol, without geometric shapes',brief,creative).artStyle,undefined);
 for(const prompt of ['geometric artistic symbol with a rocket','fluid artistic symbol negative space','dynamic monogram X']){
  const kit=await generate(prompt,'en',{slot:0});
  assert.ok(!family(kit.variants[0])?.startsWith('synthesis-art-'));
 }
});
