import test from 'node:test';
import assert from 'node:assert/strict';
import {composeCreative} from './creative-v2/compose.mjs';
import {precisionCurves} from './graphic-v3/precision-curves.mjs';
import {enhance} from './graphic-v3/professional.mjs';
import {flatten,area,combine,layer,regular} from './creative-v2/contours.mjs';
import {contourEvidence} from './creative-v2/artistic-geometry.mjs';

const prompt='Krijo një logo luksoze për markën AURORA, me simbol origjinal, ngjyra të arta dhe të zeza, tipografi elegante dhe identitet vizual profesional.';
const {kit}=await composeCreative({prompt,language:'en',brief:{name:'AURORA'},strategy:{},creative:{version:'2.0.0',seed:42,count:6}});
const marks=v=>v.document.layers.filter(l=>l.type==='path');
const kind=v=>v.document.creative.architecture;
const isCurve=c=>c[0]==='C';
for(const v of kit.variants)test(kind(v)+' preserves tips and ink separation',()=>{
 const paths=marks(v),original=structuredClone(paths),output=precisionCurves(paths,kind(v));
 assert.deepEqual(paths,original);
 if(/ascent|compass/.test(kind(v)))return assert.equal(output,null);
 assert.deepEqual(output,precisionCurves(paths,kind(v)));
 for(const [i,commands] of output.entries()){
  assert.ok(commands.some(isCurve)&&commands.length<=512);
  const a=flatten(paths[i].commands),b=flatten(commands);
  const vertices=new Set(commands.filter(c=>c[0]!=='Z').map(c=>String(c.slice(-2))));
  assert.ok(a.flat().every(p=>vertices.has(String(p))));
  assert.ok(Math.abs(area(b)/area(a)-1)<.016);
  for(const key of ['components','holes'])assert.equal(contourEvidence(a)[key],contourEvidence(b)[key]);
 }
 assert.equal(area(combine(...output.map(flatten),'intersect')),0);
});
test('smooth joins have aligned tangent handles, including the closing edge',()=>{
 const [cmd]=precisionCurves([layer('disc',[regular(32,90,120,120)],'#123456')],'synthesis-art-lotus');
 const c=cmd.filter(isCurve);
 assert.equal(c.length,32);
 for(const [i,a] of c.entries()){
  const b=c[(i+1)%c.length],x=a[5]-a[3],y=a[6]-a[4],u=b[1]-a[5],v=b[2]-a[6];
  assert.ok(Math.abs(x*v-y*u)<1e-8&&x*u+y*v>0);
 }
});
test('shared seams and existing curves are left alone',()=>{
 const a=layer('a',[[[0,0],[20,0],[20,20],[0,20]]],'#111111');
 const b=layer('b',[[[20,0],[40,0],[40,20],[20,20]]],'#222222');
 assert.equal(precisionCurves([a,b],'synthesis-art-plume'),null);
 assert.equal(precisionCurves([{commands:[['M',0,0],['Q',10,20,0,40],['Z']]}],'synthesis-art-lotus'),null);
 assert.equal(precisionCurves([a],'other'),null);
});
for(const layout of ['vertical','horizontal','symbol'])test('professional '+layout+' outputs editable curves and crisp angles',()=>{
 const gallery=enhance(kit,{layout,width:512,height:512,finish:'solid'},prompt);
 for(const v of gallery.variants){
  assert.equal(marks(v).length,2);
  assert.ok(v.quality.pixel.acceptable);
  assert.doesNotMatch(v.svg,/NaN|Infinity|<image/);
  for(const l of marks(v))assert.equal(l.commands.some(isCurve),!/ascent|compass/.test(kind(v)));
 }
});
