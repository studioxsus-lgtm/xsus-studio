import test from 'node:test';
import assert from 'node:assert/strict';
import {Resvg} from '@resvg/resvg-js';
import {createOrchestrator} from './orchestrator.mjs';
import {brandPresentation} from './graphic-v3/brand-presentation.mjs';

const engine=createOrchestrator({
 interpret:async({version,requestId})=>({version,requestId,brief:{name:'XSUS',primary:'#2563eb',secondary:'#743cd3'}}),
 plan:async({version,requestId,brief})=>({version,requestId,...brief,review_required:false,approved:true})
});
const request={prompt:'custom monogram X, blue and violet, metallic',language:'en',requestId:'test',
 creative:{version:'2.0.0',seed:42,count:3},graphic:{width:800,height:320,layout:'horizontal',slogan:'THE X IDENTITY'}};
const {kit}=await engine.generate(request);
const i=kit.creativeRanking.recommendedIndex;
import {prepareInks,labelContrast} from './graphic-v3/brand-inks.mjs';

test('contrasting color exports preserve materials, outlines and original gallery',()=>{
 const original=JSON.stringify(kit);
 for(const surface of ['light','dark']){
  const out=brandPresentation(kit,i,surface);
  assert.equal(out.reviewContrast,false);
  assert.ok(out.contrastCoverage>=.95);
  assert.equal(out.labels.length,2);
  assert.ok(out.labels.every(l=>l.pass));
  assert.match(out.svg,/linearGradient/);
  assert.match(out.svg,/THE X IDENTITY/);
  assert.equal(out.svg,brandPresentation(kit,i,surface).svg);
  const d=kit.variants[i].document;
  const result=prepareInks(d,surface).document;
  assert.deepEqual(result.layers.map(l=>l.commands??l.outline),d.layers.map(l=>l.commands??l.outline));
 }
 assert.equal(JSON.stringify(kit),original);
});
test('single ink exports have identical transparent silhouettes without material overlays',()=>{
 const alpha=[];
 for(const surface of ['mono-black','mono-white']){
  const out=brandPresentation(kit,i,surface);
  assert.doesNotMatch(out.svg,/Gradient|data-layer-id="(?:facet|fx)-/);
  assert.match(out.svg,/THE X IDENTITY/);
  const pixels=new Resvg(out.svg).render().pixels;
  let solid=0;
  for(let j=0;j<pixels.length;j+=4){
   const value=surface==='mono-black'?0:pixels[j+3];
   if(pixels[j+3]===255)solid++;
   if([0,1,2].some(k=>pixels[j+k]!==value))assert.fail('unexpected ink');
  }
  assert.ok(solid>100);
  assert.equal(pixels[3],0);
  alpha.push(pixels.filter((_,k)=>k%4===3));
 }
 assert.deepEqual(alpha[0],alpha[1]);
});
test('a faint slogan cannot hide behind an opaque symbol',()=>{
 const copy=structuredClone(kit),d=copy.variants[i].document;
 const slogan=d.layers.find(l=>l.id==='brand-slogan');
 slogan.opacity=.05;
 assert.equal(labelContrast(d,'#ffffff').find(l=>l.id==='brand-slogan').pass,false);
 assert.equal(brandPresentation(copy,i,'light').reviewContrast,true);
 assert.equal(brandPresentation(copy,i).reviewContrast,true);
});
test('reject unapproved and unknown exports and ignore cached SVG',()=>{
 const copy=structuredClone(kit);
 copy.variants[i].svg='<script/>';
 assert.equal(brandPresentation(copy,i,'dark').svg,brandPresentation(kit,i,'dark').svg);
 assert.throws(()=>brandPresentation(copy,i,'mono-red'),/unsupported/);
 copy.automaticQuality.acceptable=false;
 assert.throws(()=>brandPresentation(copy,i,'mono-white'),/unapproved/);
});
