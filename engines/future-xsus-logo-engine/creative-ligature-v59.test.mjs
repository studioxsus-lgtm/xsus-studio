import test from 'node:test';import assert from 'node:assert/strict';import {joinLigature} from './graphic-v3/ligature.mjs';import {geometricWordmark} from './graphic-v3/geometric-letter.mjs';
const rect=(x)=>[['M',x,0],['L',x+20,0],['L',x+20,100],['L',x,100],['Z']];
test('compatible stems join into one contour',()=>{const p=joinLigature(rect(0),rect(30),'HE',100);assert.ok(p);assert.equal(p.filter(c=>c[0]==='M').length,1);});
test('unsupported pairs and excessive gaps are rejected',()=>{assert.equal(joinLigature(rect(0),rect(30),'AX',100),null);assert.equal(joinLigature(rect(0),rect(80),'HE',100),null);});
test('custom wordmark retains text and advance',()=>{const l={text:'HE',x:200,y:300,fontSize:100};const a=geometricWordmark(l),b=geometricWordmark(l,{profile:{waist:0}});assert.equal(b.text,a.text);assert.equal(b.advance,a.advance);assert.ok(b.outline.length>0);});
