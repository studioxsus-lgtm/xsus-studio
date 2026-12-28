import test from 'node:test';
import assert from 'node:assert/strict';
import {createOrchestrator} from './orchestrator.mjs';
import {inspectVariant,automaticQuality} from './graphic-v3/automatic-quality.mjs';
import {renderGraphic} from './graphic-v3/scene.mjs';

const engine=createOrchestrator({
 interpret:async({version,requestId})=>({version,requestId,brief:{name:'ARTE',primary:'#2563eb',secondary:'#743cd3'}}),
 plan:async({version,requestId,brief})=>({version,requestId,...brief,review_required:false,approved:true})
});
function run(width,height,layout,extra={}){
 return engine.generate({prompt:'restaurant blue',language:'en',requestId:'art',
  creative:{version:'2.0.0',seed:42,count:3,...extra},graphic:{layout,width,height,slogan:'THE X IDENTITY'}});
}
const quality={pixel:{width:96,height:96,edgeInk:0,centerOffset:.04,coverage:.16,acceptable:true},
 visual:{acceptable:true},artistic:{smallScale:true,scaleStable:true,harmony:.9},contrast:[{onBlack:5,onWhite:4}]};
const fixture=(q=quality)=>({quality:q,document:{creative:{slot:2,name:'ARTE',seed:42,brief:'restaurant blue'}}});

test('reject missing or nonfinite measurements',()=>{
 for(const q of [{},{...quality,pixel:{...quality.pixel,coverage:NaN}},{...quality,visual:null}]){
  assert.deepEqual(inspectVariant(fixture(q)).reasons,['missing_measurements']);
 }
});
test('high score does not override clipped or overlapping artwork',()=>{
 for(const q of [{...quality,pixel:{...quality.pixel,edgeInk:1}},
  {...quality,heuristics:{review:['overlapping_text_bounds']}},{...quality,artistic:{smallScale:false}},
  {...quality,visual:{acceptable:false}},{...quality,fidelity:{acceptable:false}}]){
  const check=inspectVariant(fixture(q));
  assert.ok(check.score>=70);
  assert.equal(check.pass,false);
 }
});
test('a low measured score fails even without critical flags',()=>{
 const v=fixture({...quality,pixel:{...quality.pixel,centerOffset:.21,coverage:.026},
  contrast:[{onWhite:1,onBlack:1}],artistic:{smallScale:true,harmony:0}});
 assert.ok(inspectVariant(v).reasons.includes('low_quality_score'));
});
test('healthy results incur no extra generation',async()=>{
 const v=fixture(),r=await automaticQuality([v],()=>assert.fail('unexpected retry'));
 assert.equal(r.variants[0],v);
 assert.equal(r.report.attempts,0);
 assert.equal(r.report.acceptable,true);
});
test('single slot retries keep slot and reject a changed identity',async()=>{
 const first=fixture({}),wrong=fixture();
 wrong.document.creative.name='OTHER';
 const r=await automaticQuality([first],async(slot,attempt)=>{
  assert.equal(slot,2);
  return attempt===1?wrong:fixture();
 });
 assert.equal(r.report.attempts,2);
 assert.equal(r.report.accepted,1);
 assert.equal(r.variants[0].document.creative.name,'ARTE');
});
test('empty retry results cannot spin indefinitely',async()=>{
 const r=await automaticQuality([fixture({})],async()=>null);
 assert.equal(r.report.attempts,2);
 assert.equal(r.report.acceptable,false);
 assert.equal(r.report.rejected[0].slot,2);
});
test('repair sparse wordmarks and preserve source text and replay',async()=>{
 const r=await run(512,512,'text');
 assert.equal(r.status,'generated');
 for(const v of r.kit.variants){
  assert.ok(v.quality.refinement.wordmarkScale>1);
  assert.ok(v.quality.pixel.coverage>v.quality.refinement.coverageBefore);
  assert.deepEqual(v.document.layers.map(l=>l.text),['ARTE','THE X IDENTITY']);
  assert.equal(renderGraphic(JSON.parse(JSON.stringify(v.document))),v.svg);
 }
});
test('repair a mixed gallery without a quality keyword and keep the good slot',async()=>{
 const r=await run(320,750,'horizontal');
 assert.equal(r.status,'generated');
 assert.ok(r.kit.automaticQuality.accepted>0);
 assert.equal(r.kit.variants[0].document.creative.revision,0);
 assert.equal(r.kit.qualityGate.eligibleCount,3);
 assert.deepEqual(r.kit.variants.map(v=>v.document.creative.slot),[0,1,2]);
 assert.ok(r.kit.variants.every(v=>inspectVariant(v).pass));
});
test('reject the gallery rather than deliver remaining failures',async()=>{
 const r=await run(320,960,'horizontal');
 assert.equal(r.status,'review_required');
 assert.equal(r.kit,undefined);
 assert.equal(r.qualityReview.stage,'automatic_quality');
 assert.ok(r.qualityReview.attempts<=6&&r.qualityReview.rejected.length>0);
});
test('revision limit and single-slot regeneration are respected',async()=>{
 const r=await run(320,960,'horizontal',{slot:2,revision:2147483647});
 assert.equal(r.status,'review_required');
 assert.equal(r.qualityReview.rejected[0].slot,2);
});
