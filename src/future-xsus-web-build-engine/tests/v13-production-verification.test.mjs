import {test} from 'node:test';import assert from 'node:assert/strict';
import {evaluateV13Verification} from '../v13-production-verification-gate.mjs';
import {productionCases,adverseCases} from './fixtures/v13-production-verification-fixtures.mjs';
test('fixed acceptance matrix covers ten sectors in SQ, EN and FR with distinct positive prompts and separate adverse cases',()=>{
 assert.equal(productionCases.length,100);assert.equal(new Set(productionCases.map(c=>c.prompt)).size,100);
 for(const sector of new Set(productionCases.map(c=>c.sector))){
  const cases=productionCases.filter(c=>c.sector===sector);assert.equal(cases.length,10);
  for(const language of ['en','sq','fr'])for(const kind of ['journey','tier','rules'])assert.equal(cases.filter(c=>c.language===language&&c.kind===kind).length,1);
 }
 assert.equal(new Set(productionCases.map(c=>c.sector)).size,10);assert.equal(adverseCases.length,10);
 assert(!evaluateV13Verification([],productionCases,[],adverseCases).ready);
});
test('gate rejects partial results, duplicate successes, missing privacy or business evidence, and refusals masquerading as websites',()=>{
 // This is explicitly synthetic gate input, not a browser receipt.
 const rows=productionCases.map(c=>({...c,status:'passed',stage:'complete',views:c.pageCount*3,pages:Array.from({length:c.pageCount},(_,i)=>'page'+i+'.html'),withdrawn:c.pageCount,transitions:12,calculations:c.kind==='creative'?3:30,submissions:15,backend:14,geometry:[200,400,300,300]}));
 const adverse=adverseCases.map(([language,prompt])=>({language,prompt,status:'clarification_required',pass:true,questions:['Clarification required']}));
 const gate=(r=rows,a=adverse)=>evaluateV13Verification(r,productionCases,a,adverseCases);
 assert(gate().ready);
 assert(!gate(rows.slice(1)).ready);assert(!gate([rows[1],...rows.slice(1)]).ready);
 for(const [kind,patch] of [['journey',{transitions:11}],['tier',{calculations:29}],['rules',{backend:13}],['creative',{geometry:[]}],['journey',{status:'clarification_required'}],['tier',{withdrawn:1}],['rules',{views:5}]]){
  const index=rows.findIndex(r=>r.kind===kind);assert(!gate(rows.map((r,i)=>i===index?{...r,...patch}:r)).ready);
 }
 assert(!gate(rows,adverse.slice(1)).ready);assert(!gate(rows,adverse.map((r,i)=>i===0?{...r,status:'draft'}:r)).ready);
});
