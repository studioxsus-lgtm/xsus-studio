import test from 'node:test';
import assert from 'node:assert/strict';
import {composeCreative} from './creative-v2/compose.mjs';
import {interpret} from './creative-v2/intent.mjs';
import {area,combine,flatten} from './creative-v2/contours.mjs';
import {enhance} from './graphic-v3/professional.mjs';
import {prepareInks} from './graphic-v3/brand-inks.mjs';
import {renderGraphic} from './graphic-v3/scene.mjs';
import {pixelQuality} from './graphic-v3/pixel-quality.mjs';

const brief={name:'VERA'},creative={version:'2.0.0',seed:42,count:3};
async function generate(prompt,extra={},language='en'){
 const r=await composeCreative({prompt,language,brief,strategy:{},creative:{...creative,...extra}});
 assert.equal(r.status,'generated');
 return r.kit;
}
const family=v=>v.document.creative.architecture;
for(const [id,sq,fr] of [['lion','luan','lion'],['wolf','ujk','loup'],['fox','dhelpër','renard'],['eagle','shqiponjë','aigle']]){
 test(id+' has 12 distinct constructions and deterministic replay',async()=>{
  const prompt=id+' mascot gold and black';
  const kit=await generate(prompt,{count:12});
  assert.equal(new Set(kit.variants.map(family)).size,12);
  for(const v of kit.variants){
   assert.ok(family(v).startsWith('mascot-'+id+'-'));
   const [a,b]=v.document.layers.filter(l=>l.type==='path').map(l=>flatten(l.commands));
   assert.ok(area(a)>100&&area(b)>100);
   assert.ok(area(combine(a,b,'intersect'))<2);
  }
  const replay=await generate(prompt,{count:12,slot:7});
  assert.deepEqual(replay.variants[0].document.layers,kit.variants[7].document.layers);
 });
 test(id+' survives multilingual briefs and 32px mono export',async()=>{
  for(const [lang,prompt] of [['sq','Maskotë me '+sq],['fr','Mascotte '+fr]]){
   const kit=await generate(prompt,{},lang);
   const variants=enhance(kit,{layout:'symbol',finish:'solid'},prompt).variants;
   for(const v of variants){
    assert.ok(family(v).startsWith('mascot-'+id+'-'));
    const svg=renderGraphic(prepareInks(v.document,'mono-black').document);
    const q=pixelQuality(svg,{size:32});
    assert.ok(q.acceptable&&q.edgeInk===0&&q.coverage>.05);
   }
  }
 });
}
test('view cues put the requested animal pose first',async()=>{
 for(const [p,f] of [['shqiponjë me krahë të hapur','eagle-1'],['aigle de face','eagle-2'],['wolf in profile','wolf-1'],['dhelpër në profil','fox-1']]){
  assert.equal(family((await generate(p,{slot:0})).variants[0]),'mascot-'+f+'-0');
 }
});
test('brand labels and exclusion clauses do not introduce animals',()=>{
 assert.deepEqual(interpret('Logo for "Wolf"',{name:'Wolf'},creative).required,[]);
 assert.deepEqual(interpret('fox without wolf',brief,creative).required,['fox']);
 assert.equal(interpret('fox, without eagle in profile',brief,creative).animalView,undefined);
});
test('fusion retains priority over a standalone mascot',async()=>{
 const kit=await generate('Fuse wolf and sun, blue and gold');
 assert.ok(kit.variants.every(v=>family(v)?.startsWith('fusion-wolf-sun-')));
});
test('compound shades count once unless two separate blues were requested',()=>{
 for(const p of ['deep blue','bleu profond','blu e thellë']){
  assert.deepEqual(interpret(p,brief,creative).colors,['deepBlue']);
  assert.deepEqual(interpret(p+' and blue',brief,creative).colors,['deepBlue','blue']);
 }
});
