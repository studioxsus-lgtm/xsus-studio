import test from 'node:test';import assert from 'node:assert/strict';import {quoteBrandName} from './creative-v2/brand-name.mjs';
test('explicit brand cues in three languages',()=>{for(const p of ['Create a logo for AXION.','Créer un logo pour la marque AXION.','Krijo logo për markën AXION.'])assert.equal(quoteBrandName(p),p.replace('AXION','"AXION"'));});
test('existing quotes and ambiguous names preserved',()=>{for(const p of ['Logo for "AXION".','Logo for AXION. Logo for NEXORA.','Logo for AI.','Logo for a technology company.'])assert.equal(quoteBrandName(p),p);});
test('legacy wordmark cue preserved',()=>assert.equal(quoteBrandName('Use the word AXION below the symbol.'),'Use the word "AXION" below the symbol.'));
