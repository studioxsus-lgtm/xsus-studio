import test from 'node:test';
import assert from 'node:assert/strict';
import {interpret} from './creative-v2/intent.mjs';
import {composeCreative} from './creative-v2/compose.mjs';
import {expressive,runners} from './creative-v2/character.mjs';
import {mascot} from './creative-v2/mascot.mjs';
import {area,combine} from './creative-v2/contours.mjs';

const brief={name:'VERA'},creative={version:'2.0.0',seed:42,count:3};
const parse=p=>interpret(p,brief,creative).character;
for(const [id,...requests] of [
 ['run','kalë në vrap','running horse','cheval au galop'],
 ['stand','ujk në këmbë','standing wolf','loup debout'],
 ['leap','dre që kërcen','leaping deer','cerf qui saute'],
 ['happy','dhelpër e buzëqeshur','friendly fox','renard souriant'],
 ['calm','ari i qetë','calm bear','ours calme'],
 ['fierce','luan i egër','angry lion','lion féroce']
]){
 test(id+' mapped in SQ, EN, FR with stable regeneration',async()=>{
  for(const request of requests)assert.equal(parse(request),id);
  const generate=extra=>composeCreative({prompt:requests[0],language:'sq',brief,strategy:{},creative:{...creative,...extra}});
  const r=await generate({});
  assert.equal(r.status,'generated');
  for(const v of r.kit.variants)assert.ok(v.document.creative.architecture.includes('-'+id+'-'));
  const replay=await generate({slot:2});
  assert.deepEqual(replay.kit.variants[0].document.layers,r.kit.variants[2].document.layers);
 });
}
test('literal names, profile, unrelated subjects and mixed requests stay separate',()=>{
 for(const p of ['calm owl','fox profile happy','running shoe','lion and wolf running','happy fox and crown'])assert.equal(parse(p),undefined);
 assert.equal(interpret('logo for Happy with fox',{name:'Happy'},creative).character,undefined);
});
for(const animal of runners)test(animal+' has distinct printable poses with two inks',()=>{
 const seen=new Set();
 for(const kind of ['stand','run','leap',...(expressive.includes(animal)?['happy','calm','fierce']:[])]){
  for(let i=0;i<12;i++){
   const {paths,boundary}=mascot(animal,i,42,null,kind);
   const main=paths.slice(0,boundary),ink=paths.slice(boundary);
   assert.ok(area(main)>100&&area(ink)>100);
   assert.ok(area(combine(main,ink,'intersect'))<3,kind+' '+i);
   const silhouette=JSON.stringify(combine(paths));
   assert.ok(!seen.has(silhouette));seen.add(silhouette);
  }
 }
});
