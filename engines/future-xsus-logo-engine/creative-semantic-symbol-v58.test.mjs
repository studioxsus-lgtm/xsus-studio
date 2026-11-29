import test from 'node:test';import assert from 'node:assert/strict';import {semanticSymbolOrder} from './creative-v2/semantic-symbol-order.mjs';
const dirs=['vector-core','quantum','circuit','folded-vector','offset-weave','prism'];
test('speed and security prioritize different existing directions',()=>{assert.equal(semanticSymbolOrder(dirs,'speed')[0],'folded-vector');assert.equal(semanticSymbolOrder(dirs,'security')[0],'vector-core');});
test('French and Albanian semantic cues',()=>{assert.equal(semanticSymbolOrder(dirs,'vitesse')[0],'folded-vector');assert.equal(semanticSymbolOrder(dirs,'siguri')[0],'vector-core');});
test('excluded themes and unknown themes preserve order',()=>{assert.deepEqual(semanticSymbolOrder(dirs,'technology. Avoid speed'),dirs);assert.deepEqual(semanticSymbolOrder(dirs,'technology'),dirs);});
test('semantic ranking preserves available direction set',()=>assert.deepEqual(semanticSymbolOrder(dirs,'speed and connectivity').sort(),[...dirs].sort()));
