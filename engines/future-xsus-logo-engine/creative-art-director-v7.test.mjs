import test from 'node:test';import assert from 'node:assert/strict';import {designCritique,directArt,artDirectionRequested} from './graphic-v3/art-director.mjs';
const good={quality:{pixel:{coverage:.3,centerOffset:.01,edgeInk:0,width:96,height:96,acceptable:true},contrast:[{onWhite:7,onBlack:3}],artistic:{harmony:.9,smallScale:true}}};
const weak={quality:{...good.quality,artistic:{harmony:.3,smallScale:true}}};
test('critic translates measured weakness into action',()=>assert.ok(designCritique([weak]).entries[0].actions.includes('refine_geometric_harmony')));
test('director accepts measured improvement',async()=>{const r=await directArt([weak],async()=>good);assert.equal(r.accepted,1);assert.equal(r.variants[0],good);});
test('director preserves strong candidates',async()=>{const r=await directArt([good],async()=>{throw Error('unexpected');});assert.equal(r.attempts,0);});
test('director rejects missing evidence regression',async()=>{const r=await directArt([weak],async()=>({quality:{pixel:good.quality.pixel}}));assert.equal(r.accepted,0);});
test('director respects shared budget',async()=>{const r=await directArt([weak,weak,weak],async()=>null,{budget:1});assert.equal(r.attempts,1);assert.equal(r.accepted,0);});
test('professional intent enables director',()=>{assert.ok(artDirectionRequested('premium logo'));assert.ok(artDirectionRequested('logo profesional'));assert.equal(artDirectionRequested('logo'),false);});
