import test from 'node:test';
import assert from 'node:assert/strict';
import {Resvg} from '@resvg/resvg-js';
import {createOrchestrator} from './orchestrator.mjs';
import {brandPresentation,surfaces} from './graphic-v3/brand-presentation.mjs';
const engine=createOrchestrator({
 interpret:async({version,requestId})=>({version,requestId,brief:{name:'NORA',primary:'#2563eb',secondary:'#743cd3'}}),
 plan:async({version,requestId,brief})=>({version,requestId,...brief,review_required:false,approved:true})
});
const request={prompt:'restaurant bleu et or',language:'fr',requestId:'test',creative:{version:'2.0.0',seed:42,count:3},graphic:{layout:'horizontal'}};
const {kit}=await engine.generate(request);
const p=kit.brandPresentation;
const raster=svg=>new Resvg(svg).render();
test('presentation follows actual recommendation and keeps vector outlines',()=>{
 assert.equal(p.variantIndex,kit.creativeRanking.recommendedIndex);
 assert.equal(p.slot,kit.variants[p.variantIndex].document.creative.slot);
 assert.ok(p.typography.some(t=>t.role==='brand-name'&&t.outlined));
 assert.ok(p.palette.includes('#2563eb'));
 assert.equal(p.svg.match(/<use /g).length,4);
 assert.equal(p.svg.match(/id="logo"/g).length,1);
});
test('alternate selection is deterministic and leaves gallery untouched',()=>{
 const original=JSON.stringify(kit),i=(p.variantIndex+1)%3;
 const selected=brandPresentation(kit,i);
 assert.equal(selected.slot,kit.variants[i].document.creative.slot);
 assert.ok(selected.svg!==p.svg);
 assert.ok(brandPresentation(kit).svg===p.svg);
 assert.ok(original===JSON.stringify(kit));
});
test('rejects invalid selection, surface and failed quality',()=>{
 for(const i of [-1,3,1.5,'1'])assert.throws(()=>brandPresentation(kit,i),/unapproved/);
 assert.throws(()=>brandPresentation({...kit,automaticQuality:{acceptable:false}}),/unapproved/);
 assert.throws(()=>brandPresentation(kit,0,'constructor'),/unsupported/);
});
test('ignores injected SVG and escapes labels',()=>{
 const copy=structuredClone(kit),v=copy.variants[p.variantIndex];
 v.svg='<script/>';v.document.layers.find(l=>l.type==='text').text='<script/>';
 const out=brandPresentation(copy);
 assert.ok(!out.svg.includes('<script'));
 assert.ok(out.svg.includes('&lt;script'));
});
test('chooses a dark surface for white artwork',()=>{
 const copy=structuredClone(kit);
 for(const l of copy.variants[p.variantIndex].document.layers){delete l.gradient;l.fill='#ffffff'}
 const out=brandPresentation(copy);
 assert.equal(out.background,'#101522');
 assert.equal(out.reviewContrast,false);
});
test('legacy generation has no presentation dependency',async()=>{
 const result=await engine.generate({...request,graphic:undefined});
 assert.equal(result.status,'generated');
 assert.equal(result.kit.brandPresentation,undefined);
});
const board=raster(p.svg),pixels=board.pixels;
for(const [i,s] of surfaces.entries())test(s+' matches standalone export without bleed',()=>{
 const single=raster(brandPresentation(kit,p.variantIndex,s).svg);
 assert.equal(single.width,720);assert.equal(single.height,500);
 const data=single.pixels;
 let differences=0;
 for(let y=0;y<500;y+=2)for(let x=0;x<720;x+=2){
  const pos=4*((y+Math.floor(i/2)*512)*board.width+x+i%2*732);
  if(Math.abs(pixels[pos]-data[(y*720+x)*4])>4)differences++;
 }
 assert.ok(differences<100,'mismatch '+differences);
});
