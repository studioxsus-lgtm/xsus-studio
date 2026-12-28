import test from 'node:test';
import assert from 'node:assert/strict';
import {composeCreative} from './creative-v2/compose.mjs';
import {interpret} from './creative-v2/intent.mjs';
import {area,combine,flatten} from './creative-v2/contours.mjs';
import {enhance} from './graphic-v3/professional.mjs';
import {prepareInks} from './graphic-v3/brand-inks.mjs';
import {renderGraphic} from './graphic-v3/scene.mjs';
import {pixelQuality} from './graphic-v3/pixel-quality.mjs';

const brief={name:'VERA'},creative={version:'2.0.0',seed:42,count:12};
const parse=prompt=>interpret(prompt,brief,creative);
async function generate(prompt,extra={}){
 const r=await composeCreative({prompt,language:'en',brief,strategy:{},creative:{...creative,...extra}});
 assert.equal(r.status,'generated');
 return r.kit;
}
for(const [id,sq,fr] of [
 ['tiger','tigër','tigre'],['panther','panterë','panthère'],['horse','kalë','cheval'],
 ['bear','ari','ours'],['deer','dre','cerf'],['owl','buf','hibou'],['snake','gjarpër','serpent'],
 ['shark','peshkaqen','requin'],['phoenix','feniks','phénix'],['dragon','dragua','dragon']
]){
 test(id+' recognizes SQ, EN and FR, renders 12 variants and replays one slot',async()=>{
  for(const p of ['Maskotë me '+sq,'Mascotte '+fr,id+' mascot'])assert.deepEqual(parse(p).required,[id]);
  const prompt=id+' mascot gold and black';
  const kit=await generate(prompt);
  assert.equal(new Set(kit.variants.map(v=>v.document.creative.architecture)).size,12);
  for(const v of kit.variants){
   assert.ok(v.document.creative.architecture.startsWith('mascot-'+id+'-'));
   const [a,b]=v.document.layers.filter(l=>l.type==='path').map(l=>flatten(l.commands));
   assert.ok(area(a)>100&&area(b)>100);
   assert.ok(area(combine(a,b,'intersect'))<2);
  }
  const replay=await generate(prompt,{slot:7});
  assert.deepEqual(replay.variants[0].document.layers,kit.variants[7].document.layers);
 });
 test(id+' has three legible silhouettes at 32px',async()=>{
  const prompt=id+' mascot blue and gold';
  const kit=await generate(prompt,{count:3});
  const variants=enhance(kit,{layout:'symbol',finish:'solid'},prompt).variants;
  for(const v of variants){
   const svg=renderGraphic(prepareInks(v.document,'mono-black').document);
   const q=pixelQuality(svg,{size:32});
   assert.ok(q.acceptable&&q.edgeInk===0&&q.coverage>.05);
  }
 });
}
test('gold and bear in Albanian and literal animal names',()=>{
 assert.deepEqual(parse('Maskotë me ari').colors,[]);
 assert.deepEqual(parse('Simbol me ngjyrë ari').colors,['gold']);
 assert.deepEqual(parse('Simbol me ngjyrë ari').required,[]);
 assert.deepEqual(parse('Maskotë tigri pa dragua').required,['tiger']);
 assert.deepEqual(interpret('Logo for “Black Panther” in red',{name:'Black Panther'},creative).required,[]);
});
test('animal and secondary subject remain on the fusion path',async()=>{
 const kit=await generate('Fuse owl and sun in blue and gold',{count:3});
 assert.ok(kit.variants.every(v=>v.document.creative.architecture?.startsWith('fusion-owl-sun-')));
});
test('bird and dragon designs follow the requested pose',async()=>{
 for(const [name,mode] of [['owl',2],['dragon',2],['phoenix',0]]){
  const k=await generate(name+' with wings spread',{slot:0});
  assert.equal(k.variants[0].document.creative.architecture,'mascot-'+name+'-'+mode+'-0');
 }
});
