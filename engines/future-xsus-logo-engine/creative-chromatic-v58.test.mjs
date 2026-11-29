import test from 'node:test';import assert from 'node:assert/strict';import {chromaticAccent} from './creative-v2/chromatic-accent.mjs';import {contrast} from './design.mjs';
test('explicit colors remain unchanged',()=>assert.equal(chromaticAccent('#142857','#152958',{explicit:true}),'#152958'));
test('automatic low contrast accent is adjusted',()=>{const p='#142857',s=chromaticAccent(p,'#152958');assert.ok(contrast(p,s)>=1.4);assert.notEqual(s,'#152958');});
test('adequate and monochrome palettes remain unchanged',()=>{assert.equal(chromaticAccent('#142857','#ffffff'),'#ffffff');assert.equal(chromaticAccent('#142857','#142857'),'#142857');});
test('forbidden automatic accent is not selected',()=>{const p='#142857',s='#152958',first=chromaticAccent(p,s);const next=chromaticAccent(p,s,{banned:new Set([first])});assert.notEqual(next,first);assert.ok(contrast(p,next)>=1.4);});
