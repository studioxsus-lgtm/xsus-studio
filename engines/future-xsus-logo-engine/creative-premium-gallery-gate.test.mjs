import test from 'node:test';import assert from 'node:assert/strict';import {premiumGalleryGate} from './graphic-v3/premium-gallery-gate.mjs';
test('sculpted gallery cannot pass with missing measurements',()=>{const v={document:{creative:{architecture:'swept-axis'}}};const r=premiumGalleryGate([v]);assert.equal(r.acceptable,false);assert.equal(r.rejected.length,1);});
test('repeated sculpted families are flagged',()=>{const v={document:{creative:{architecture:'fluid-cross'}}};assert.equal(premiumGalleryGate([v,v]).duplicate,true);});
test('legacy galleries keep existing quality contract',()=>assert.equal(premiumGalleryGate([{document:{creative:{architecture:'axis'}}}]),null));
