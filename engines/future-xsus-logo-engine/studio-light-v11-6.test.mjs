import test from 'node:test';
import assert from 'node:assert/strict';
import {Resvg} from '@resvg/resvg-js';
import {applyMaterial,materialPlan} from './graphic-v3/materials.mjs';
import {renderGraphic} from './graphic-v3/scene.mjs';
import {verifyGraphic} from './graphic-v3/verification.mjs';
import {box,flatten,layer} from './creative-v2/contours.mjs';

const ring=layer('mark',[
 [[40,40],[216,40],[216,216],[40,216]],
 [[88,88],[88,168],[168,168],[168,88]]
],'#b28a3e');
const doc={version:'1.0.0',graphic:{version:'3.0.0'},width:256,height:256,layers:[ring]};
const draw=d=>new Resvg(renderGraphic(d)).render();
const alpha=(pixels,x,y)=>pixels[4*(y*256+x)+3];
import {studioLight} from './graphic-v3/studio-light.mjs';

test('directions, strength and depth are multilingual',()=>{
 assert.deepEqual(studioLight('dritë nga e djathta, reflektime të forta, thellësi e madhe'),{ray:180,power:1,depth:1.55});
 assert.deepEqual(studioLight('lumière douce en haut à gauche, faible profondeur'),{ray:45,power:.48,depth:.55});
 assert.equal(studioLight('light from the left').ray,0);
 assert.equal(studioLight('light from bottom-right').ray,-135);
});
test('literal brand and excluded instructions preserve defaults',()=>{
 assert.deepEqual(studioLight('Logo "Light from left", without strong reflections, avoid deep extrusion','Light from left',72),studioLight('',null,72));
});
const find=(d,id)=>d.layers.find(l=>l.id==='fx-0-'+id);
const finish=(kind,prompt)=>applyMaterial(doc,kind,0,false,studioLight(prompt));
for(const kind of ['metallic','crystal','3d']){
 test(kind+' moves highlights across the same silhouette',()=>{
  const a=finish(kind,'light from left'),b=finish(kind,'light from right');
  assert.ok(find(a,30).gradient.cx<find(b,30).gradient.cx);
  const x=draw(a).pixels,y=draw(b).pixels;
  assert.ok(!Buffer.from(x).equals(Buffer.from(y)));
  for(const p of [x,y]){
   assert.equal(alpha(p,128,128),0);
   assert.equal(alpha(p,255,128),0);
  }
  for(const d of [a,b])verifyGraphic(d);
  if(kind==='3d'){
   for(const id of [0,4])assert.deepEqual(find(a,id).commands,find(b,id).commands);
   assert.notDeepEqual(find(a,4).gradient,find(b,4).gradient);
  }
 });
}
test('depth increases independently of light direction',()=>{
 const [a,b,c]=['shallow extrusion','','deep extrusion'].map(s=>box(flatten(find(finish('3d',s),0).commands)).maxX);
 assert.ok(216<a&&a<b&&b<c&&c<256);
});
test('neon keeps its own glow',()=>{
 assert.deepEqual(finish('neon','light from right'),finish('neon','light from left'));
});
