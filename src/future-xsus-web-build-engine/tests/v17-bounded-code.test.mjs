import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {generateFromPrompt} from '../intelligence.mjs';import {compileFormula,validFormula} from '../source-synthesis.mjs';import {compileProgramExpression,programState,programOrder,programScriptV3,parseProgramRequests} from '../program-source.mjs';import {compileNaturalCodeExpression} from '../natural-code-intent.mjs';import {evaluateCalculationOracle,createCalculationBehaviorPlan} from '../calculation-behavior.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {importArchive} from '../archive-import.mjs';import {cases,prompt,expected,vectors,transport} from './fixtures/v17-bounded-code-fixtures.mjs';
const gen=(l,text,cores=transport)=>generateFromPrompt({name:'QA bounded code',language:l,prompt:text},cores);
const nodes=[{key:'a',label:'A'},{key:'b',label:'B'}];
for(const l of Object.keys(cases))for(const variant of [0,1])test('higher level typed compiler '+l+' '+variant,async()=>{
 const r=await gen(l,prompt(l,variant));assert.equal(r.status,'draft',JSON.stringify(r.questions));const files=r.result.project.files,g=programState(files,cases[l].path).records[0].graph;assert.equal(g.outputs.length,6);
 assert(g.outputs.every(n=>validFormula(n.program,{allowFunctions:true})));assert(g.outputs.every(n=>!n.program.some(t=>['clamp','roundto','stepceil','stepfloor','remainder','spread'].includes(t))));assert(!files['xs-program.js'].includes('eval('));
 assert(files['xs-program.js'].includes('Math.round('));assert(files['xs-program.js'].includes('Math.floor('));
 for(const [a,b] of vectors){const known=Object.fromEntries(g.inputs.map((f,i)=>[f.key,[a,b][i]]));for(const n of programOrder(g))known[n.key]=evaluateCalculationOracle(n.program,known,{raw:true});assert.deepEqual(g.outputs.map(o=>known[o.key]),expected(a,b,variant))}
 assert.equal(createCalculationBehaviorPlan(files,cases[l].path).summary.sourceProblems,0);
});
test('macro lowering is canonical and composable; old runtime unchanged',()=>{
 assert.deepEqual(compileProgramExpression('roundTo(clamp(A / B, 0, 100), 2)',nodes),['$a','$b','/',0,'max',100,'min',100,'*','round',100,'/']);
 assert.deepEqual(compileProgramExpression('clamp(A, -2, 20)',nodes),['$a',-2,'max',20,'min']);
 assert.deepEqual(compileProgramExpression('stepceil(A, Step)',nodes,new Map([['step','2.5']]),new Set()),['$a',2.5,'/','ceil',2.5,'*']);
 assert(!programScriptV3.includes('roundto'));assert.throws(()=>compileFormula('roundto(a, 2)',['a'],{allowFunctions:true}));assert.throws(()=>compileNaturalCodeExpression('roundto(A, 2)',nodes,'en',null,null));assert.throws(()=>compileProgramExpression('roundto(A, 2)',nodes,null,null,{allowMacros:false}));
});
for(const f of ['clamp(Quantity, 20, 2)','clamp(Quantity, Capacity, 20)','roundto(Quantity, Capacity)','roundto(Quantity, 5)','roundto(Quantity, 1.5)','stepceil(Quantity, 0)','stepfloor(Quantity, -2)','remainder(Quantity, 0.0000001)','spread(Quantity, Capacity)','clamp(Quantity / (Capacity - 2), 0, 100)','roundto(Quantity * 1000000000, 4)','Math.roundto(Quantity, 2)','eval(Quantity)','clamp(Quantity, 0, 100, 200)','spread(Quantity, Capacity, Unknown)'])test('rejects unsafe macro before cores: '+f,async()=>{
 let calls=0;const r=await gen('en',prompt('en').replace('clamp(Quantity, 2, 20)',f),{interpret:async()=>{calls++;throw Error()},plan:async()=>{calls++;throw Error()}});assert.equal(r.status,'clarification_required',JSON.stringify(r.questions));assert.equal(calls,0);
});
test('expansion is bounded and macros cannot use untyped inputs',()=>{
 assert.throws(()=>compileProgramExpression('spread(spread(spread(spread(spread(A,B,1),B,2),B,3),B,4),B,5)',nodes));
 const req='Website.\nInteractive tool: QA\nFields: A; B\nResults: X = clamp(A, 0, 10); Y = B + X\nTool page: index.html';
 assert(parseProgramRequests(req,'en').questions);
 const typed=req.replace('A; B','A [decimal 0..10]; B [integer 1..5]');assert.equal(parseProgramRequests(typed,'en').plans.length,1);
});
test('owner persistence, publication safety and exact source regeneration',async()=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v173-')),rt=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport)});
 try{for(const l of Object.keys(cases)){const id=(await rt.generate('owner',{name:'QA '+l,language:l,prompt:prompt(l)})).job.id,files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);const v=await rt.getVersion('owner',id,1);assert(v.memory.analysis.programs.complete);assert.deepEqual(v.files,files);
 const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},check=await rt.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check.issues));const release=await rt.mutatePublication('owner',id,{...opts,action:'publish',approved:true});assert(release.release);await rt.mutatePublication('owner',id,{action:'unpublish',expectedRelease:release.release});}
 }finally{await rt.flushTraffic();await rm(directory,{force:true,recursive:true})}
});
import {prepareProgramEdit} from '../program-edits.mjs';
test('conversational formula change compiles new macro without replacing other outputs or source',async()=>{
 const r=await gen('en',prompt('en')),files=r.result.project.files,saved=structuredClone(files),path=cases.en.path,before=programState(files,path).records[0].graph;
 const edit=prepareProgramEdit(files,'Edit program "Cutting plan": Change formula of "Rounded" to "roundto(Quantity / Capacity, 3)".','en');
 const after=programState(edit.files,path).records[0].graph;assert.equal(edit.operations[0].kind,'program-formula');assert.deepEqual(files,saved);assert.deepEqual(after.inputs,before.inputs);
 assert.deepEqual(after.outputs.filter(n=>n.key!=='rounded'),before.outputs.filter(n=>n.key!=='rounded'));
 assert.equal(evaluateCalculationOracle(after.outputs.find(n=>n.key==='rounded').program,{quantity:8.5,capacity:12},{raw:true}),0.708);
 assert.throws(()=>prepareProgramEdit(files,'Edit program "Cutting plan": Change formula of "Rounded" to "roundto(Quantity / Capacity, 9)".','en'),/Clarification required/);
});
