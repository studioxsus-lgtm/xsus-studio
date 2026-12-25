import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {generateFromPrompt} from '../intelligence.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {createInteractiveBehaviorPlan} from '../filter-behavior.mjs';
import {recognizeCreativeBusiness} from '../creative-content.mjs';
import {resolveCreativeDirection} from '../creative-direction.mjs';
import {publicationQualityCss} from '../publication-quality.mjs';

const matrix=JSON.parse(readFileSync(new URL('./fixtures/creative-phase6-matrix.json',import.meta.url)));
const transport={interpret:async request=>({contractVersion:'1.0.0',status:'ready',prompt:request.prompt}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
const headings={'Studio arkitekture':'Les espaces commencent par une idée','Palestër':'Find your training rhythm','Fotografi':'Kujtime që marrin formë'};
for(const entry of matrix)test('creative category '+entry.category,async()=>{
 const r=await generateFromPrompt({name:entry.name,prompt:entry.prompt,language:entry.lang},transport);
 assert.equal(r.status,'draft');assert.equal(r.publicationAuthorized,false);
 const files=r.result.project.files,paths=Object.keys(files).filter(p=>p.endsWith('.html'));
 assert.equal(paths.length,entry.pages);
 if(entry.identity)assert.equal(r.result.plan.design.creativeDirection.id,entry.identity);
 if(headings[entry.category])assert(files['index.html'].includes(headings[entry.category]));
 if(entry.category==='Hotel'){assert.equal(r.result.plan.design.creativeDirection.hero,'panorama');assert.equal(r.result.plan.design.creativeDirection.motif,'waves');}
 for(const path of paths)assert(inspectPublicationSource(files,path).ok,path);
 const plans=paths.map(path=>createInteractiveBehaviorPlan(files,path));
 assert.equal(plans.reduce((sum,p)=>sum+p.summary.caseCount,0),entry.category==='Muze'?7:4);assert(plans.every(p=>p.summary.sourceProblems===0&&p.summary.inconclusive===0));
});
test('new sector recognition stays bounded and distinguishes seaside hotel from fine dining',()=>{
 for(const [prompt,id] of [['Créez un site pour un studio d’architecture.','architecture'],['Krijo website për studio fotografike.','photography'],['Create a website for a fitness studio.','fitness']])assert.equal(recognizeCreativeBusiness(prompt)?.id,id);
 assert.equal(recognizeCreativeBusiness('Create a website for a fitness studio or a photography studio.'),null);
 assert.equal(recognizeCreativeBusiness('Create a website for a restaurant. Present a fitness studio.'),null);
 assert.notEqual(resolveCreativeDirection(matrix[0].prompt).hero,resolveCreativeDirection(matrix[2].prompt).hero);
});
test('navigation target CSS matches the tablet audit threshold',()=>{
 assert.match(publicationQualityCss,/min-width:24px;min-height:24px/);
 assert.match(publicationQualityCss,/@media\(max-width:768px\)/);
 assert.match(publicationQualityCss,/min-width:44px!important;min-height:44px!important/);
});
