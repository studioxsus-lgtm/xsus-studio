import test from 'node:test';import assert from 'node:assert/strict';import {criticalQualityReasons} from './graphic-v3/critical-quality.mjs';import {rankCreative} from './graphic-v3/creative-ranking.mjs';
const pixel={coverage:.2,centerOffset:.05,edgeInk:0,width:96,height:96,acceptable:true};
test('critical quality detects clipping, sparse ink and off-center ink',()=>assert.deepEqual(criticalQualityReasons({pixel:{...pixel,edgeInk:1,coverage:.01,centerOffset:.3}}),['edge_contact','invalid_ink_coverage','off_center_ink']));
test('critical candidate cannot outrank clean candidate',()=>{const v=p=>({document:{creative:{conceptDomain:'technology'}},quality:{pixel:p}});const r=rankCreative([v({...pixel,edgeInk:1}),v(pixel)]);assert.equal(r[0].index,1);assert.equal(r[1].eligible,false);});
test('explicit failed brief fidelity blocks recommendation',()=>assert.deepEqual(criticalQualityReasons({pixel,fidelity:{acceptable:false}}),['brief_fidelity_failed']));
