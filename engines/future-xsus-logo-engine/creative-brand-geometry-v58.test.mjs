import test from 'node:test';import assert from 'node:assert/strict';import {brandGeometry,brandConceptSeed} from './creative-v2/brand-geometry.mjs';
test('brand identity seed is stable across case and surrounding spaces',()=>assert.deepEqual(brandGeometry(' AXION '),brandGeometry('axion')));
test('distinct names produce distinct geometry seeds',()=>assert.notEqual(brandConceptSeed(42,'AXION'),brandConceptSeed(42,'NEXORA')));
test('brand seed preserves unsigned deterministic revision variation',()=>{assert.equal(brandConceptSeed(42,'AXION'),brandConceptSeed(42,'AXION'));assert.notEqual(brandConceptSeed(42,'AXION'),brandConceptSeed(43,'AXION'));assert.ok(brandConceptSeed(42,'AXION')>=0);});
