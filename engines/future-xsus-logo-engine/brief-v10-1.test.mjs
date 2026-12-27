import test from 'node:test';
import assert from 'node:assert/strict';
import {interpret,inks} from './creative-v2/intent.mjs';
import {composeCreative} from './creative-v2/compose.mjs';

const creative={version:'2.0.0',seed:42};
const brief={name:'NOVA'};
const parse=(prompt,name=brief.name,opts={})=>interpret(prompt,{name},{...creative,...opts});
const prompts={
 sq:'Logo për "NOVA", shkronjat A dhe B, e artë, ngjyra kryesore blu, tri variante',
 en:'Logo for "NOVA", letters A and B, gold, primary color blue, three variants',
 fr:'Logo pour «NOVA», lettres A et B, or, couleur principale bleue, trois variantes'
};
for(const [language,prompt] of Object.entries(prompts)){
 test(language+' carries the initials and palette into vector output',async()=>{
  const result=await composeCreative({prompt,language,brief,strategy:{},creative});
  assert.equal(result.status,'generated');
  assert.equal(result.kit.palette.primary,inks.blue);
  assert.equal(result.kit.palette.secondary,inks.gold);
  assert.equal(result.kit.variants.length,3);
  for(const {document} of result.kit.variants){
   assert.equal(document.creative.glyphs,'AB');
   assert.ok(document.layers.some(l=>l.type==='path'&&l.commands.length));
  }
 });
}
for(const prompt of ['pa kurorë dhe të kuqe me shqiponjë blu','avoid crown or red with blue eagle','sans couronne ni rouge avec aigle bleu']){
 test(prompt,()=>{
  const i=parse(prompt);
  assert.deepEqual(i.unknown,[]);
  assert.deepEqual(i.required,['eagle']);
  assert.deepEqual(i.colors,['blue']);
  assert.ok(i.forbidden.includes('crown')&&i.forbidden.includes('red'));
 });
}
for(const prompt of ['gjashtë versione vertikale për fëmijët, kartëvizita','six vertical versions for kids, business cards','six propositions verticales pour enfants, cartes de visite']){
 test(prompt,()=>{
  const i=parse(prompt);
  assert.equal(i.count,6);
  assert.ok(i.traits.audience.includes('children'));
  assert.ok(i.traits.usage.includes('print'));
  assert.ok(i.traits.layout.includes('stacked'));
 });
}
test('literal brand label is not an instruction',()=>{
 for(const prompt of ['Logo for Red Lion in blue','Logo for “RED LION” in blue']){
  const i=parse(prompt,'Red Lion');
  assert.deepEqual(i.required,[]);
  assert.deepEqual(i.colors,['blue']);
 }
 assert.deepEqual(parse('Logo for A+B (Gold) with red','A+B (Gold)').colors,['red']);
 assert.deepEqual(parse('Logo for "Blue" with blue','Blue').colors,['blue']);
});
test('typography is separate from exclusions',()=>{
 for(const font of ['sans-serif','sans serif']){
  const i=parse(font+' bold sans or et rouge');
  assert.deepEqual(i.traits.typography,['sans','bold']);
  assert.deepEqual(i.unknown,[]);
  assert.ok(i.forbidden.includes('gold')&&i.forbidden.includes('red'));
 }
});
test('explicit settings win over written count',()=>{
 assert.equal(parse('dymbedhjete ide').count,12);
 assert.equal(parse('nëntë koncepte','X',{count:3}).count,3);
 assert.throws(()=>parse('six logos','X',{count:5}),/invalid_count/);
});
test('preserve unknown exclusion for review',()=>{
 assert.deepEqual(parse('mos perdor zorbax').unknown,['zorbax']);
});
test('respect selector and ban',()=>{
 const i=parse('without rocket\n[XSUS symbol: rocket]');
 assert.equal(i.selected,null);
 assert.equal(i.explicit,true);
});
test('do not split a continuous monogram or merge inspiration',()=>{
 assert.equal(parse('monogram CANDY').glyphs,'CANDY');
 assert.equal(parse('inspired by letters A and B').glyphs,null);
 assert.equal(parse('inicialet X + S & A').glyphs,'XSA');
});
