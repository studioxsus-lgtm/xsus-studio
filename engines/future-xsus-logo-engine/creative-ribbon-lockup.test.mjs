import test from 'node:test';import assert from 'node:assert/strict';import {ribbonLockup} from './graphic-v3/ribbon-lockup.mjs';
const rect=(x,y,w,h)=>[['M',x,y],['L',x+w,y],['L',x+w,y+h],['L',x,y+h],['Z']];
const layers=[{type:'path',commands:rect(150,100,200,180)},{type:'text',id:'brand-name',y:350,outline:rect(150,330,200,20)}];
test('vertical ribbon lockup reduces excessive gap without changing mark or text size',()=>{const r=ribbonLockup(layers,512,512,{layout:'vertical'});assert.equal(r[0],layers[0]);assert.ok(r[1].y<350);assert.equal(r[1].outline[2][2]-r[1].outline[0][2],20);});
test('explicit layout remains untouched',()=>assert.equal(ribbonLockup(layers,512,512,{layout:'vertical',locked:true}),layers));
