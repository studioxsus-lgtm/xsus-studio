import test from 'node:test';import assert from 'node:assert/strict';import {conceptDirection} from './creative-v2/concept-direction.mjs';import {optimizeConcept} from './creative-v2/optimize-concept.mjs';import {area,box} from './creative-v2/contours.mjs';import {geometricHarmony} from './creative-v2/geometric-harmony.mjs';
const cases=[['technology','technology brand avoid generic icons'],['fashion','fashion brand'],['health','medical clinic'],['finance','banking brand'],['education','education brand'],['environment','ecology brand'],['hospitality','hotel brand']];
for(const [domain,prompt] of cases)test('V6 sector benchmark '+domain,()=>{
 const c=conceptDirection({traits:{style:[]}},prompt);assert.equal(c.domain,domain);assert.equal(new Set(c.directions).size,6);
 for(const seed of [42,137])for(const [i,direction] of c.directions.entries()){
 const r=optimizeConcept(direction,seed+i*7919),p=r.paths,b=box(p);
 assert.ok(area(p)>100,direction);assert.ok(b.maxX-b.minX<=219&&b.maxY-b.minY<=206,direction);assert.ok(geometricHarmony(p).acceptable,direction);
 }
});
