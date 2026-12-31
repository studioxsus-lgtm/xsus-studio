import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {generateFromPrompt} from '../intelligence.mjs';import {compileFormula,validFormula} from '../source-synthesis.mjs';import {compileProgramExpression,programState,programOrder,programScriptV3} from '../program-source.mjs';import {evaluateCalculationOracle,createCalculationBehaviorPlan} from '../calculation-behavior.mjs';import {createPersistentRuntime} from '../persistent-runtime.mjs';import {importArchive} from '../archive-import.mjs';import {cases,prompt,expected,vectors,transport} from './fixtures/v163-numeric-fixtures.mjs';
const gen=(l,text,cores=transport)=>generateFromPrompt({name:'QA numeric functions',language:l,prompt:text},cores);
for(const [l,c] of Object.entries(cases))for(const variant of [0,1])test('compiled bounded numeric functions '+l+' '+variant,async()=>{
 const r=await gen(l,prompt(l,variant));assert.equal(r.status,'draft',JSON.stringify(r.questions));const files=r.result.project.files,g=programState(files,c.path).records[0].graph;assert(g);
 assert(g.outputs.every(n=>n.program.some(t=>['min','max','abs','round','ceil','floor'].includes(t))));assert.equal(g.outputs.length,6);
 assert(files['xs-program.js'].includes('Math.min('));assert(files['xs-program.js'].includes('Math.ceil('));assert(!files['xs-program.js'].includes('eval('));
 for(const [a,b] of vectors){const known=Object.fromEntries(g.inputs.map((f,i)=>[f.key,[a,b][i]]));for(const n of programOrder(g))known[n.key]=evaluateCalculationOracle(n.program,known,{raw:true});assert.deepEqual(g.outputs.map(o=>known[o.key]),expected(a,b,variant))}
 const behavior=createCalculationBehaviorPlan(files,c.path);assert.equal(behavior.summary.sourceProblems,0);
});
test('functions are not enabled for legacy simple calculators or collection formulas',()=>{
 assert.throws(()=>compileFormula('min(a,b)',['a','b']));assert(!validFormula(['$a','$b','min']));assert.deepEqual(compileProgramExpression('max(abs(a - b), ceil(a / 3))',[{key:'a',label:'A'},{key:'b',label:'B'}]),['$a','$b','-','abs','$a',3,'/','ceil','max']);
});
for(const expression of ['min(Quantity)','ceil(Quantity, Capacity)','Math.min(Quantity, Capacity)','constructor(Quantity)','max(Quantity, Capacity, 3)','floor(Quantity / (Capacity - 2))','round(Quantity * 1000000000000)','max(Quantity, Unknown)'])test('refuse invalid or unproved expression '+expression,async()=>{
 let called=0;const r=await gen('en',prompt('en').replace('min(Quantity, Capacity)',expression),{interpret:async()=>{called++;throw Error()},plan:async()=>{called++;throw Error()}});assert.equal(r.status,'clarification_required',JSON.stringify(r.questions));assert.equal(called,0);
});
test('authenticated source, independent browser plan, persistence and publication checks',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v163-'));const cfg={directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport)},rt=await createPersistentRuntime(cfg);t.after(async()=>{await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 for(const l of Object.keys(cases)){const id=(await rt.generate('owner',{name:'QA '+l,language:l,prompt:prompt(l)})).job.id,files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);const v=await rt.getVersion('owner',id,1);assert(v.memory.analysis.programs.complete);assert(v.memory.analysis.programs.programs[0].outputs.every(o=>o.dependsOn.length));
 const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false},check=await rt.checkPublication('owner',id,opts);assert(check.ready,JSON.stringify(check.issues));const release=await rt.mutatePublication('owner',id,{...opts,action:'publish',approved:true});assert(release.release);await rt.mutatePublication('owner',id,{action:'unpublish',expectedRelease:release.release});}
});
