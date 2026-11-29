import test from 'node:test';import assert from 'node:assert/strict';import {fuseBrandInitial} from './creative-v2/brand-initial-fusion.mjs';import {area,combine} from './creative-v2/contours.mjs';
const base=[[[-100,-100],[100,-100],[100,100],[-100,100]]];
test('initial fusion cuts a glyph into existing silhouette',()=>{const r=fuseBrandInitial(base,'A');assert.ok(r);assert.equal(r.mode,'integrated-initial');assert.ok(area(r.paths)<area(base));assert.ok(area(combine(r.paths,base,'cut'))<1);});
test('unsupported initials and empty marks are not fused',()=>{assert.equal(fuseBrandInitial(base,'?'),null);assert.equal(fuseBrandInitial([],'A'),null);});
test('fusion is deterministic and preserves input',()=>{const before=structuredClone(base);assert.deepEqual(fuseBrandInitial(base,'A'),fuseBrandInitial(base,'A'));assert.deepEqual(base,before);});

test('enclosed A counter survives the intentional negative-space cut',()=>{const r=fuseBrandInitial(base,'A');assert.ok(r);assert.ok(r.paths.length>=3);assert.ok(r.paths.every(p=>area([p])>=area(base)*.001));});
