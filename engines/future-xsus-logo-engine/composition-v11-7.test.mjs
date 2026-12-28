import test from 'node:test';
import assert from 'node:assert/strict';
import {composeCreative} from './creative-v2/compose.mjs';
import {enhance} from './graphic-v3/professional.mjs';
import {renderGraphic} from './graphic-v3/scene.mjs';

for(const [name,prompt,slogan,finish,layout,minWidth,maxOffset] of [
 ['AURORA','luxury original symbol gold and black','FINE JEWELLERY','solid','horizontal',490,.14],
 ['AR','interwoven monogram AR gold and black luxury','ARCHITECTURE & DESIGN','3d','vertical',210,.03],
 ['XSUS','custom monogram X, blue and violet','THE X IDENTITY','metallic','vertical',260,.02],
 ['ALBANIAN STUDIO','custom monogram A, blue and violet','TIRANË','crystal','horizontal',555,.14]
]){
 test(layout+' optical proportions for '+name,async()=>{
  const {kit}=await composeCreative({prompt,language:'en',brief:{name},strategy:{},creative:{version:'2.0.0',seed:42,slot:0}});
  const [width,height]=layout==='vertical'?[512,512]:[800,320];
  const options={layout,finish,width,height,slogan};
  const make=()=>enhance(kit,options,prompt).variants[0];
  const {quality:q,document:d,svg}=make();
  assert.ok(q.composition.safe&&q.composition.nameWidth>minWidth);
  assert.ok(q.pixel.centerOffset<maxOffset);
  assert.equal(q.pixel.edgeInk,0);
  assert.equal(d.graphic.layout,layout);
  assert.equal(d.layers.find(l=>l.id==='brand-slogan').text,slogan);
  const title=q.bounds.find(b=>b.id==='brand-name'),tag=q.bounds.find(b=>b.id==='brand-slogan');
  assert.ok(tag.ymin>title.ymax&&tag.ymax-tag.ymin>=10);
  if(name==='AR')assert.ok(tag.xmax-tag.xmin<=title.xmax-title.xmin+.02);
  assert.equal(renderGraphic(JSON.parse(JSON.stringify(d))),svg);
  assert.equal(make().svg,svg);
 });
}
