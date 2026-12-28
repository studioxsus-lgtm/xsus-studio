import test from 'node:test';
import assert from 'node:assert/strict';
import {artisticTypeRequest,artisticWordmark} from './graphic-v3/artistic-type.mjs';
import {composeCreative} from './creative-v2/compose.mjs';
import {enhance} from './graphic-v3/professional.mjs';
import {flatten,box} from './creative-v2/contours.mjs';

const creative={version:'2.0.0',seed:42,count:3};
const layer=text=>({text,x:320,y:180,fontSize:130});
async function gallery(name,prompt,language,options={}){
 const r=await composeCreative({brief:{name},strategy:{},language,creative,prompt});
 assert.equal(r.status,'generated');
 return enhance(r.kit,{width:640,height:360,layout:'text',...options},prompt).variants;
}
for(const [language,name,prompt] of [
 ['sq','ÇELËSI','tipografi artistike të personalizuar'],
 ['en','Aurora 24','custom artistic lettering'],
 ['fr','ÉCLAT','typographie artistique personnalisée']
]){
 test(language+' produces distinct legible editable lettering',async()=>{
  const results=await gallery(name,prompt,language);
  const names=results.map(v=>v.document.layers.find(l=>l.id==='brand-name'));
  assert.deepEqual(names.map(n=>n.letterArchitecture),['artistic-atelier','artistic-arc','artistic-italic']);
  assert.equal(new Set(names.map(n=>JSON.stringify(n.outline))).size,3);
  for(const [i,n] of names.entries()){
   assert.equal(n.text,name);
   assert.ok(n.opticalSpacing&&n.advance<=640*.89+.01);
   assert.ok(results[i].quality.pixel.acceptable);
   assert.ok(n.outline.every(([, ...v])=>v.every(Number.isFinite)));
   const bounds=box(flatten(n.outline));
   assert.ok(bounds.minX>=0&&bounds.minY>=0&&bounds.maxX<=640&&bounds.maxY<=360);
  }
 });
}
test('accents are not stripped and normalize consistently',()=>{
 for(const [base,accent] of [['E','Ë'],['C','Ç'],['E','É']])for(let i=0;i<3;i++){
  const shape=c=>artisticWordmark(layer(c),400,i,180).outline;
  assert.deepEqual(shape(accent),shape(accent.normalize('NFD')));
  assert.notDeepEqual(shape(accent),shape(base));
  if(accent==='Ë')assert.equal(flatten(shape(accent)).length,flatten(shape(base)).length+2);
 }
});
test('all twelve slots are deterministic, including narrow layouts',()=>{
 const outlines=new Set();
 for(let i=0;i<12;i++){
  const a=artisticWordmark(layer('AVANT GARDE'),199,i,180);
  assert.deepEqual(a,artisticWordmark(layer('AVANT GARDE'),199,i,180));
  assert.ok(a.advance<=199.01);outlines.add(JSON.stringify(a.outline));
 }
 assert.equal(outlines.size,12);
});
test('manual fonts, curved labels and slogans retain their own typesetting',async()=>{
 for(const opts of [{font:'montserrat'},{layout:'circular'},{layout:'vertical',slogan:'A new day'}]){
  const [v]=await gallery('ARTE','artistic typography','en',opts);
  const n=v.document.layers.find(l=>l.id==='brand-name');
  if(opts.font)assert.equal(n.fontId,opts.font);
  if(opts.slogan){
   assert.ok(n.letterArchitecture.startsWith('artistic-'));
   const s=v.document.layers.find(l=>l.id==='brand-slogan');
   assert.equal(s.text,opts.slogan);assert.ok(!s.letterArchitecture?.startsWith('artistic-'));
  }else assert.ok(!n.letterArchitecture?.startsWith('artistic-'));
 }
});
test('prompt exclusions and literal names do not activate lettering',()=>{
 assert.equal(artisticTypeRequest('Logo for "Artistic Typography"','Artistic Typography'),false);
 assert.equal(artisticTypeRequest('Logo without artistic lettering','NORA'),false);
 assert.equal(artisticTypeRequest('logo me tipografi elegante','NORA'),true);
});
test('unsupported strings fall back without partial outlines',()=>{
 for(const text of ['','☀','A'.repeat(41),'A<BR>'])assert.equal(artisticWordmark(layer(text),300,1),null);
});
