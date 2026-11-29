import test from 'node:test';import assert from 'node:assert/strict';import {equivalentSilhouette} from './creative-v2/silhouette-equivalence.mjs';import {diversityCheck} from './creative-v2/concept-diversity.mjs';import {fit,transform} from './creative-v2/contours.mjs';
const a=fit([[[0,0],[90,0],[90,30],[25,30],[25,100],[0,100]]],180,180);
const b=fit(transform(a,(x,y)=>[(x-y)/Math.SQRT2,(x+y)/Math.SQRT2]),180,180);
test('45 degree rotation is recognized as equivalent',()=>assert.ok(equivalentSilhouette(a,b)));
test('mirrored architecture is rejected even on final retry',()=>assert.equal(diversityCheck(fit(transform(a,(x,y)=>[-x,y]),180,180),[{signature:a,architecture:'a'}],{architecture:'b',attempt:9}),false));
test('distinct silhouette remains eligible',()=>{const c=fit([[[-50,-50],[50,-50],[50,50],[-50,50]]],180,180);assert.equal(equivalentSilhouette(a,c),false);assert.equal(diversityCheck(c,[{signature:a,architecture:'a'}],{architecture:'b',attempt:9}),true);});
