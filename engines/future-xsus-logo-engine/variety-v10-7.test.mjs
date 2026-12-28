import {test} from 'node:test';
import assert from 'node:assert/strict';
import {composeCreative} from './creative-v2/compose.mjs';
import {diningFamilies} from './creative-v2/dining-symbols.mjs';
import {raster} from './intelligence-v4/fingerprint.mjs';
import {compare} from './intelligence-v4/signature.mjs';

async function generate(name,prompt,options={},language='en'){
 const r=await composeCreative({prompt,language,brief:{name},strategy:{},creative:{version:'2.0.0',seed:42,slot:0,...options}});
 assert.equal(r.status,'generated',JSON.stringify(r.reasons));
 return r.kit.variants;
}
const family=v=>v.document.creative.architecture;
test('first concepts vary by brand with fixed colors and seed, independent of text',async()=>{
 const names=['Aria','Bora','Luna','Nova','Drita','Era','Vila','Terra','Lisi','Elio','Nora','Rosa'];
 const marks=[];
 for(const name of names){
  const [v]=await generate(name,'restaurant logo, icon only, black');
  assert.ok(diningFamilies.includes(family(v)));
  assert.ok(v.document.layers.every(l=>l.type==='path'));
  marks.push({family:family(v),sig:raster(v.document)});
 }
 assert.ok(new Set(marks.map(m=>m.family)).size>=6);
 let similar=0;
 for(let i=0;i<marks.length;i++)for(let j=0;j<i;j++)if(compare(marks[i].sig,marks[j].sig).near)similar++;
 assert.ok(similar<5);
});
test('twelve restaurant concepts and single-slot replay',async()=>{
 const prompt='restaurant blue and gold';
 const results=await generate('NOVA',prompt,{count:12,slot:undefined});
 assert.equal(new Set(results.map(family)).size,12);
 const [single]=await generate('NOVA',prompt,{slot:6,count:12});
 assert.equal(results[6].svg,single.svg);
});
for(const [lang,prompt] of [['sq','restorant me pirun'],['en','restaurant with a fork'],['fr','restaurant avec une fourchette']]){
 test('respect a requested motif in '+lang,async()=>{
  const results=await generate('ARIA',prompt,{slot:undefined},lang);
  assert.ok(results.every(v=>family(v)==='dining-fork'));
 });
}
test('explicit monogram, catalog and negative-space instructions retain priority',async()=>{
 for(const prompt of ['restaurant monogram AB','restaurant logo\n[XSUS symbol: rocket]','restaurant negative space','restaurant with mountain']){
  const [v]=await generate('ARIA',prompt);
  assert.ok(!diningFamilies.includes(family(v)));
 }
});
test('brand names do not request motifs and excluded colors stay excluded',async()=>{
 const [v]=await generate('Fork','Restaurant "Fork", without red');
 assert.ok(v.document.layers.every(l=>l.fill!=='#bb3441'));
 const [base]=await generate('Fork','restaurant');
 assert.equal(family(v),family(base));
});
test('sector variation works beyond dining',async()=>{
 for(const sector of ['technology','healthcare','education','construction']){
  const values=await Promise.all(['ARIA','VERA','LUMI','ALBA','TERRA','ELIO'].map(async name=>family((await generate(name,sector+' logo'))[0])));
  assert.ok(new Set(values).size>=2,sector);
 }
});
