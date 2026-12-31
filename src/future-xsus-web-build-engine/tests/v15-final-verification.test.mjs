import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {programState} from '../program-source.mjs';
import {componentState} from '../component-synthesis.mjs';
import {collectionSourceState,validateCollectionValues} from '../collection-source.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {repairWebsite} from '../automatic-repair.mjs';
import {matrix,transport} from './fixtures/v15-final-verification-fixtures.mjs';
test('V15 final matrix covers 100 distinct briefs, all ten themes and three languages',()=>{
 assert.equal(matrix.length,100);assert.equal(new Set(matrix.map(x=>x.prompt)).size,100);assert.equal(new Set(matrix.map(x=>x.sector)).size,10);
 for(const l of ['en','sq','fr'])for(const kind of ['component','formula','backend'])assert(matrix.filter(x=>x.language===l&&x.kind===kind).length>=9);
});
export async function generateCase(row){
 const {id,language,prompt,kind,c,heading}=row,result=await generateFromPrompt({name:id,language,prompt},transport);
 assert.equal(result.status,'draft',JSON.stringify(result.questions));assert(!result.publicationAuthorized);
 const files=result.result.project.files;
 assert(files['index.html'].includes(heading));assert(files[c.path]);
 for(const path of Object.keys(files).filter(x=>x.endsWith('.html')))assert(inspectPublicationSource(files,path).ok,path);
 if(kind==='component'){
  const state=componentState(files,c.path);assert(state.ok);assert.deepEqual(state.blocks[0].configuration,{currency:c.currency,base:c.baseMinor,min:c.min,max:c.max,options:c.options.map((label,j)=>({label,price:c.prices[j]}))});
  const bad={...files};delete bad['xs-configurator.js'];assert(!inspectPublicationSource(bad,c.path).ok);
  const repaired=repairWebsite(bad,{language});assert.equal(repaired.status,'ready',JSON.stringify(repaired.after));assert.deepEqual(repaired.files,files);
  const hostile={...files,'xs-configurator.js':files['xs-configurator.js']+'\nvoid 0;'};assert(!inspectPublicationSource(hostile,c.path).ok);assert.equal(repairWebsite(hostile,{language}).status,'unresolved');
 }else if(kind==='formula'){
  const state=programState(files,c.path);assert.equal(state.records.length,1);assert.deepEqual(state.records[0].graph.inputs.map(x=>x.key),c.fields);assert.deepEqual(state.records[0].graph.outputs.map(x=>x.key),c.outputs);
 }else{
  const state=collectionSourceState(files);assert(state.ok);const schema=state.records[0].schema;assert.equal(schema.reports.length,3);
  for(const row of c.rows){const d=Object.fromEntries(c.fields.map((k,j)=>[k,row.input[j]]));assert.equal(validateCollectionValues(schema,d)[schema.fields.at(-1).key],row.total);assert.throws(()=>validateCollectionValues(schema,{...d,[c.fields.at(-1)]:row.total-1}));}
 }
 return files;
}
for(const row of matrix)test('V15 acceptance '+row.id+' '+row.language+' '+row.kind,()=>generateCase(row));
const adversarial=[
 [matrix[0],x=>x.replace('with base 19 EUR','with base 19')],
 [matrix[1],x=>x.replace('zgjidh 1 deri 1','zgjidh 3 deri 1')],
 [matrix[2],x=>x.replace('choisissez 1 à 1','choisissez 1 à 8')],
 [matrix[3],x=>x.replace('Quantity * (Finish + 2)','Quantity * fetch()')],
 [matrix[4],x=>x.replace('Orët * (Paketa + 3)','Orët * Missing')],
 [matrix[5],x=>x.replace('Tissu * (Finition + 4)','Tissu * Total')],
 [matrix[6],x=>x.replace('summing Total','executing SQL')],
 [matrix[7],x=>x.replace('duke mbledhur Totali','duke mbledhur Kodi')],
 [matrix[8],x=>x.replace('rapport privé nommé Totaux approuvés','rapport public nommé Totaux approuvés')],
 [matrix[0],x=>x.replace('on page "Prices"','on page "Missing"')]
];
for(const [i,[row,change]] of adversarial.entries())test('V15 final denied or contradictory request '+i,async()=>{
 const prompt=change(row.prompt);assert.notEqual(prompt,row.prompt);let called=0;
 const r=await generateFromPrompt({name:'invalid',language:row.language,prompt},{interpret:async()=>{called++;throw Error('must not call upstream')},plan:async()=>{called++;throw Error('must not call upstream')}});
 assert.equal(r.status,'clarification_required',JSON.stringify(r.questions));assert(!r.publicationAuthorized);assert.equal(called,0);
});
