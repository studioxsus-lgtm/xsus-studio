import test from 'node:test';import assert from 'node:assert/strict';import {shapeGrammar} from './creative-v2/shape-grammar.mjs';import {generativeMark} from './creative-v2/generative-mark.mjs';import {area,box,similarity} from './creative-v2/contours.mjs';
test('grammar is deterministic and bounded across seeds',()=>{for(const seed of [0,1,42,65536,4294967295]){const p=shapeGrammar(seed),b=box(p);assert.deepEqual(p,shapeGrammar(seed));assert.ok(area(p)>100);assert.ok(b.maxX-b.minX<=218.01&&b.maxY-b.minY<=205.01);}});
test('grammar produces different silhouettes',()=>assert.ok(similarity(shapeGrammar(0),shapeGrammar(65))<.95));
test('grammar is integrated into generative mark pipeline',()=>assert.ok(area(generativeMark('generative-grammar',42))>100));
