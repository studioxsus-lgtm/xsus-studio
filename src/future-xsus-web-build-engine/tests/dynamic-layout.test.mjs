import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {planDynamicPage,clearDynamicLayout} from '../dynamic-layout.mjs';
import {applyAssistantEdit} from '../assistant-edits.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {runCollectionQA} from '../collection-qa.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {layoutCases,layoutTransport} from './fixtures/v7-dynamic-layout-fixtures.mjs';
const section=(i,body,attrs='')=>'<section aria-labelledby="section-'+i+'" data-section-kind="features"'+attrs+'><h2 id="section-'+i+'">Section '+i+'</h2><p>'+body+'</p></section>';
const short='Short information for visitors.';
const long='The owner has supplied this detailed description for the visitors to read carefully. It explains the background and the practical information for arranging a visit. Readers can use it to identify the relevant material and ask further questions to the owner before arriving.';
const medium='This description provides the visitors with information about the available services and explains how to prepare before making an appointment with the owner.';
const page=(...sections)=>'<main>'+sections.join('')+'</main>';
test('the actual content selects balanced, dominant-left, dominant-right and triptych rows without changing DOM order or text',()=>{
 for(const [parts,kind,columns] of [[[long,short],'lead',[8,4]],[[short,long],'reverse',[4,8]],[[medium,medium],'balanced',[6,6]],[[short,short,short],'trio',[4,4,4]]]){
  const original=page(...parts.map((p,i)=>section(i,p))),r=planDynamicPage(original);
  assert.deepEqual(r.groups,[{kind,sections:parts.map((_,i)=>i),columns}]);assert.equal(clearDynamicLayout(r.html),original);
 }
});
test('functional panels, manual columns, nested markup, nonadjacent sections and very long text are never paired',()=>{
 const form=section(1,short,' data-xs-feature="contact"').replace('</section>','<form><input required><button>Send</button></form></section>');
 const manual=section(1,short,' class="xs-flex-stack"');
 const custom=section(1,short,' class="xs-ve-layout-one"');
 const canonical=section(1,short,' id="xs-business-intent-1-services" class="xs-business-intent xs-journey xs-journey-action"');
 const nested=section(1,short).replace('</section>',section(10,short)+'</section>');
 for(const middle of [form,manual,custom,canonical,nested,section(1,'text '.repeat(110)),section(1,short,' class="xs-library-gallery"')]){
  const original=page(section(0,short),middle,section(2,short));assert.deepEqual(planDynamicPage(original),{html:original,groups:[]},middle);
 }
 const separated=page(section(0,short),'<div class="xs-search"><input type="search"></div>',section(1,short));assert.deepEqual(planDynamicPage(separated),{html:separated,groups:[]});
});
test('explicit global layout and later style edits remain authoritative',async()=>{
 const input=layoutCases[0],r=await generateFromPrompt(input,layoutTransport);assert(r.visualIntelligence.dynamicLayoutGroups.length);
 for(const [i,layout] of ['LAYOUT: stack','KOMPOZIMI: një kolonë','MISE EN PAGE: une colonne'].entries()){
  const c=layoutCases[i],first=c.prompt.indexOf('\n');const locked=await generateFromPrompt({...c,prompt:c.prompt.slice(0,first)+'\n'+layout+c.prompt.slice(first)},layoutTransport);
  assert.equal(locked.status,'draft');assert.equal(locked.visualIntelligence.dynamicLayoutGroups.length,0);assert.doesNotMatch(locked.result.project.files['index.html'],/xs-flow-/);
 }
 const files=structuredClone(r.result.project.files),oldContent=clearDynamicLayout(files['index.html']);applyAssistantEdit(files,{kind:'style',style:'composition-minimal'});assert.doesNotMatch(files['index.html'],/xs-flow-/);assert(oldContent.includes('Museum of local history'));assert(files['index.html'].includes('Museum of local history'));
});
test('multilingual multi-page generation uses actual layout groups while preserving V6 server contracts and publication source',async()=>{
 const types=new Set();
 for(const input of layoutCases){
  const r=await generateFromPrompt(input,layoutTransport);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(r.result.project.validation.valid);
  const files=r.result.project.files,groups=r.visualIntelligence.dynamicLayoutGroups;assert(groups.length>=2,input.name);for(const g of groups)types.add(g.kind);
  assert.equal(Object.keys(files).filter(p=>p.endsWith('.html')).length,3);assert.equal(r.publicationAuthorized,false);
  const source=collectionSourceState(files);assert(source.ok);assert.equal(source.records.length,1);const {path}=source.records[0];assert.match(files[path],/data-xs-collection/);assert.doesNotMatch(files[path].match(/<section\b[^>]*data-xs-collection[^>]*>/)[0],/xs-flow-/);
  const qa=await runCollectionQA({files,projectId:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',sourceRevision:1,createRuntime:createPersistentRuntime});assert.equal(qa.status,'passed',input.name);
  assert(websiteFeatures(files).booking);for(const path of Object.keys(files).filter(p=>p.endsWith('.html')))assert(inspectPublicationSource(files,path).ok);
 }
 assert.deepEqual([...types].sort(),['balanced','lead','reverse','trio']);
});
