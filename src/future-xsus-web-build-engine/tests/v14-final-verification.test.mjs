import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {programState,programOrder} from '../program-source.mjs';
import {identifyTieredGraph} from '../generative-code.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {matrix,adverse,transport} from './fixtures/v14-final-verification-fixtures.mjs';
import {runBackendCase} from './fixtures/v14-final-runtime.mjs';
const binary={'+':(a,b)=>a+b,'-':(a,b)=>a-b,'*':(a,b)=>a*b,'/':(a,b)=>a/b};
const compare={'>=':(a,b)=>a>=b,'<=':(a,b)=>a<=b,'>':(a,b)=>a>b,'<':(a,b)=>a<b,'==':(a,b)=>a===b,'!=':(a,b)=>a!==b};
function evaluate(graph,vector){
 const values=new Map(graph.inputs.map((f,i)=>[f.key,vector[i]]));
 for(const o of programOrder(graph)){
  const p=o.program,truth=c=>compare[c.compare](values.get(c.field),c.threshold);
  const tokens=Array.isArray(p)?p:(p.version===2?(p.mode==='all'?p.conditions.every(truth):p.conditions.some(truth)):truth(p))?p.yes:p.no;
  const stack=[];for(const t of tokens){if(typeof t==='number')stack.push(t);else if(t.startsWith('$'))stack.push(values.get(t.slice(1)));else{let b=stack.pop(),a=stack.pop();stack.push(binary[t](a,b))}}values.set(o.key,stack[0]);
 }
 return graph.outputs.map(x=>Number(values.get(x.key).toFixed(6)));
}
test('fixed acceptance matrix covers all V14 capabilities and each language',()=>{
 assert.equal(matrix.length,30);assert.equal(new Set(matrix.map(x=>x.prompt)).size,30);
 for(const l of ['en','sq','fr']){const rows=matrix.filter(x=>x.language===l);assert.equal(rows.length,10);assert.equal(rows.filter(x=>x.kind==='tier').length,4);assert.equal(rows.filter(x=>x.kind==='formula').length,3);assert.equal(rows.filter(x=>x.edit).length,1);assert.equal(rows.filter(x=>x.condition&&x.range).length,1)}
 assert.equal(adverse.length,6);
});
for(const c of matrix)test('V14 final independent '+c.id,async()=>{
 if(['collection','workflow'].includes(c.kind)||c.edit){const r=await runBackendCase(c);if(c.edit){const old=programState(r.files,c.path).records[0].graph,next=programState(r.currentFiles,c.path).records[0].graph;for(const v of c.vectors)assert.deepEqual(evaluate(old,v.input),v.expected);for(const v of c.edited)assert.deepEqual(evaluate(next,v.input),v.expected)}return}
 const r=await generateFromPrompt({name:'QA '+c.id,prompt:c.prompt,language:c.language},transport);
 assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(!r.publicationAuthorized);assert(!r.businessIntelligence?.paymentsEnabled);
 const files=r.result.project.files;
 assert(inspectPublicationSource(files,c.path).ok);
 if(c.kind==='handoff'){
  const source=programState(files,'index.html').records[0].graph,target=programState(files,c.path).records[0].graph;
  assert.equal(source.link.binding,target.link.binding);assert.equal(source.link.direction,'send');assert.equal(target.link.direction,'receive');
  for(const v of c.vectors){assert.deepEqual(evaluate(source,v.source),v.outputs);assert.deepEqual(evaluate(target,[...v.copied,v.manual]),v.final)}
 }else{
  const graph=programState(files,c.path).records[0].graph;assert.deepEqual(graph.inputs.map(f=>f.key),c.keys);if(c.kind!=='tier')assert.deepEqual(graph.outputs.map(f=>f.key),c.outputs);
  if(c.kind==='tier')assert.equal(identifyTieredGraph(graph).mode,c.mode);
  for(const v of c.vectors){const results=evaluate(graph,v.input);assert.deepEqual(c.kind==='tier'?[results.at(-1)]:results,v.expected)}
 }
});
for(const [i,c] of adverse.entries())test('V14 final adverse '+c.language+' '+i,async()=>{
 let calls=0;const r=await generateFromPrompt({name:'QA rejected',...c},{interpret:async()=>{calls++;throw Error()},plan:async()=>{calls++;throw Error()}});assert.equal(r.status,'clarification_required',JSON.stringify(r));assert.equal(calls,0);assert(!r.publicationAuthorized);
});
