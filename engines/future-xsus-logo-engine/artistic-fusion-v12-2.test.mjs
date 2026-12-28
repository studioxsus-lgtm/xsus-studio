import test from 'node:test';
import assert from 'node:assert/strict';
import {composeCreative} from './creative-v2/compose.mjs';
import {interpret} from './creative-v2/intent.mjs';
import {area,flatten,combine} from './creative-v2/contours.mjs';
import {enhance} from './graphic-v3/professional.mjs';
const brief={name:'VERA'},creative={version:'2.0.0',seed:42,count:3};
async function generate(prompt,language='en',extra={}){
 const r=await composeCreative({prompt,language,brief,strategy:{},creative:{...creative,...extra}});
 assert.equal(r.status,'generated');
 return r.kit;
}
for(const [lang,prompt,ids] of [
 ['sq','Bashko malin, diellin dhe lumin, blu dhe të arta','mountain sun river'],
 ['en','Fuse heart and pulse, red and deep blue','heart wave'],
 ['fr','Fusionne un livre et un soleil, bleu et or','book sun'],
 ['sq','Kombino mburojën me kurorën, të zeza dhe të arta','shield crown'],
 ['en','Fuse eagle and sun, blue and gold','eagle sun'],
 ['fr','Fusionne un arbre et une ampoule, bleu et or','tree bulb'],
 ['en','Fuse shield and crown and sun and book and heart, blue and gold','shield crown sun book heart']
]){
 test('separate vector inks and three directions for '+ids,async()=>{
  const kit=await generate(prompt,lang);
  const variants=enhance(kit,{layout:'vertical',finish:'solid'},prompt).variants;
  assert.equal(new Set(variants.map(v=>v.document.creative.architecture)).size,3);
  for(const {document:d,quality:q} of variants){
   assert.match(d.creative.architecture,/^fusion-/);
   assert.deepEqual(d.creative.subjects,ids.split(' '));
   const [a,b]=d.layers.filter(l=>l.type==='path');
   assert.notEqual(a.fill,b.fill);
   const main=flatten(a.commands),accent=flatten(b.commands);
   assert.ok(area(main)>100&&area(accent)>100);
   assert.ok(area(combine(main,accent,'intersect'))<2);
   assert.equal(q.pixel.edgeInk,0);
  }
  const replay=await generate(prompt,lang,{slot:1});
  assert.deepEqual(replay.variants[0].document.layers,kit.variants[1].document.layers);
 });
}
test('literal brands and exclusions cannot enable fusion',()=>{
 assert.ok(!interpret('Logo for "Fuse" heart and pulse',{name:'Fuse'},creative).fusion);
 assert.ok(!interpret('Bashko malin dhe diellin, pa diell',brief,creative).fusion);
 assert.ok(!interpret('Fuse heart and pulse\n[XSUS symbol: star]',brief,creative).fusion);
});
test('existing layouts and explicit negative space retain their routing',async()=>{
 for(const prompt of ['heart and pulse','fuse heart and pulse negative space']){
  const kit=await generate(prompt);
  assert.ok(kit.variants.every(v=>!v.document.creative.architecture?.startsWith('fusion-')));
 }
});
