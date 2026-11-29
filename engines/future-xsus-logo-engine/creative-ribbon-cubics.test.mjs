import test from 'node:test';import assert from 'node:assert/strict';import {ribbonCubics} from './graphic-v3/ribbon-cubics.mjs';import {regular,layer,flatten,similarity} from './creative-v2/contours.mjs';
test('gentle circular contour produces native cubic segments',()=>{const p=layer('mark',[regular(32,90)],'#123456').commands,q=ribbonCubics(p);assert.ok(q.some(c=>c[0]==='C'));assert.ok(similarity(flatten(p),flatten(q))>=.995);});
test('sharp polygon remains unchanged',()=>{const p=layer('mark',[regular(4,90)],'#123456').commands;assert.deepEqual(ribbonCubics(p),p);});
test('existing curves remain unchanged',()=>{const p=[['M',0,0],['C',1,2,3,4,5,6],['Z']];assert.deepEqual(ribbonCubics(p),p);});
