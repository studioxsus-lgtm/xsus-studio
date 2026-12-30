import {test} from 'node:test';import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseGenerationDeclarations} from '../natural-program-intent.mjs';
import {programState,programAnalysis} from '../program-source.mjs';
import {integrationAnalysis} from '../integration-memory.mjs';
import {validTransferDefinitions,transferScriptV2} from '../typed-transfer-runtime.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {cases,prompt,transport} from './fixtures/v14-natural-handoff-fixtures.mjs';
for(const [l,c] of Object.entries(cases))test('natural handoff compiles real reciprocal graph '+l,async()=>{
 const p=prompt(c),d=parseGenerationDeclarations(p,l);assert(!d.questions,JSON.stringify(d));assert(d.hasNatural);assert.equal(d.programs.plans.length,2);assert.equal(d.programs.plans[0].transfer.mapping.length,2);
 const r=await generateFromPrompt({name:'QA V14.4',language:l,prompt:p},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(!r.publicationAuthorized);const files=r.result.project.files;
 const source=programState(files,'index.html').records[0],target=programState(files,c.path).records[0];
 assert.equal(source.graph.link.direction,'send');assert.equal(target.graph.link.direction,'receive');assert.equal(source.graph.link.binding,target.graph.link.binding);
 assert.deepEqual(source.graph.link.mapping.map(m=>m.to),c.destFields.slice(0,2));assert.equal(source.graph.link.path,c.path);assert(files['xs-program.js'].endsWith(transferScriptV2));
 assert(inspectPublicationSource(files,c.path).ok);assert(inspectPublicationSource(files,'index.html').ok);assert(programAnalysis(files).complete);
 assert(validTransferDefinitions([{...source,path:'index.html'},{...target,path:c.path}]));const report=integrationAnalysis(files);assert(report.complete);assert(report.edges.some(e=>e.kind==='numeric-transfer'&&e.from.path==='index.html'&&e.to.path===c.path));
});
const p=prompt(cases.en);
for(const [i,bad] of [
 p.replace('Repair estimate to Final quote','Repair estimate to Missing tool'),
 p.replace('carry Total into Amount','carry Missing into Amount'),
 p.replace('carry Total into Amount','carry Total into Final'),
 p.replace('Quantity into Units','Quantity into Amount'),
 p.replace('Quantity into Units','Total into Units'),
 p.replace('and Quantity into Units','and Total into Units and Quantity into Units'),
 p.replace('from zero to 5050','from zero to 5000'),
 p.replace('from one to one hundred.\nVisitors enter Extra','from one to ninety.\nVisitors enter Extra'),
 p.replace('Show the calculator on the Prices page.','Show the calculator on the Home page.'),
 p.replace('called Final quote','called Repair estimate'),
 p.replace('carry Total into Amount and Quantity into Units','carry Total'),
 p+'\n'+cases.en.link,
 p.replace('Show the calculator on the Home page.',''),
 p.replace('Visitors enter Amount as a decimal number','Visitors enter Amount as a whole number'),
 p.replace('otherwise set it to zero','otherwise set it to 1000')
].entries())test('invalid natural mapping refuses upstream generation '+i,async()=>{
 let calls=0;const r=await generateFromPrompt({name:'QA',prompt:bad,language:'en'},{interpret:async()=>{calls++;throw Error()},plan:async()=>{calls++;throw Error()}});assert.equal(r.status,'clarification_required',JSON.stringify(r));assert.equal(calls,0);
});
test('independent exact domains remain usable without a transfer',()=>{
 const d=parseGenerationDeclarations(p.replace(cases.en.link,''),'en');assert(!d.questions);assert.equal(d.programs.plans.length,2);assert(d.programs.plans.every(x=>!x.transfer));
});
test('source-only transfer is refused rather than silently omitted',()=>{
 const c=cases.en;assert(parseGenerationDeclarations([c.base,...c.first,c.link].join('\n'),'en').questions);
});
test('literal content is not interpreted; older single tool remains unchanged',()=>{
 const c=cases.en,literal='Create a website for a museum.\nText: '+c.link;
 assert.equal(parseGenerationDeclarations(literal,'en').programs.plans.length,0);
 const d=parseGenerationDeclarations([c.base,...c.first].join('\n'),'en');assert(!d.questions);assert.equal(d.programs.plans.length,1);assert(!d.programs.plans[0].transfer);
});
test('natural handoff is allowed between complete blocks; exact source names preserved',()=>{
 const c=cases.sq,d=parseGenerationDeclarations([c.base,...c.first,c.link,...c.second].join('\n'),'sq');assert(!d.questions,JSON.stringify(d));assert.equal(d.programs.plans[0].transfer.target,'Përmbledhja');assert.deepEqual(d.programs.plans[0].transfer.mapping,[{from:'Totali',to:'Vlera'},{from:'Sasia',to:'Njesite'}]);
});
