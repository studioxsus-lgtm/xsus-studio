import test from 'node:test';import assert from 'node:assert/strict';import {diagnoseSavedRevision} from '../source-error-intelligence.mjs';import {createTransferBehaviorPlan} from '../transfer-behavior.mjs';import {cases,generate} from './fixtures/v9-typed-transfer-fixtures.mjs';
export const impossible=(lang,prompt)=>prompt.replace({en:'Base times 1.2',sq:'Baza shumëzuar me 1.2',fr:'Base multiplié par 1.2'}[lang],lang==='sq'?'Baza plus 1000':'Base plus 1000');
for(const [lang,c] of Object.entries(cases))test('independent source diagnosis locates unwitnessed handoff '+lang,async()=>{
 const good=(await generate(c.prompt,lang)).result.project.files;assert.equal(diagnoseSavedRevision(good,1).findingCount,0);
 const files=(await generate(impossible(lang,c.prompt),lang)).result.project.files,unchanged=JSON.stringify(files),report=diagnoseSavedRevision(files,2);
 assert(report.complete);assert.equal(report.sourceRevision,2);assert.equal(report.findingCount,1);
 const issue=report.findings[0];assert.equal(issue.code,'transfer_no_valid_witness');assert.equal(issue.component,'xs-program-1');assert.equal(issue.peer,'xs-program-2');assert.equal(issue.search.attempted,10);assert.equal(issue.search.receiverRejected,10);assert.equal(issue.search.example.value,1010);assert.equal(issue.search.example.domain.max,1000);assert.equal(issue.search.example.field,c.dest[0]);assert.equal(JSON.stringify(files),unchanged);
 const edge=createTransferBehaviorPlan(files,issue.path).edges[0];assert(edge.inconclusive);assert.deepEqual(edge.search,issue.search);assert(!JSON.stringify(report).includes(edge.binding));
});
test('source diagnostics identify script line and missing local reference without raw source or repair',async()=>{
 const f=(await generate(cases.en.prompt,'en')).result.project.files;
 const modified={...f,'xs-program.js':'const x=1;\nconst broken=;\n// secret marker should not leave source'};
 const r=diagnoseSavedRevision(modified,3);assert(r.complete);assert(r.findings.some(x=>x.path==='xs-program.js'&&x.code==='invalid_script_syntax'&&x.line===2));assert(r.findings.some(x=>x.code==='program_runtime_mismatch'));assert(!JSON.stringify(r).includes('secret marker'));assert.equal(modified['xs-program.js'].split('\n')[1],'const broken=;');
 const missing={...f};delete missing['xs-program.js'];const m=diagnoseSavedRevision(missing,4);assert(m.findings.some(x=>x.code==='program_runtime_missing'&&x.path==='xs-program.js'));assert(m.findings.some(x=>x.code==='MISSING_TARGET'&&x.reference==='xs-program.js'&&x.line>=1));
});
