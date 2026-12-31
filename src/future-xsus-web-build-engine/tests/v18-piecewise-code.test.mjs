import {test} from 'node:test';import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {compileFormula,validFormula} from '../source-synthesis.mjs';
import {compileProgramExpression,programState,programOrder,programScriptV3,parseProgramRequests} from '../program-source.mjs';
import {compileNaturalCodeExpression} from '../natural-code-intent.mjs';
import {evaluateCalculationOracle,createCalculationBehaviorPlan} from '../calculation-behavior.mjs';
import {prepareProgramEdit} from '../program-edits.mjs';
import {cases,prompt,expected,vectors,transport} from './fixtures/v18-piecewise-code-fixtures.mjs';
const gen=(l,text,cores=transport)=>generateFromPrompt({name:'QA piecewise code',language:l,prompt:text},cores);
const nodes=[{key:'a',label:'A'},{key:'b',label:'B'}];
for(const l of Object.keys(cases))for(const variant of [0,1])test('composable piecewise typed compiler '+l+' '+variant,async()=>{
 const r=await gen(l,prompt(l,variant));assert.equal(r.status,'draft',JSON.stringify(r.questions));const files=r.result.project.files,g=programState(files,cases[l].path).records[0].graph;assert.equal(g.outputs.length,6);
 assert(g.outputs.every(n=>validFormula(n.program,{allowFunctions:true})));assert(g.outputs.every(n=>!n.program.some(t=>['band','progressive','rescale'].includes(t))));assert.equal(files['xs-program.js'].includes('eval('),false);
 for(const [a,b] of vectors){const known=Object.fromEntries(g.inputs.map((f,i)=>[f.key,[a,b][i]]));for(const n of programOrder(g))known[n.key]=evaluateCalculationOracle(n.program,known,{raw:true});assert.deepEqual(g.outputs.map(o=>Number(known[o.key].toPrecision(12))),expected(a,b,variant))}
 assert.equal(createCalculationBehaviorPlan(files,cases[l].path).summary.sourceProblems,0);
});
test('canonical lowering, named constants, negative and saturated boundaries',()=>{
 assert.deepEqual(compileProgramExpression('band(A, -2, 20)',nodes),['$a',-2,'-',0,'max',22,'min']);
 const p=compileProgramExpression('progressive(A, First, 3, 30, 2, 1)',nodes,new Map([['first','10']]),new Set());
 for(const [a,y] of [[-1,0],[0,0],[10,30],[11,32],[30,70],[31,71]])assert.equal(evaluateCalculationOracle(p,{a},{raw:true}),y);
 const q=compileProgramExpression('rescale(A, -10, 10, 100, -100)',nodes);
 for(const [a,y] of [[-20,100],[-10,100],[0,0],[10,-100],[20,-100]])assert.equal(evaluateCalculationOracle(q,{a},{raw:true}),y);
 for(const key of ['band','progressive','rescale'])assert(!programScriptV3.includes(key+'('));
 assert.throws(()=>compileFormula('band(a, 2, 10)',['a'],{allowFunctions:true}));assert.throws(()=>compileNaturalCodeExpression('band(A, 2, 10)',nodes,'en',null,null));assert.throws(()=>compileProgramExpression('band(A, 2, 10)',nodes,null,null,{allowMacros:false}));
});
for(const f of ['band(Quantity, 10, 10)','band(Quantity, 30, 10)','band(Quantity, Capacity, 30)','progressive(Quantity, 0, 3, 30, 2, 1)','progressive(Quantity, 10, -3, 30, 2, 1)','progressive(Quantity, 30, 3, 10, 2, 1)','progressive(Quantity, 10, 3, 30, 2)','progressive(Quantity, 10, Capacity, 30, 2, 1)','progressive(Quantity, 10, 3, 30, 2, 1000001)','rescale(Quantity, 10, 10, 0, 100)','rescale(Quantity, 10, 0, 0, 100)','rescale(Quantity, 0, 0.0000001, 0, 100)','rescale(Quantity, 0, 100, Capacity, 100)','band(Quantity / (Capacity - 2), 0, 100)','Math.band(Quantity, 0, 100)','eval(Quantity)','band(Quantity, 0, 100, 200)'])test('rejects invalid piecewise expression: '+f,async()=>{
 let calls=0;const r=await gen('en',prompt('en').replace('band(Quantity, 10, 30)',f),{interpret:async()=>{calls++;throw Error()},plan:async()=>{calls++;throw Error()}});assert.equal(r.status,'clarification_required',JSON.stringify(r.questions));assert.equal(calls,0);
});
test('typed bounds required and recursive expansion bounded',()=>{
 const req='Website.\nInteractive tool: QA\nFields: A; B\nResults: X = band(A, 0, 10); Y = B + X\nTool page: index.html';
 assert(parseProgramRequests(req,'en').questions);
 const typed=req.replace('A; B','A [decimal 0..10]; B [integer 1..5]');assert.equal(parseProgramRequests(typed,'en').plans.length,1);
 let e='A';for(let i=0;i<6;i++)e='progressive('+e+', 10, 3, 30, 2, 1)';
 assert.throws(()=>compileProgramExpression(e,nodes));
});
test('conversational change preserves existing inputs and other results',async()=>{
 const r=await gen('en',prompt('en')),files=r.result.project.files,saved=structuredClone(files),path=cases.en.path,before=programState(files,path).records[0].graph;
 const edit=prepareProgramEdit(files,'Edit program "Material budget": Change formula of "Subtotal" to "progressive(Quantity, 10, 4, 30, 2, 1)".','en');
 const after=programState(edit.files,path).records[0].graph;assert.equal(edit.operations[0].kind,'program-formula');assert.deepEqual(files,saved);assert.deepEqual(after.inputs,before.inputs);
 assert.deepEqual(after.outputs.filter(n=>n.key!=='subtotal'),before.outputs.filter(n=>n.key!=='subtotal'));
 assert.equal(evaluateCalculationOracle(after.outputs.find(n=>n.key==='subtotal').program,{quantity:31},{raw:true}),81);
 assert.throws(()=>prepareProgramEdit(files,'Edit program "Material budget": Change formula of "Subtotal" to "progressive(Quantity, 10, -1, 30, 2, 1)".','en'),/Clarification required/);
});
