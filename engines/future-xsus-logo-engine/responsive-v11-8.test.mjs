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
test('mobile uses symbol and name, other surfaces retain the full design',()=>{
 const original=JSON.stringify(kit),mobile=brandPresentation(kit,i,'mobile');
 assert.equal(kit.brandPresentation.mode,'symbol-name');
 assert.equal(mobile.mode,'symbol-name');
 assert.match(mobile.svg,/<use xlink:href="#symbol"/);
 const visible=mobile.svg.slice(mobile.svg.lastIndexOf('</defs>')+7);
 assert.match(visible,/aria-label="XSUS"/);
 assert.doesNotMatch(mobile.svg,/THE X IDENTITY/);
 for(const s of ['card','sign','bag']){
  const out=brandPresentation(kit,i,s);
  assert.match(out.svg,/THE X IDENTITY/);
  assert.match(out.svg,/<use xlink:href="#logo"/);
 }
 assert.equal(JSON.stringify(kit),original);
});
test('transparent icon is vector-only, measured and deterministic',()=>{
 const out=brandPresentation(kit,i,'icon');
 assert.equal(out.svg,brandPresentation(kit,i,'icon').svg);
 assert.doesNotMatch(out.svg,/aria-label|<image|<script|brand-slogan|brand-name/);
 assert.match(out.svg,/linearGradient/);
 assert.deepEqual(out.checks.map(c=>c.size),[32,64,128]);
 for(const c of out.checks){
  assert.ok(c.pass&&c.edgeInk===0);
  const {pixels,width}=new Resvg(out.svg,{fitTo:{mode:'width',value:c.size}}).render();
  assert.equal(width,c.size);
  assert.ok(pixels.some((v,j)=>j%4===3&&v>128));
 }
 assert.ok(out.bounds[0]>40&&out.bounds[1]>40);
});
test('never crop a type-only logo into an icon',async()=>{
 const result=await engine.generate({...request,graphic:{layout:'text',finish:'metallic'}});
 assert.equal(result.status,'generated');
 const k=result.kit;
 assert.equal(k.brandPresentation.mode,'full');
 assert.throws(()=>brandPresentation(k,undefined,'icon'),/independent_symbol_unavailable/);
});
test('icon uses the same approval gate and ignores supplied markup',()=>{
 const copy=structuredClone(kit);
 copy.variants[i].svg='<script/>';
 assert.equal(brandPresentation(copy,i,'icon').svg,brandPresentation(kit,i,'icon').svg);
 copy.automaticQuality.acceptable=false;
 assert.throws(()=>brandPresentation(copy,i,'icon'),/unapproved_variant/);
});
