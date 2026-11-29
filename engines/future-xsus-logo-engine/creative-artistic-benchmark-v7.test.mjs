import test from 'node:test';import assert from 'node:assert/strict';
import {conceptDirection} from './creative-v2/concept-direction.mjs';
import {optimizeConcept} from './creative-v2/optimize-concept.mjs';
import {artisticGeometry,contourEvidence,premiumContourReview} from './creative-v2/artistic-geometry.mjs';
import {nameDirections} from './creative-v2/name-identity.mjs';
import {area,similarity,fit,combine,regular} from './creative-v2/contours.mjs';
import {geometricWordmark} from './graphic-v3/geometric-letter.mjs';
import {letterformProfile} from './graphic-v3/letterform-profile.mjs';
import {geometricHarmony} from './creative-v2/geometric-harmony.mjs';
const cases=[['technology','technology brand avoid generic icons','AXION'],['fashion','fashion brand','AUREA'],['health','medical clinic','VITAL'],['finance','banking brand','NEXUS'],['education','education brand','ORION'],['environment','ecology brand','VERDE'],['hospitality','hotel brand','LUMEN']];
for(const [domain,prompt,name] of cases)test('V7 artistic pipeline '+domain,()=>{
 const c=conceptDirection({traits:{style:[]}},prompt),dirs=nameDirections(c.directions,name);assert.equal(c.domain,domain);assert.equal(new Set(dirs).size,6);
 for(const seed of [42,137])for(const [i,d] of dirs.entries()){
 const p=optimizeConcept(d,seed+i*7919).paths,q=artisticGeometry(p),before=contourEvidence(p),after=contourEvidence(q);
 assert.ok(area(q)>100,d);assert.ok(similarity(p,q)>=.985,d);assert.equal(after.components,before.components,d);assert.equal(after.holes,before.holes,d);assert.ok(geometricHarmony(q).acceptable,d);
 assert.equal(premiumContourReview(q,{avoidFragments:true}).acceptable,after.components===1,d);
 }
 const w=geometricWordmark({text:name,x:256,y:400,fontSize:70},{width:280,profile:letterformProfile(name),family:'forward'});
 assert.equal(w.text,name);assert.ok(w.advance<=280.001);assert.ok(w.outline.length>0);
});
test('empty contour cannot pass premium review',()=>assert.equal(premiumContourReview([]).acceptable,false));
test('negative space and detached fragments remain distinct',()=>{const ring=combine([regular(6,90)],[regular(6,40)],'cut');const p=combine(ring,[regular(4,10,120,0)]);const r=premiumContourReview(p,{avoidFragments:true,negative:true});assert.equal(r.holes,1);assert.equal(r.components,2);assert.equal(r.acceptable,false);});
