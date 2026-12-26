import test from 'node:test';
import assert from 'node:assert/strict';
import {chooseDiverseAxes} from '../design-diversity.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {analyzeVisualBusiness,compareVisualStructure,visualStructureSignature} from '../visual-intelligence.mjs';
import {resolveCreativeDirection} from '../creative-direction.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {runCollectionQA} from '../collection-qa.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {validateProject} from '../quality.mjs';
import {analyzeWebsiteIntent} from '../requirements-intent.mjs';
import {visualCases,visualTransport,translatedBriefs} from './fixtures/v7-visual-intelligence-fixtures.mjs';

test('visual analysis uses multilingual positioning evidence, ignores quoted copy, respects conflict and negative scope',()=>{
 for(const c of visualCases)assert.equal(analyzeVisualBusiness(c.brief).positioning,c.positioning,c.brief);
 for(const p of translatedBriefs)assert.equal(analyzeVisualBusiness(p).positioning,'family-dining');
 const ambiguous='A fine dining restaurant and a family restaurant';
 assert.equal(analyzeVisualBusiness(ambiguous).confidence,'ambiguous');
 assert.equal(resolveCreativeDirection(ambiguous),null);
 assert.equal(resolveCreativeDirection('Create a site; not a fine dining restaurant'),null);
 assert.equal(analyzeVisualBusiness('Create a website.\nWEBSITE SECTIONS:\n1. Hero\n- Text: a quick-service restaurant').positioning,null);
 assert.equal(analyzeVisualBusiness('Create a website for a museum.\nPROJECT NAME: Neighborhood Bistro').sector,'museum');
 assert.equal(analyzeVisualBusiness('Create a website for a generic restaurant').positioning,'restaurant-general');
});
test('explicit colors, typography, layout, style and graphical exclusions remain superior to inferred defaults',()=>{
 const d=resolveCreativeDirection('Create a website for a restaurant with service au comptoir.\nHERO LAYOUT: image à gauche\nTYPOGRAPHY: monospace\nCOLORS: #223344 #ffffff\nNo decorative graphics.',{layout:'split'});
 assert.equal(d.id,'quick-service');assert.equal(d.hero,'split-left');assert.equal(d.type,'mono');assert.equal(d.palette,null);assert.equal(d.cards,'inherit');assert.equal(d.motif,'none');
 const s=resolveCreativeDirection('Create a neighborhood bistro.\nDESIGN STYLE: minimal');assert.equal(s.hero,'compact');assert.equal(s.type,'sans');
});
test('12 real generated restaurant projects use relevant presentation and preserve V6 backend rules',async()=>{
 const outputs=[],history=[];
 for(const c of visualCases){
  const r=await generateFromPrompt({...c,selectVisualVariant:(_,base)=>{const axes=chooseDiverseAxes(base,{seed:c.name,history});history.push(axes);return axes}},visualTransport);
  assert.equal(r.status,'draft',JSON.stringify(r.questions));assert.equal(r.visualIntelligence.appliedDirection,c.positioning,c.name);
  const files=r.result.project.files;
  assert(validateProject(files).valid);assert.equal(Object.keys(files).filter(p=>p.endsWith('.html')).length,3);
  assert(files['index.html'].includes('xs-creative-identity-'+c.positioning));
  const source=collectionSourceState(files);assert(source.ok);assert.equal(source.records.length,1);const schema=source.records[0].schema;
  assert.equal(schema.access,'requests');assert(schema.constraints.length);assert(analyzeWebsiteIntent(c.prompt,c.language).excluded.includes('payments'));assert.equal(r.publicationAuthorized,false);
  const proof=await runCollectionQA({files,projectId:'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',sourceRevision:1,createRuntime:createPersistentRuntime});assert.equal(proof.status,'passed',c.name+': '+JSON.stringify(proof.tests.filter(t=>t.status==='failed'||t.status==='inconclusive')));
  outputs.push({files,c,proof});
 }
 const groups=new Map();for(const o of outputs){const set=groups.get(o.c.positioning)??new Set();set.add(JSON.stringify(visualStructureSignature(o.files).axes));groups.set(o.c.positioning,set)}
 assert.equal(groups.size,4);assert.deepEqual([...groups.values()].map(s=>s.size),[3,3,3,3]);
 assert.equal(new Set(outputs.map(o=>JSON.stringify(visualStructureSignature(o.files).axes))).size,12);
 for(let i=0;i<outputs.length;i++)for(let j=i+1;j<outputs.length;j++)assert(!compareVisualStructure(outputs[i].files,outputs[j].files).close,outputs[i].c.name+' / '+outputs[j].c.name);
 const original=outputs[0].files,recolor={...original,'design.css':original['design.css'].replace(/--bg:#[a-f0-9]{6}/i,'--bg:#000000')};assert.notEqual(recolor['design.css'],original['design.css']);assert(compareVisualStructure(original,recolor).close);
});
