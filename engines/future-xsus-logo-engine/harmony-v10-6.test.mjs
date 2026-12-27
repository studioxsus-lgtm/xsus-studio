import test from 'node:test';
import assert from 'node:assert/strict';
import {composeCreative} from './creative-v2/compose.mjs';
import {interpret} from './creative-v2/intent.mjs';
import {enhance} from './graphic-v3/professional.mjs';
import {renderGraphic} from './graphic-v3/scene.mjs';

const creative={version:'2.0.0',seed:42,slot:0};
const brief={name:'XSUS'};
const prompt='custom monogram X, blue and violet';
const {kit}=await composeCreative({prompt,language:'en',brief,strategy:{},creative});
const options={layout:'horizontal',width:800,height:320,finish:'neon',slogan:'THE X IDENTITY'};
const make=(p={})=>enhance(kit,{...options,...p},prompt).variants[0];

test('wide lockup closes excess space and enlarges the label without cropping effects',()=>{
 const {quality:q,document:d}=make(),m=q.composition;
 assert.ok(m.changed&&m.safe);
 assert.ok(m.score>m.before.score);
 assert.ok(m.nameWidth>m.before.nameWidth*1.5);
 assert.ok(m.gap<m.before.gap&&m.gap>=8);
 assert.ok(m.labelGap>0&&m.margin>=11);
 assert.equal(q.pixel.edgeInk,0);
 assert.ok(q.pixel.centerOffset<.1);
 assert.ok(['black','white'].includes(m.preferredSurface));
 assert.equal(d.graphic.layout,'horizontal');
 assert.equal(d.layers.find(l=>l.id==='brand-slogan').text,options.slogan);
 assert.equal(d.layers.filter(l=>l.group==='material-mark').length,10);
});

for(const finish of ['solid','neon','metallic','glass','crystal','3d']){
 test(finish+' on stacked artwork keeps layer order, outlines and coordinates',()=>{
  const {quality:q,document:d,svg}=make({layout:'vertical',finish,width:420,height:600});
  assert.equal(q.composition.safe,true);
  assert.ok(!q.heuristics.review.includes('overlapping_text_bounds'));
  assert.equal(q.pixel.edgeInk,0);
  assert.equal(renderGraphic(JSON.parse(JSON.stringify(d))),svg);
  const name=d.layers.find(l=>l.id==='brand-name'),slogan=d.layers.find(l=>l.id==='brand-slogan');
  assert.ok(name.fontSize>slogan.fontSize&&name.y<slogan.y);
  assert.equal(d.layers.at(-1),slogan);
  assert.ok(name.outline.every(([, ...coords])=>coords.every(Number.isFinite)));
 });
}
test('do not introduce a slogan, alter explicit fonts or mutate input',()=>{
 const original=JSON.stringify(kit);
 const p={font:'dm-sans',slogan:'',finish:'solid'};
 const a=make(p);
 assert.equal(a.svg,make(p).svg);
 assert.equal(JSON.stringify(kit),original);
 assert.equal(a.document.layers.at(-1).fontId,'dm-sans');
 assert.equal(a.quality.composition.labelGap,null);
});
test('leave standalone and special layouts alone',()=>{
 for(const layout of ['symbol','text','circular','diagonal','asymmetric']){
  const v=make({layout,width:512,height:512,finish:'solid',slogan:''});
  assert.equal(v.document.graphic.layout,layout);
  assert.equal(v.quality.composition,undefined);
 }
});
test('lettering is not a request for the monogram ing',()=>{
 assert.equal(interpret('signature lettering, blue',brief,creative).glyphs,null);
 assert.equal(interpret('signature lettering, letters A and B',brief,creative).glyphs,'AB');
});
