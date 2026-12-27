import test from 'node:test';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {generateFromPrompt} from '../intelligence.mjs';
import {parseProgramRequests,programState,programScript,programScriptV2,recompileProgramSource,compileProgramArtifact,typedProgramCss} from '../program-source.mjs';
import {inspectPublicationSource,publicCsp} from '../publication.mjs';import {createCalculationBehaviorPlan} from '../calculation-behavior.mjs';
import {diagnoseGeneratedContracts} from '../generated-repair.mjs';import {cases,transport} from './fixtures/v9-typed-program-fixtures.mjs';
const gen=(prompt,language='en')=>generateFromPrompt({name:'QA typed',language,prompt},transport);
const hash=s=>createHash('sha256').update(s).digest('hex');
for(const [language,c] of Object.entries(cases))test('dynamic typed source, plan and QA '+language,async()=>{
 const r=await gen(c.prompt,language);assert.equal(r.status,'draft',JSON.stringify(r.questions));const {files}=r.result.project,state=programState(files,'index.html');
 assert(state.ok);const {graph,id}=state.records[0];assert.deepEqual(graph.inputs.map(f=>f.key),c.keys);assert.deepEqual(graph.inputs[0].domain,{kind:'integer',min:1,max:30});assert.deepEqual(graph.inputs[1].domain.options.map(o=>o.value),[10,20]);assert.deepEqual(graph.inputs[2].domain,{kind:'decimal',min:0,max:50});assert(files['index.html'].includes('<select data-xs-program-input="'+c.keys[1]+'">'));
 assert(files['xs-program.js'].includes('(values,check)=>check('));assert(files['design.css'].includes(typedProgramCss));assert(inspectPublicationSource(files,'index.html').ok);
 assert(publicCsp.includes(createHash('sha256').update(programScriptV2).digest('base64')));
 assert(r.engineeringPlan.programs[0].path==='index.html');const qa=createCalculationBehaviorPlan(files,'index.html');assert.equal(qa.summary.caseCount,8);assert.equal(qa.summary.inconclusive,0);assert(qa.records[0].cases.some(x=>x.kind==='invalid'));
 const changed=structuredClone(graph);changed.outputs[1].program=['$'+graph.outputs[0].key,'$'+c.keys[2],'+',2,'*'];const next=recompileProgramSource(files,[{id,graph:changed}]);assert(programState(next,'index.html').ok);assert.deepEqual(programState(next,'index.html').records[0].graph.inputs,graph.inputs);assert.notEqual(next['xs-program.js'],files['xs-program.js']);
 const tampered={...files,'index.html':files['index.html'].replace('<option value="20">','<option value="999">')};assert.equal(programState(tampered,'index.html').ok,false);assert.equal(inspectPublicationSource(tampered,'index.html').ok,false);
 const missingCss={...files,'design.css':files['design.css'].replace(typedProgramCss,'')};assert(diagnoseGeneratedContracts(missingCss).some(e=>e.code==='program_style_missing'));
});
test('invalid domains, unknown price, duplicate options and typed transfers fail before generation',async()=>{
 const p=cases.en.prompt;for(const invalid of [p.replace('1..30','30..1'),p.replace('1..30','1.5..30'),p.replace('Basic=10|Premium=20','Basic=10|Premium=10'),p.replace('Basic=10|Premium=20','Basic=10|basic=20'),p.replace('Basic=10|Premium=20','Basic=10|Premium'),p.replace('Basic=10|Premium=20','Basic=10|Premium=NaN'),p.replace('decimal 0..50','decimal 0..10000000000'),p.replace('choice Basic=10|Premium=20','choice Basic=<script>|Premium=20')]){
  assert(parseProgramRequests(invalid,'en').questions);const r=await gen(invalid);assert.equal(r.status,'clarification_required',invalid);
 }
 const transfer=p.replace('Create a website for a bicycle rental.','Create a website with 2 pages: Home, Review.').replace('Tool page: index.html','Tool page: index.html\nTransfer to: Review; Total = Value')+'\nInteractive tool: Review\nFields: Value\nResults: A = Value times 2; B = A plus 1\nTool page: Review';
 const declined=await gen(transfer);assert.equal(declined.status,'clarification_required');assert.match(declined.questions.join(' '),/Cross-page transfers require ordinary numeric tools/);
});
test('legacy interpreter remains byte-identical and typed artifact is deterministic and original',()=>{
 assert.equal(hash(programScript),'4a0e530ef3ea38d1f52e16f63333b15ad26fe5cc14fe938414467e64472b40d6');
 const graph={title:'Quote',inputs:[{key:'days',label:'Days',domain:{kind:'integer',min:1,max:30}},{key:'package',label:'Package',domain:{kind:'choice',options:[{label:'Basic',value:10},{label:'Premium',value:20}]}}],outputs:[{key:'base',label:'Base',program:['$days','$package','*']},{key:'total',label:'Total',program:['$base',1.2,'*']}]};
 assert.equal(hash(programScriptV2),'a3cadb337e2fcb22f2be7e67bdc694ce56ab80f2c1e78f245e4eff62dfeee22d');
 const first=compileProgramArtifact([{id:'xs-program-1',graph}]);assert.equal(hash(first),'383c4614fb3886a756eeff73b2369d12ffeb00bd6c516924b6480ef05a5009b0');
 const second=structuredClone(graph);second.inputs[1].domain.options[1].value=25;assert.notEqual(compileProgramArtifact([{id:'xs-program-1',graph:second}]),first);assert(!first.includes('Premium'));
});
