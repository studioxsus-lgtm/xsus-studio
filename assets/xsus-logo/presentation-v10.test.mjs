const {test}=process.env.VITEST ? await import('vitest') : await import('node:test');
import assert from 'node:assert/strict';
import {createBrandAssistant} from './assistant.mjs';
import {preparePresentation,surfaces} from './presentation-v10.mjs';
const document={version:'1.0.0',graphic:{version:'3.0.0'},width:32,height:32,layers:[{id:'a',type:'circle',cx:16,cy:16,r:8,fill:'#000000'}]};
for(const [best,index] of [[1,1],[9,0],[-1,0],[undefined,0]]){
 test('recommended index '+best,async()=>{
  const client={generate:async()=>({status:'generated',kit:{creativeRanking:{recommendedIndex:best},variants:[{document},{document}]}})};
  const state=await createBrandAssistant({client}).generate({prompt:'NORA'});
  assert.equal(state.selected,index);
 });
}
const pixels=new Uint8ClampedArray(256*256*4);
for(let y=64;y<192;y++)for(let x=64;x<192;x++)pixels[(y*256+x)*4+3]=255;
const dom={createElement:()=>({decode:async()=>{},getContext:()=>({drawImage(){},getImageData:()=>({data:pixels})})})};
test('exports board and individual scenes from editor data',async()=>{
 const render=await preparePresentation(document,dom);
 assert.equal(render('board').svg.match(/<use /g).length,4);
 for(const key of surfaces){
  const scene=render(key);
  assert.equal(scene.svg.match(/<use /g).length,1);
  assert.equal(scene.background,'#ffffff');
  assert.deepEqual(scene.bounds,[8,8,16,16]);
 }
 assert.throws(()=>render('bad'));
});
test('rejects unsafe editor colors before exporting',async()=>{
 const doc=structuredClone(document);doc.layers[0].fill='url(external)';
 await assert.rejects(preparePresentation(doc,dom),/invalid_color/);
});
test('V11 background and print exports retain geometry and the editor palette',async()=>{
 const before=JSON.stringify(document);
 const render=await preparePresentation(document,dom);
 assert.equal(render.hasIcon,false);
 assert.throws(()=>render('icon'),/unsupported_surface/);
 for(const key of ['light','dark','mono-black','mono-white']){
  const out=render(key);
  assert.match(out.svg,/<circle .*cx="16" +cy="16" +r="8"/);
  assert.equal(out.background,['light','mono-black'].includes(key)?'#ffffff':'#101522');
 }
 assert.match(render('mono-white').svg,/fill="#ffffff"/);
 assert.equal(JSON.stringify(document),before);
});
test('V11 does not export a wordmark as a separate symbol',async()=>{
 const d={...document,graphic:{...document.graphic,layout:'text'},layers:[
  {type:'path',id:'letter',fill:'#ffffff',commands:[['M',4,4],['L',20,4],['L',12,20],['Z']]}
 ]};
 const render=await preparePresentation(d,dom);
 assert.equal(render.hasIcon,false);
 assert.equal(render('dark').reviewContrast,false);
});
