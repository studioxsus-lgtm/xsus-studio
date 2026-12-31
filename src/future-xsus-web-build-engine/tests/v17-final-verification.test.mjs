import {test} from 'node:test';import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';import {inspectPublicationSource} from '../publication.mjs';import {programState,programOrder} from '../program-source.mjs';import {evaluateCalculationOracle} from '../calculation-behavior.mjs';import {collectionSourceState,validateCollectionValues} from '../collection-source.mjs';import {workflowConditionMatches} from '../workflow-condition.mjs';import {componentState} from '../component-synthesis.mjs';import {repairWebsite} from '../automatic-repair.mjs';import {matrix,numericExpected,transport,damaged} from './fixtures/v17-final-verification-fixtures.mjs';
test('V17 acceptance spans 100 distinct briefs, ten sectors, five capabilities, three languages',()=>{assert.equal(matrix.length,100);assert.equal(new Set(matrix.map(x=>x.prompt)).size,100);assert.equal(new Set(matrix.map(x=>x.sector)).size,10);for(const l of ['en','sq','fr'])for(const kind of ['journey','numeric','workflow','dashboard','repair'])assert(matrix.filter(x=>x.language===l&&x.kind===kind).length>=6)});
for(const row of matrix)test('V17.10 '+row.id+' '+row.language+' '+row.kind,async()=>{
 const {id,language,kind,prompt,c}=row,r=await generateFromPrompt({name:id,language,prompt},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(!r.publicationAuthorized);const files=r.result.project.files;
 for(const p of Object.keys(files).filter(p=>p.endsWith('.html')))assert(inspectPublicationSource(files,p).ok,p);
 if(kind==='journey'){assert.equal(r.scenarioCoverage.covered,7);for(let i=0;i<row.chain.length-1;i++)assert.equal(r.result.plan.design.siteArchitecture.pages[row.chain[i]][0].links[0].path,row.chain[i+1]);}
 if(kind==='numeric'){const g=programState(files,c.path).records[0].graph;assert.equal(g.outputs.length,6);for(const [a,b] of [[8.5,12],[12.5,5],[100,20]]){const known=Object.fromEntries(g.inputs.map((f,i)=>[f.key,[a,b][i]]));for(const n of programOrder(g))known[n.key]=evaluateCalculationOracle(n.program,known,{raw:true});assert.deepEqual(g.outputs.map(o=>known[o.key]),numericExpected(a,b,row.step))}}
 if(kind==='workflow'){const rec=collectionSourceState(files).records;assert.equal(rec.length,4);const target=rec.find(x=>x.schema.title===c.titles[1]).schema.workflow.condition;for(const [choice,qty,expected] of [[c.choices[0],row.threshold,true],[c.choices[0],row.threshold-1,false],[c.choices[1],row.threshold,false]])assert.equal(workflowConditionMatches(target,{[c.keys[1]]:choice,[c.keys[2]]:qty}),expected)}
 if(kind==='dashboard'){assert.equal(r.generatedDashboards[0].widgets.length,4);assert.equal(r.generatedApis.length,2);const schema=collectionSourceState(files).records[0].schema;for(const v of c.rows){const data=Object.fromEntries(c.fields.map((k,j)=>[k,v.input[j]]));assert.equal(validateCollectionValues(schema,data)[c.total],v.total)}assert(!JSON.stringify(files).includes(c.dashboardKey))}
 if(kind==='repair'){const cfg=componentState(files,c.path).blocks.find(x=>x.kind==='configurator');assert.equal(cfg.configuration.base,row.newBase*100);const bad=damaged(files,language),fixed=repairWebsite(bad,{language});assert.equal(fixed.status,'ready',JSON.stringify(fixed.after));assert.deepEqual(fixed.files,files);assert.equal(fixed.changes.length,2)}
});

const en=kind=>matrix.find(x=>x.language==='en'&&x.kind===kind);
const negatives=[
 [en('journey'),p=>p.replace('request a quote →','send an SMS →')],
 [en('journey'),p=>p.replace(/Journey \d+": "Home"/,'Journey invalid": "Missing"')],
 [en('numeric'),p=>p.replace(/clamp\(Quantity, 2, 20\)/,'clamp(Quantity, 20, 2)')],
 [en('numeric'),p=>p.replace(/stepceil\(Quantity, [\d.]+\)/,'stepceil(Quantity, 0)')],
 [en('workflow'),p=>p.replace('Method == "Delivery"','Missing == "Delivery"')],
 [en('workflow'),p=>p.replace('Method == "Delivery"','Method > "Delivery"')],
 [en('dashboard'),p=>p.replace('Private dashboard','Public dashboard')],
 [en('dashboard'),p=>p.replace('from API "Approved quotes"','from API "Missing"')],
 [en('repair'),p=>p.replace('select 0 to 3 options','select 4 to 2 options')],
 [en('repair'),p=>p.replace('on page "Prices" with base','on page "Missing" with base')]
];
for(const [i,[row,change]] of negatives.entries())test('V17.10 adverse case '+i,async()=>{const p=change(row.prompt);assert.notEqual(p,row.prompt);let called=0;const r=await generateFromPrompt({name:'invalid',language:row.language,prompt:p},i===9?transport:{interpret:async()=>{called++;throw Error()},plan:async()=>{called++;throw Error()}});assert.equal(r.status,'clarification_required',JSON.stringify(r.questions));assert(!r.publicationAuthorized);if(i!==9)assert.equal(called,0)});
