import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {programState,programOrder} from '../program-source.mjs';
import {evaluateCalculationOracle} from '../calculation-behavior.mjs';
import {collectionSourceState,validateCollectionValues} from '../collection-source.mjs';
import {componentState} from '../component-synthesis.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {repairWebsite} from '../automatic-repair.mjs';
import {filterSourceState} from '../filter-synthesis.mjs';
import {ordersAllowed} from '../requirement-policy.mjs';
import {matrix,vectors,numericExpected,transport,damaged} from './fixtures/v18-final-verification-fixtures.mjs';
test('V18 final matrix: 30 distinct prompts, ten business sectors, five families, three languages',()=>{
 assert.equal(matrix.length,30);assert.equal(new Set(matrix.map(x=>x.prompt)).size,30);assert.equal(new Set(matrix.map(x=>x.sector)).size,10);
 for(const l of ['en','sq','fr'])for(const kind of ['journey','numeric','backend','rich','edit'])assert.equal(matrix.filter(x=>x.language===l&&x.kind===kind).length,2);
});
for(const row of matrix)test(row.id,async()=>{
 const {id,language:l,kind,c,prompt}=row,r=await generateFromPrompt({name:id,language:l,prompt},transport);
 assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(!r.publicationAuthorized);const files=r.result.project.files;
 for(const p of Object.keys(files).filter(p=>p.endsWith('.html')))assert(inspectPublicationSource(files,p).ok,p);
 if(kind==='journey'){
  assert.equal(r.scenarioCoverage.covered,7);assert(!r.scenarioCoverage.paymentsEnabled);assert(!ordersAllowed(files));
  const flows=r.result.plan.design.siteArchitecture.pages;
  for(const chain of row.chains)for(let i=0;i<chain.length-1;i++)assert(flows[chain[i]][0].links.some(x=>x.path===chain[i+1]));
 }else if(kind==='numeric'){
  const g=programState(files,c.path).records[0].graph;assert.equal(g.outputs.length,6);
  for(const [a,b] of vectors){const known=Object.fromEntries(g.inputs.map((f,i)=>[f.key,[a,b][i]]));for(const n of programOrder(g))known[n.key]=evaluateCalculationOracle(n.program,known,{raw:true});assert.deepEqual(g.outputs.map(o=>Number(known[o.key].toPrecision(12))),numericExpected(a,b,row.rate))}
 }else if(kind==='backend'){
  assert.equal(r.generatedApis.length,2);assert.equal(r.generatedDashboards.length,1);const schema=collectionSourceState(files).records[0].schema;
  for(const item of row.rows){const actual=validateCollectionValues(schema,item.values);assert.equal(actual[c.subtotalKey],item.subtotal);assert.equal(actual[c.total],item.total);assert.throws(()=>validateCollectionValues(schema,{...item.values,[c.total]:0}));assert.throws(()=>validateCollectionValues(schema,{...item.values,[c.fields[5]]:item.total-0.01}));}
  assert(!JSON.stringify(files).includes(c.dashboardKey));assert(!JSON.stringify(files).includes(c.apiKey));
 }else if(kind==='rich'){
  const state=componentState(files,c.path);assert(state.ok);assert.deepEqual(state.blocks.map(b=>b.kind),['table','faq','choice','wizard','configurator']);
  const [tb,faq,choice,wizard,config]=state.blocks;
  assert.equal(tb.rows[0][2],row.newPrice+' EUR');assert.deepEqual(tb.rows.slice(1),c.rows.slice(1));assert.deepEqual(faq.items,c.questions);assert(faq.exclusive);assert(tb.sortable);
  assert.deepEqual(choice.items,row.selection.choices);assert.deepEqual(wizard.steps,row.selection.steps.map(([label,...options])=>({label,options})));assert.equal(config.configuration.base,row.priceBase*100);
 }else{
  const update=await createCoreRegeneration({transport,name:id,language:l})({files,prompt:row.command,executionAllowed:false,revision:1});
  assert.equal(update.operations.length,7);assert.equal(update.files[c.recordPath],files[c.recordPath]);assert.deepEqual(collectionSourceState(update.files).records,collectionSourceState(files).records);
  const blocks=componentState(update.files,c.path).blocks;assert.equal(blocks.find(x=>x.kind==='table').rows[0][2],row.price+' EUR');assert.equal(blocks.find(x=>x.kind==='configurator').configuration.base,row.newBase*100);
  assert.equal(blocks.find(x=>x.kind==='faq').items[0][1],c.newAnswer);
  assert.equal(filterSourceState(update.files,c.path).blocks[0].entries[0].title,c.rows[1].split('|')[0]);
  const bad=damaged(update.files,l),fixed=repairWebsite(bad,{language:l});assert.equal(fixed.status,'ready',JSON.stringify(fixed.after));assert.deepEqual(fixed.files,update.files);
 }
});
const en=kind=>matrix.find(x=>x.language==='en'&&x.kind===kind);
const negatives=[
 [en('journey'),p=>p.replace('request a quote','send an SMS')],
 [en('journey'),p=>p.replace('start on page "Home"','start on page "Missing"')],
 [en('numeric'),p=>p.replace('band(Quantity, 10, 30)','band(Quantity, 30, 10)')],
 [en('numeric'),p=>p.replace('rescale(Capacity, 2, 20','rescale(Capacity, 2, 2')],
 [en('backend'),p=>p.replace('private API','public API')],
 [en('backend'),p=>p.replace('returning fields "Code" and "Total"','returning fields "Code" and "Budget"')],
 [en('rich'),p=>p.replace('Choice limits: 0 | 3','Choice limits: 4 | 2')],
 [en('rich'),p=>p.replace('Choice option: Plus','Choice option: Basic')],
 [en('rich'),p=>p.replace('Wizard step: Time | Morning | Afternoon','Wizard step: Time | Morning')],
 [en('rich'),p=>p.replace('Priced option: Delivery | 7.65','Priced option: Delivery | -7.65')]
];
for(const [i,[row,change]] of negatives.entries())test('V18 final negative '+i,async()=>{
 const p=change(row.prompt);assert.notEqual(p,row.prompt);const r=await generateFromPrompt({name:'invalid',language:row.language,prompt:p},transport);assert.equal(r.status,'clarification_required',JSON.stringify(r.questions));assert(!r.publicationAuthorized);
});
