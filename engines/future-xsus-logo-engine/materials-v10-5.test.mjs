import test from 'node:test';
import assert from 'node:assert/strict';
import {Resvg} from '@resvg/resvg-js';
import {composeCreative} from './creative-v2/compose.mjs';
import {enhance,graphicOptions} from './graphic-v3/professional.mjs';
import {materialRequest,materials} from './graphic-v3/materials.mjs';
import {renderGraphic} from './graphic-v3/scene.mjs';
import {interpret} from './creative-v2/intent.mjs';

const creative={version:'2.0.0',seed:42,slot:0};
const brief={name:'XSUS'};
const prompt='custom monogram X, blue and violet';
const {kit}=await composeCreative({prompt,language:'en',brief,strategy:{},creative});
const render=(finish,layout='symbol',text=prompt,width=512,height=512)=>
 enhance(kit,{layout,finish,width,height},text).variants[0];
const flat=render('solid');
for(const kind of materials){
 test(kind+' survives JSON and SVG round trip with distinct transparent raster',()=>{
  const v=render(kind);
  const doc=JSON.parse(JSON.stringify(v.document));
  assert.equal(renderGraphic(doc),v.svg);
  assert.notEqual(v.svg,flat.svg);
  assert.ok(v.quality.visual.acceptable&&v.quality.pixel.acceptable);
  assert.ok(doc.layers.some(l=>l.gradient));
  assert.equal(doc.layers.length,new Set(doc.layers.map(l=>l.id)).size);
  assert.doesNotMatch(v.svg,/NaN|Infinity|<image|<script|foreignObject/);
  const pixels=new Resvg(v.svg,{fitTo:{mode:'width',value:64}}).render().pixels;
  assert.equal(pixels[3],0);
  assert.notDeepEqual(pixels,new Resvg(flat.svg,{fitTo:{mode:'width',value:64}}).render().pixels);
  if(kind==='glass')assert.ok(doc.layers[0].gradient.stops.some(s=>s.opacity<.6));
  if(kind==='crystal')assert.ok(doc.layers.some(l=>l.id.startsWith('facet-')));
  if(kind==='neon'||kind==='3d')assert.ok(doc.layers.some(l=>l.id.startsWith('fx-')));
 });
 test(kind+' preserves lettering and leaves room at small sizes',()=>{
  const v=render('solid','text','signature lettering, '+kind,192,96);
  const name=v.document.layers.find(l=>l.id==='brand-name');
  assert.equal(name.text,'XSUS');
  assert.ok(name.outline.length&&name.gradient);
  assert.ok(!v.quality.heuristics.review.includes('overlapping_text_bounds'));
  assert.equal(v.quality.pixel.edgeInk,0);
 });
}
test('multilingual selection, quoted labels and negative requests',()=>{
 for(const [text,kind] of [['efekt xhami','glass'],['effet cristal','crystal'],['metallic finish','metallic'],['néon','neon'],['efekt 3D','3d']]){
  assert.equal(materialRequest(text,'NOVA','solid'),kind);
 }
 assert.equal(materialRequest('logo for "Crystal"','Crystal','solid'),null);
 for(const text of ['pa neon','sans cristal','without glass']){
  assert.equal(materialRequest(text,'NOVA','solid'),null);
  assert.deepEqual(interpret(text,brief,creative).unknown,[]);
 }
 assert.equal(materialRequest('neon','NOVA','linear'),null);
 assert.throws(()=>graphicOptions({finish:'unknown'}),/invalid_graphic_choice/);
});
test('a material on the mark leaves the wordmark and slogan intact',()=>{
 const v=enhance(kit,{layout:'vertical',finish:'glass',slogan:'STUDIO'},prompt).variants[0];
 const labels=v.document.layers.filter(l=>l.type==='text');
 assert.deepEqual(labels.map(l=>l.text),['XSUS','STUDIO']);
 assert.ok(labels.every(l=>!l.gradient));
});
