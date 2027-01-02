import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {inferFirstDraftPlan} from '../first-draft-plan.mjs';
import {applyFirstDraftVisual} from '../first-draft-visual.mjs';
import {resolveImageIntelligence,stockImagePlan,stockImageInfo} from '../image-intelligence.mjs';
import {completionTransport} from './fixtures/page-completion-fixtures.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {inspectPublicationSource} from '../publication.mjs';
const cases=[
 ['fitness-studio','dynamic','PULSE',['fitness studio','palestër','salle de sport']],
 ['photography-studio','gallery','LUMEN',['photography studio','studio fotografike','studio photographique']],
 ['fashion-boutique','lookbook','ATELIER',['clothing shop','dyqan veshjesh','boutique de vêtements']],
 ['electronics-showroom','technical','NOVA TECH',['electronics shop','dyqan elektronikash','magasin électronique']]
];
const opts={imageSeed:'visual-step-2',colorSeed:'visual-step-2',brandSeed:'visual-step-2',typographySeed:'visual-step-2',componentSeed:'visual-step-2',depthSeed:'visual-step-2',animationSeed:'visual-step-2'};
const open={en:(sector,name)=>`Create a website for a ${sector} named "${name}".`,sq:(sector,name)=>`Krijo një website për një ${sector} me emrin "${name}".`,fr:(sector,name)=>`Créez un site pour un ${sector} nommé "${name}".`};
export const visualCases=cases.flatMap(([asset,mode,name,industries])=>['en','sq','fr'].map((language,i)=>({language,prompt:open[language](industries[i],name),asset,mode,name})));
for(const c of visualCases)test('first draft distinct sector composition '+c.asset+' '+c.language,async()=>{
 const plan=inferFirstDraftPlan(c.prompt,c.language);assert(plan,c.prompt);
 const r=await generateFromPrompt({name:c.name,prompt:c.prompt,language:c.language,...opts},completionTransport());assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(!r.publicationAuthorized);
 const vi=r.visualIntelligence,files=r.result.project.files;
 assert.equal(vi.imageIntelligence.id,c.asset);assert(vi.imageIntelligence.applied);assert(!vi.depthIntelligence.applied);
 assert.equal(vi.firstDraftVisual.mode,c.mode);assert(vi.firstDraftVisual.applied);
 const html=files['index.html'];assert(html.includes(stockImagePlan(c.asset,c.language).alt));assert(html.includes(stockImagePlan(c.asset,c.language).caption));assert(html.includes('xs-first-draft-visual-'+c.mode));
 assert.match(files['design.css'],new RegExp('XSUS first draft sector composition: '+c.mode));
 const paths=Object.keys(files).filter(p=>p.endsWith('.html'));assert.equal(paths.length,plan.flex.entries.length);
 for(const path of paths){assert(inspectPublicationSource(files,path).ok);assert(files[path].includes('xs-first-draft-visual-'+c.mode));}
 assert.equal(websiteFeatures(files).contact,true);assert.equal(websiteFeatures(files).booking,plan.flex.entries.some(e=>e.role==='booking'));assert.equal(websiteFeatures(files).catalog,plan.flex.entries.some(e=>e.role==='catalog'));
 assert(Buffer.byteLength(JSON.stringify({files,expectedRevision:0}))<=248000);
});
test('new stock remains labeled, compatible, and owner-controlled',()=>{
 const o={seed:'step2',language:'en'};
 for(const [id,,name,industries] of cases){const start=open.en(industries[0],name);assert.equal(resolveImageIntelligence(start,o).id,id);assert(stockImageInfo(id,'compact').bytes<stockImageInfo(id).bytes);for(const suffix of ['\nImages: none','\nNo photos.','\nUse our real photos.','\nImages: pizza'])assert.equal(resolveImageIntelligence(start+suffix,o).status,'retain',start+suffix);}
 for(const prompt of ['Create a website for a fitness studio or a photography studio.','Create a website for a fashion boutique and electronics shop.','Create a website for a museum not an electronics shop.','Create a website with title "fitness studio".','Create a website for a pharmacy.'])assert.equal(resolveImageIntelligence(prompt,o).status,'retain',prompt);
});
test('explicit composition and source scope are not overwritten by first-draft styling',async()=>{
 const base='Create a website for a clothing shop named "ATELIER".\nPages: Home, Products, Contact.\nHERO LAYOUT: compact\nImages: none';
 const result=await generateFromPrompt({name:'ATELIER',prompt:base,language:'en',...opts},completionTransport());assert.equal(result.status,'draft');assert(!result.visualIntelligence.firstDraftVisual);assert(!result.result.project.files['index.html'].includes('xs-ai-stock'));assert(!result.result.project.files['design.css'].includes('XSUS first draft sector composition'));
 const source=result.result.project;assert.equal(applyFirstDraftVisual(source,'unknown').project,source);
});
