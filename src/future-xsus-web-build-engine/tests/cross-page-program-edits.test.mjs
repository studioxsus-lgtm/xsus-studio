import test from 'node:test';
import assert from 'node:assert/strict';
import {samples,generate} from './fixtures/program-transfer-fixtures.mjs';
import {prepareProgramEdit} from '../program-edits.mjs';
import {programState,programAnalysis} from '../program-source.mjs';
import {compareFunctionalImpact} from '../functional-impact.mjs';
import {commands} from './fixtures/cross-page-program-edit-fixtures.mjs';
for(const [lang,prompt] of Object.entries(samples))test('atomic multilingual program graph and reciprocal mapping rewrite '+lang,async()=>{
 const files=(await generate(prompt,lang)).result.project.files,old=programAnalysis(files),r=prepareProgramEdit(files,commands[lang],lang);
 assert.deepEqual(r,prepareProgramEdit(files,commands[lang],lang),'deterministic replay');
 assert.equal(r.operations.length,4);assert(r.operations.some(o=>o.kind==='program-link-peer'));
 const after=programAnalysis(r.files),a=after.programs.find(p=>p.link.direction==='send'),b=after.programs.find(p=>p.link.direction==='receive');
 assert.notEqual(a.link.binding,old.programs[0].link.binding);assert.deepEqual(a.link.mapping,b.link.mapping);assert.equal(a.link.mapping[0].from,lang==='sq'?'baza':'base');
 assert.equal(r.files['design.css'],files['design.css']);const impact=compareFunctionalImpact(files,r.files);assert.equal(impact.changedCount,2);assert.equal(impact.newIssueCount,0);assert(impact.changes.every(c=>c.aspects.includes('program-transfer')&&c.aspects.includes('formula')));
});
test('rebind while removing former result, reject bad peer/mapping, unlink both and never mutate other files',async()=>{
 const files=(await generate(samples.en.replace('2 pages: Home, Estimate','3 pages: Home, Estimate, Contact'),'en')).result.project.files,prior=structuredClone(files);
 const command='Edit program "Quote": Add result "New amount" with formula "Base times 2"; Remove result "Total"; Remap transfer "New amount" to "Quote amount", "Hours" to "Duration"';
 const r=prepareProgramEdit(files,command,'en');assert.equal(r.files['contact.html'],files['contact.html']);assert.equal(programState(r.files,'index.html').records[0].graph.link.mapping[0].from,'new_amount');
 const gone=prepareProgramEdit(r.files,'Edit program "Quote": Remove cross-page link','en');assert(programAnalysis(gone.files).programs.every(p=>!p.link));assert.equal(gone.files['contact.html'],files['contact.html']);
 for(const request of ['Edit program "Quote": Remap transfer "Missing" to "Quote amount"','Edit program "Quote": Remap transfer "Base" to "Quote amount", "Hours" to "Quote amount"','Edit program "Estimate review": Remove cross-page link','Edit program "Quote": Remove result "Total"','Edit program "Quote": Increase the result "Base" by 10%; Change formula of "Base" to "Hours times 2"','Edit program "Quote": Decrease the result "Base" by 110%']){
  assert.throws(()=>prepareProgramEdit(files,request,'en'),/Clarification required/,request);assert.deepEqual(files,prior);
 }
});
test('relative edits scale both conditional branches without changing predicates',async()=>{
 const files=(await generate('Create a print shop website.\nInteractive tool: Quote\nFields: Copies; Rate\nResults: Base = Copies times Rate; Final = if(Copies >= 10, Base times 0.9, Base)','en')).result.project.files;
 const before=programState(files,'index.html').records[0].graph.outputs[1].program,p=prepareProgramEdit(files,'Edit program "Quote": Increase the result Final by 10%','en');
 const after=programState(p.files,'index.html').records[0].graph.outputs[1].program;
 const suffix=[100,10,'+',100,'/','*'];assert.deepEqual(after,{...before,yes:[...before.yes,...suffix],no:[...before.no,...suffix]});
});
test('create cross-page link in an existing saved project, scope tokens by project and version',async()=>{
 const files=(await generate(samples.sq.replace(/^Lidh mjetin me:.*\n/m,''),'sq')).result.project.files;
 const command='Ndrysho programin "Llogaritja": Lidhe me programin "Përmbledhja" duke kaluar "Totali" me "Vlera", "Orët" me "Kohëzgjatja"';
 const scope={projectId:'12345678-1234-1234-1234-123456789abc',revision:2};
 assert.throws(()=>prepareProgramEdit(files,command,'sq'),/Clarification required/);
 const r=prepareProgramEdit(files,command,'sq',scope),a=programAnalysis(r.files).programs.find(p=>p.link.direction==='send');
 assert.equal(a.link.mapping.length,2);assert.deepEqual(r,prepareProgramEdit(files,command,'sq',scope));
 for(const changed of [{...scope,revision:3},{...scope,projectId:'22345678-1234-1234-1234-123456789abc'}]){
  assert.notEqual(programAnalysis(prepareProgramEdit(files,command,'sq',changed).files).programs[0].link.binding,a.link.binding);
 }
 assert.throws(()=>prepareProgramEdit(r.files,command,'sq',scope),/Clarification required/);
});
