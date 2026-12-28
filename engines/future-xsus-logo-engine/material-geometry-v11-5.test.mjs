import test from 'node:test';
import assert from 'node:assert/strict';
import {Resvg} from '@resvg/resvg-js';
import {applyMaterial,materialPlan} from './graphic-v3/materials.mjs';
import {renderGraphic} from './graphic-v3/scene.mjs';
import {verifyGraphic} from './graphic-v3/verification.mjs';
import {composeCreative} from './creative-v2/compose.mjs';
import {enhance} from './graphic-v3/professional.mjs';
import {box,flatten,layer} from './creative-v2/contours.mjs';

const ring=layer('mark',[
 [[40,40],[216,40],[216,216],[40,216]],
 [[88,88],[88,168],[168,168],[168,88]]
],'#b28a3e');
const doc={version:'1.0.0',graphic:{version:'3.0.0'},width:256,height:256,layers:[ring]};
const draw=d=>new Resvg(renderGraphic(d)).render();
const alpha=(pixels,x,y)=>pixels[4*(y*256+x)+3];
for(const kind of ['metallic','crystal','3d']){
 test(kind+' keeps counters transparent and the original face editable',()=>{
  const before=structuredClone(doc),result=applyMaterial(doc,kind);
  assert.deepEqual(doc,before);
  assert.deepEqual(result.layers.find(l=>l.id==='mark').commands,ring.commands);
  const image=draw(result).pixels;
  assert.equal(alpha(image,128,128),0);
  assert.equal(alpha(image,0,0),0);
  assert.equal(alpha(image,60,60),255);
  assert.ok(result.layers.some(l=>l.id==='fx-0-20'));
  assert.doesNotThrow(()=>verifyGraphic(result));
  assert.equal(renderGraphic(result),renderGraphic(JSON.parse(JSON.stringify(result))));
  assert.doesNotMatch(renderGraphic(result),/<image|<filter|<script|NaN|Infinity/);
 });
}
test('crystal cuts have separate gradient directions and stay inside the face',()=>{
 const result=applyMaterial(doc,'crystal'),facets=result.layers.filter(l=>l.id.startsWith('facet-'));
 assert.ok(facets.length>6);
 assert.ok(new Set(facets.map(l=>l.gradient.angle)).size>4);
 const pixels=draw({...result,layers:facets}).pixels;
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){
  if(x<40||x>=216||y<40||y>=216||(x>=88&&x<168&&y>=88&&y<168))assert.equal(alpha(pixels,x,y),0);
 }
});
test('projection moves cap and swept walls to opposite sides at 180 degrees',()=>{
 const right=applyMaterial(doc,'3d',0),left=applyMaterial(doc,'3d',180);
 const bounds=d=>box(flatten(d.layers.find(l=>l.id==='fx-0-0').commands));
 assert.ok(bounds(right).maxX>216&&bounds(left).minX<40);
 assert.ok(right.layers.some(l=>l.id==='fx-0-4'&&l.gradient));
 assert.equal(alpha(draw(right).pixels,224,110),255);
 assert.equal(alpha(draw(left).pixels,224,110),0);
});
for(const [language,prompt,kind] of [
 ['sq','Monogram i personalizuar X, blu dhe vjollcë, efekt metalik 3D','metallic'],
 ['fr','Monogramme personnalisé X, bleu et violet, cristal 3D','crystal'],
 ['en','Custom monogram X, blue and violet, 3D metallic','metallic']
]){
 test(language+' combines depth and finish with untouched labels',async()=>{
  const {kit}=await composeCreative({brief:{name:'XSUS'},prompt,language,strategy:{},creative:{version:'2.0.0',seed:42,slot:0}});
  const v=enhance(kit,{layout:'vertical',finish:'solid',slogan:'STUDIO'},prompt).variants[0];
  const layers=v.document.layers;
  assert.deepEqual(materialPlan(prompt,'XSUS','solid'),{kind,extrude:true});
  assert.ok(layers.some(l=>l.id==='fx-0-0'));
  assert.equal(layers.some(l=>l.id.startsWith('facet-')),kind==='crystal');
  assert.deepEqual(layers.filter(l=>l.type==='text').map(l=>l.text),['XSUS','STUDIO']);
  assert.ok(layers.filter(l=>l.type==='text').every(l=>!l.gradient));
  assert.equal(v.quality.pixel.edgeInk,0);
  assert.equal(new Set(layers.map(l=>l.id)).size,layers.length);
 });
}
test('material combinations honor manual selection, exclusions and quoted names',()=>{
 assert.deepEqual(materialPlan('metallic 3D','X','glass'),{kind:'glass',extrude:false});
 assert.deepEqual(materialPlan('metallic without 3D','X'),{kind:'metallic',extrude:false});
 assert.deepEqual(materialPlan('Logo for "Crystal" in 3D','Crystal'),{kind:'3d',extrude:true});
});
test('dense lettering falls back to a gradient without exceeding the path budget',()=>{
 const commands=[['M',50,50],...Array.from({length:650},(_,i)=>['Q',60,50,80,60+i%30]),['Z']];
 const d=applyMaterial({...doc,layers:[{...ring,commands}]},'3d');
 assert.equal(d.layers.length,1);
 assert.ok(d.layers[0].gradient);
 assert.doesNotThrow(()=>renderGraphic(d));
});
