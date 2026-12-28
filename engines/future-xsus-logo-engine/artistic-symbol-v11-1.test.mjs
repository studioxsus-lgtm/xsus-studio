import test from 'node:test';
import assert from 'node:assert/strict';
import {composeCreative} from './creative-v2/compose.mjs';
import {createOrchestrator} from './orchestrator.mjs';
import {interpret} from './creative-v2/intent.mjs';
const creative={version:'2.0.0',seed:42,count:6};
async function generate(prompt,language='en',extra={},name='AURORA'){
 const r=await composeCreative({prompt,language,brief:{name},strategy:{},creative:{...creative,...extra}});
 assert.equal(r.status,'generated');
 return r.kit.variants;
}
const family=v=>v.document.creative.architecture;
const vector=v=>v.document.layers.filter(l=>l.type==='path').map(l=>l.commands);
for(const [language,prompt] of [['sq','simbol artistik, të arta dhe të zeza'],['en','artistic symbol gold and black'],['fr','symbole artistique or et noir']]){
 test(language+' creates six distinct editable artistic symbols',async()=>{
  const results=await generate(prompt,language);
  assert.equal(new Set(results.map(family)).size,6);
  for(const v of results){
   assert.match(family(v),/^synthesis-art-/);
   assert.equal(vector(v).length,2);
   assert.ok(v.quality.fidelity.acceptable&&v.quality.harmony.acceptable);
   assert.doesNotMatch(v.svg,/NaN|Infinity|<image/);
  }
 });
}
test('saved slot is reproducible and brand-sensitive',async()=>{
 const replay=(name,revision=0)=>generate('luxury original symbol','en',{slot:0,revision},name).then(a=>vector(a[0]));
 const a=await replay('AURORA');
 assert.deepEqual(a,await replay('AURORA'));
 assert.notDeepEqual(a,await replay('VERA'));
 assert.notDeepEqual(a,await replay('AURORA',1));
});
test('brand labels alone cannot activate art mode',()=>{
 assert.equal(interpret('Logo for "Artistic Symbol"',{name:'Artistic Symbol'},creative).artisticSymbol,false);
});
test('preserves explicit motifs and negative space routing',async()=>{
 for(const prompt of ['artistic symbol with a rocket','artistic symbol negative space']){
  const [v]=await generate(prompt,'en',{slot:0});
  assert.ok(!family(v)?.startsWith('synthesis-art-'));
 }
});
test('art direction retains six families for the professional AURORA brief',async()=>{
 const engine=createOrchestrator({
  interpret:async({version,requestId})=>({version,requestId,brief:{name:'AURORA',primary:'#ac20ac',secondary:'#ffffff'}}),
  plan:async({version,requestId,brief})=>({version,requestId,...brief,review_required:false,approved:true})
 });
 const prompt='Krijo një logo luksoze për markën AURORA, me simbol origjinal, ngjyra të arta dhe të zeza, tipografi elegante dhe identitet vizual profesional.';
 const r=await engine.generate({prompt,language:'en',requestId:'art',creative,graphic:{finish:'solid',width:512,height:512}});
 assert.equal(r.status,'generated');
 assert.ok(r.kit.automaticQuality.acceptable);
 assert.equal(new Set(r.kit.variants.map(family)).size,6);
});
