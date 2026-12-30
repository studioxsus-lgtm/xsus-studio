import {test} from 'node:test';import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseGenerationDeclarations} from '../natural-program-intent.mjs';
import {programState,programOrder} from '../program-source.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {cases,prompt,transport} from './fixtures/v14-natural-decision-fixtures.mjs';
const operators={'+':(a,b)=>a+b,'-':(a,b)=>a-b,'*':(a,b)=>a*b,'/':(a,b)=>a/b};
const compare={'>=':(a,b)=>a>=b,'<=':(a,b)=>a<=b,'>':(a,b)=>a>b,'<':(a,b)=>a<b,'==':(a,b)=>a===b,'!=':(a,b)=>a!==b};
function evaluate(g,v){
 const vals=new Map(g.inputs.map((f,i)=>[f.key,v[i]]));
 for(const o of programOrder(g)){
  const p=o.program,truth=c=>compare[c.compare](vals.get(c.field),c.threshold);
  const tokens=Array.isArray(p)?p:(p.version===2?(p.mode==='all'?p.conditions.every(truth):p.conditions.some(truth)):truth(p))?p.yes:p.no;
  const stack=[];for(const t of tokens){if(typeof t==='number')stack.push(t);else if(t.startsWith('$'))stack.push(vals.get(t.slice(1)));else{const b=stack.pop(),a=stack.pop();stack.push(operators[t](a,b))}}vals.set(o.key,stack[0]);
 }
 return g.outputs.map(o=>vals.get(o.key));
}
for(const [l,c] of Object.entries(cases))test('conditional dependency graph and real source '+l,async()=>{
 const p=prompt(c),d=parseGenerationDeclarations(p,l);assert(!d.questions,JSON.stringify(d));assert(d.hasNatural);const graph=d.programs.plans[0].graph;
 assert.equal(graph.inputs.length,4);assert(graph.outputs.some(o=>o.program.version===2));assert.notEqual(programOrder(graph)[0].key,'total');
 for(const [i,v] of c.vectors.entries())assert.deepEqual(evaluate(graph,v),c.expected[i]);
 const result=await generateFromPrompt({name:'QA V14.3',language:l,prompt:p},transport);assert.equal(result.status,'draft',JSON.stringify(result.questions));assert(!result.publicationAuthorized);const files=result.result.project.files;
 assert.deepEqual(programState(files,c.path).records[0].graph,graph);assert(inspectPublicationSource(files,c.path).ok);assert.equal(programState(files,'index.html').total,0);
});
const p=prompt(cases.en);
for(const [i,bad] of [
 p.replace('Quantity is at least ten','Unknown is at least ten'),
 p.replace('at least ten','at least many'),
 p.replace('and Base is at least one hundred','and Base is at least one hundred or Days is more than five'),
 p.replace('otherwise set it to zero.',''),
 p.replace('10 percent of Base','10 percent of Unknown'),
 p.replace('10 percent of Base','10 percent of Base plus Fee'),
 p.replace('10 percent of Base','10 percent'),
 p.replace('10 percent of Base','Base divided by Fee'),
 p.replace('Quantity is at least ten','Quantity is at least two hundred'),
 p.replace('Quantity is at least ten','Quantity is at least one'),
 p.replace('and Base is at least one hundred','and Quantity is less than ten'),
 p.replace('and Base is at least one hundred','and Quantity is at least ten'),
 p.replace('set Discount to','set Total to'),
 p.replace('10 percent of Base','10 percent of Discounted'),
 p.replace('otherwise set it to zero','otherwise set it to alert(1)'),
 p.replace('at least ten','at least 1,000'),
 p+'\nVAT: 10%',
 p+'\nNo calculators.'
].entries())test('ambiguous and unsupported conditions clarify '+i,async()=>{
 // A condition that is individually always true is harmless when its other
 // predicate varies; instead force the entire AND to be constant for case 9.
 const text=i===9?bad.replace('Base is at least one hundred','Base is at least one'):bad;
 let calls=0;const r=await generateFromPrompt({name:'QA',prompt:text,language:'en'},{interpret:async()=>{calls++;throw Error()},plan:async()=>{calls++;throw Error()}});assert.equal(r.status,'clarification_required',JSON.stringify(r));assert.equal(calls,0);
});
test('single comparison, explicit arithmetic and exact threshold boundary',()=>{
 const d=parseGenerationDeclarations(p.replace(' and Base is at least one hundred','').replace('10 percent of Base','Base times 0.1'),'en');assert(!d.questions,JSON.stringify(d));
 assert.equal(d.programs.plans[0].graph.outputs[2].program.version,1);assert.deepEqual(evaluate(d.programs.plans[0].graph,[10,9,5,7]),[81,90,9,0,81]);
});
test('literal content does not become an active condition',()=>{
 const text='Create a website for a museum.\nText: If Quantity is at least ten, set Discount to 10 percent of Base, otherwise set it to zero.';
 assert.equal(parseGenerationDeclarations(text,'en').programs.plans.length,0);
});
test('a later decision depends on an earlier conditional result',()=>{
 const text=p.replace('If Days is more than seven or Base is less than twenty','If Days is more than seven and Discount is more than zero');
 const d=parseGenerationDeclarations(text,'en');assert(!d.questions,JSON.stringify(d));const g=d.programs.plans[0].graph;
 assert.deepEqual(evaluate(g,[10,10,5,8]),[95,100,10,5,90]);
 assert.deepEqual(evaluate(g,[9,10,5,8]),[90,90,0,0,90]);
 assert.deepEqual(evaluate(g,[10,10,5,7]),[90,100,10,0,90]);
});
test('integer-only impossibility and identical branches fail closed',()=>{
 for(const bad of [
  p.replace('Quantity is at least ten and Base is at least one hundred','Quantity is more than one and Quantity is less than two'),
  p.replace('Quantity is at least ten and Base is at least one hundred','Quantity is equal to 1.5'),
  p.replace('10 percent of Base, otherwise set it to zero','zero, otherwise set it to zero')
 ])assert(parseGenerationDeclarations(bad,'en').questions,bad);
});
test('conditional variants use then, all/any and explicit comparison operators',()=>{
 const d=parseGenerationDeclarations(p.replace('at least ten and Base is at least one hundred, set','equal to ten and Base is at most one hundred, then set').replace('Days is more than seven or Base is less than twenty','Days is not equal to seven or Base is less than twenty'),'en');
 assert(!d.questions,JSON.stringify(d));const g=d.programs.plans[0].graph;
 assert.deepEqual(evaluate(g,[10,10,5,7]),[90,100,10,0,90]);assert.deepEqual(evaluate(g,[10,11,5,6]),[115,110,0,5,110]);
});
