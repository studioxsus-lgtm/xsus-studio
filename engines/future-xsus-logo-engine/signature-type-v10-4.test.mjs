import {test} from 'node:test';
import assert from 'node:assert/strict';
import {signatureWordmark,signatureMonogram} from './graphic-v3/signature-type.mjs';
import {composeCreative} from './creative-v2/compose.mjs';
import {interpret} from './creative-v2/intent.mjs';
import {enhance} from './graphic-v3/professional.mjs';
import {area} from './creative-v2/contours.mjs';

const creative={version:'2.0.0',seed:42,count:3};
const layer=text=>({text,x:150,y:90,fontSize:56});
async function render(name,prompt,language,options={},all=false){
 const r=await composeCreative({brief:{name},strategy:{},language,creative:all?creative:{...creative,slot:0},prompt});
 assert.equal(r.status,'generated');
 return enhance(r.kit,{width:640,height:360,layout:'text',...options},prompt).variants;
}
for(const [language,name,prompt] of [
 ['sq','ÇELËSI','Shkronja të personalizuara, blu'],
 ['en','NOVA 24','Signature lettering, blue'],
 ['fr','ÉCLAT','Typographie personnalisée, bleu']
]){
 test(language+' preserves editable text in three distinct outlined styles',async()=>{
  const results=await render(name,prompt,language,{},true);
  const names=results.map(v=>v.document.layers.find(l=>l.id==='brand-name'));
  assert.equal(new Set(names.map(l=>l.letterArchitecture)).size,3);
  assert.equal(new Set(names.map(l=>JSON.stringify(l.outline))).size,3);
  for(const l of names){
   assert.equal(l.text,name);
   assert.match(l.letterArchitecture,/^signature-/);
   assert.ok(l.advance<=640*.89+.01);
   assert.ok(l.outline.every(([, ...c])=>c.every(Number.isFinite)));
  }
 });
}
for(const [language,prompt] of [['sq','monogram i personalizuar AB, blu'],['en','custom monogram AB, blue'],['fr','monogramme personnalisé AB, bleu']]){
 test(language+' keeps initials matching brand instead of interpreting the color as letters',async()=>{
  assert.equal(interpret(prompt,{name:'AB'},creative).glyphs,'AB');
  const results=await render('AB',prompt,language,{layout:'symbol'},true);
  for(const v of results){
   assert.equal(v.document.creative.glyphs,'AB');
   assert.deepEqual(v.document.layers.map(l=>l.fill),['#2563eb']);
  }
 });
}
test('cover uppercase, digits, separated words and accented forms',()=>{
 for(const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789ËÇÉÈÊÀÙÏÔÛ'){
  const l=signatureWordmark(layer(c),240,0);
  assert.ok(l?.outline.length,c);
  assert.ok(area(signatureMonogram(c,'Brand',1))>0);
 }
 assert.deepEqual(signatureWordmark(layer('É'),200,0).outline,signatureWordmark(layer('E\u0301'),200,0).outline);
 assert.notDeepEqual(signatureWordmark(layer('Ë'),200,0).outline,signatureWordmark(layer('E'),200,0).outline);
 assert.ok(signatureWordmark(layer('ART STUDIO-24'),200,2));
});
test('explicit font overrides requested lettering',async()=>{
 const [v]=await render('NOVA','signature lettering','en',{font:'dm-sans'});
 assert.equal(v.document.layers[0].fontId,'dm-sans');
 assert.ok(!v.document.layers[0].letterArchitecture?.startsWith('signature-'));
});
test('standard typesetting handles unsupported casing and circular paths',async()=>{
 for(const [name,layout] of [['Nova','text'],['NOVA','circular']]){
  const [v]=await render(name,'signature lettering','en',{layout});
  const l=v.document.layers.find(x=>x.id==='brand-name');
  assert.equal(l.text,name);
  assert.ok(l.outline.length&&!l.letterArchitecture?.startsWith('signature-'));
 }
});
test('keep slogan separate from lettering',async()=>{
 const [v]=await render('NOVA','signature lettering','en',{layout:'vertical',slogan:'A new day'});
 const slogan=v.document.layers.find(l=>l.id==='brand-slogan');
 assert.equal(slogan.text,'A new day');
 assert.ok(!slogan.letterArchitecture?.startsWith('signature-'));
});
test('twelve slots retain distinct outlines with repeatable sizing',()=>{
 const seen=new Set();
 for(let slot=0;slot<12;slot++){
  const a=signatureWordmark(layer('XSUS STUDIO'),220,slot);
  assert.deepEqual(a,signatureWordmark(layer('XSUS STUDIO'),220,slot));
  assert.ok(a.advance<=220.01);
  seen.add(JSON.stringify(a.outline));
 }
 assert.equal(seen.size,12);
});
