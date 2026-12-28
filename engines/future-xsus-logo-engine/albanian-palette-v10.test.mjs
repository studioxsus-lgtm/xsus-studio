import test from 'node:test';
import assert from 'node:assert/strict';
import {interpret,inks} from './creative-v2/intent.mjs';
import {createOrchestrator} from './orchestrator.mjs';
const brief={name:'AURORA',primary:'#ac20ac',secondary:'#ffffff'};
const creative={version:'2.0.0',seed:42,count:3};
const prompt='Krijo një logo luksoze për markën AURORA, me simbol origjinal, ngjyra të arta dhe të zeza, tipografi elegante dhe identitet vizual profesional.';
test('Albanian plural palette follows order and ignores brand labels',()=>{
 for(const phrase of ['të arta dhe të zeza','te arta dhe te zeza','e artë dhe e zezë'])
  assert.deepEqual(interpret('ngjyra '+phrase,brief,creative).colors,['gold','black']);
 assert.deepEqual(interpret('ngjyra të zeza dhe të arta',brief,creative).colors,['black','gold']);
 assert.deepEqual(interpret('Logo për markën Arta me ngjyrë blu',{...brief,name:'Arta'},creative).colors,['blue']);
});
test('AURORA uses gold and black in all three solid concepts with English UI',async()=>{
 const engine=createOrchestrator({
  interpret:async({version,requestId})=>({version,requestId,brief}),
  plan:async({version,requestId,brief})=>({version,requestId,...brief,review_required:false,approved:true})
 });
 const result=await engine.generate({prompt,language:'en',requestId:'test',creative,graphic:{finish:'solid',width:512,height:512}});
 assert.equal(result.status,'generated');
 assert.equal(result.kit.variants.length,3);
 for(const v of result.kit.variants)assert.deepEqual(new Set(v.document.layers.map(l=>l.fill)),new Set([inks.gold,inks.black]));
});
