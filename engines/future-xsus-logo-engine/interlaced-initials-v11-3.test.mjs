import test from 'node:test';
import assert from 'node:assert/strict';
import {composeCreative} from './creative-v2/compose.mjs';
import {interpret} from './creative-v2/intent.mjs';
import {flatten,combine,area,box} from './creative-v2/contours.mjs';
import {enhance} from './graphic-v3/professional.mjs';
const creative={version:'2.0.0',seed:42,count:3};
async function generate(name,prompt,language='en',extra={}){
 const result=await composeCreative({prompt,language,brief:{name},strategy:{},creative:{...creative,...extra}});
 assert.equal(result.status,'generated');
 return result.kit;
}
for(const [language,name,prompt] of [
 ['sq','AR','Monogram artistik AR, stil luksoz, ngjyra të arta dhe të zeza'],
 ['en','XS','Interwoven monogram X and S, luxury gold and black'],
 ['fr','ÉA','Monogramme artistique É et A, luxe or et noir'],
 ['sq','ËÇ','Monogram i ndërthurur ËÇ, luksoz, të arta dhe të zeza']
]){
 test(language+' preserves two editable initials '+name,async()=>{
  const kit=await generate(name,prompt,language);
  const variants=enhance(kit,{layout:'symbol',finish:'solid'},prompt).variants;
  assert.equal(variants.length,3);
  assert.equal(new Set(variants.map(v=>v.document.creative.architecture)).size,3);
  for(const v of variants){
   const {layers,creative:c}=v.document;
   assert.equal(c.glyphs,name);
   assert.match(c.architecture,/^interlaced-/);
   assert.deepEqual(layers.map(l=>l.fill),['#b28a3e','#14151b']);
   assert.deepEqual(layers.map(l=>l.id),['creative-mark','creative-accent']);
   const [a,b]=layers.map(l=>flatten(l.commands));
   assert.ok(area(a)>100&&area(b)>100);
   assert.ok(area(combine(a,b,'intersect'))<1);
   assert.ok(box(a).maxX>box(b).minX);
   if(name==='ËÇ'){
    const bounds=box(a);
    assert.equal(a.filter(r=>box([r]).maxY<bounds.minY+.27*(bounds.maxY-bounds.minY)).length,2);
   }
   assert.ok(v.quality.pixel.acceptable);
  }
 });
}
test('saved seed reproduces a single slot and preserves a single requested ink',async()=>{
 const prompt='artistic monogram AR, blue';
 const {variants}=await generate('Aurora',prompt);
 const replay=await generate('Aurora',prompt,'en',{slot:1});
 assert.deepEqual(replay.variants[0].document.layers,variants[1].document.layers);
 assert.deepEqual(variants[1].document.layers.slice(0,2).map(l=>l.fill),['#2563eb','#2563eb']);
});
test('existing explicit design constraints take precedence',async()=>{
 for(const prompt of ['artistic monogram AR mirror','artistic monogram AR open contour','artistic monogram AR negative space','artistic monogram A','custom monogram AB']){
  const kit=await generate('Aurora',prompt,'en',{slot:0});
  assert.ok(!kit.variants[0].document.creative.architecture?.startsWith('interlaced-'));
 }
});
test('quoted brand labels do not request interlacing',()=>{
 assert.equal(interpret('Logo for "Artistic" with monogram AX',{name:'Artistic'},creative).artisticInitials,false);
});
