import test from 'node:test';import assert from 'node:assert/strict';import {finalQualityGate} from './graphic-v3/final-quality-gate.mjs';
const v=acceptable=>({quality:{pixel:{acceptable,coverage:.2,centerOffset:0,edgeInk:0,width:96,height:96}}});
test('all rejected candidates require review',()=>assert.equal(finalQualityGate([v(false),v(false)]).acceptable,false));
test('gate identifies eligible candidate and flags weak alternatives',()=>{const r=finalQualityGate([v(false),v(true)]);assert.equal(r.recommendedIndex,1);assert.equal(r.eligibleCount,1);assert.equal(r.requiresReview[0].index,0);});
test('missing evidence cannot qualify',()=>assert.equal(finalQualityGate([{}]).acceptable,false));
