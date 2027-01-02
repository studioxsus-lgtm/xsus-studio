import {test} from 'node:test';
import assert from 'node:assert/strict';
import {inferFirstDraftPlan} from '../first-draft-plan.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {completionCases,completionTransport} from './fixtures/page-completion-fixtures.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {inspectPublicationSource} from '../publication.mjs';
const main=html=>html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1]??'';
const seed={colorSeed:'first-draft',imageSeed:'first-draft',typographySeed:'first-draft',brandSeed:'first-draft',animationSeed:'first-draft',depthSeed:'first-draft',componentSeed:'first-draft'};
const named={en:'named',sq:'me emrin',fr:'nommé'};
const noPay={en:'No online payments.',sq:'Pa pagesa online.',fr:'Sans paiements en ligne.'};
const architecture=[['en','Create a website for an architecture studio','NOVA ARCHITECTS'],['sq','Krijo një website për një studio arkitekture','NOVA ARCHITECTS'],['fr','Créez un site pour un cabinet d’architecture','NOVA ARCHITECTS']];
const cases=[...completionCases.map(c=>[c.language,c.prompt.split('\n')[0].replace(/\.$/,''),c.name]),...architecture];
for(const [language,opening,name] of cases)test('short business prompt builds complete initial site '+language+' '+name,async()=>{
 const prompt=`${opening} ${named[language]} "${name}".\n${noPay[language]}`;
 const inferred=inferFirstDraftPlan(prompt,language);assert(inferred,prompt);
 const pipeline=completionTransport();let reviewedPrompt;
 const r=await generateFromPrompt({name:'New website',prompt,language,...seed},{...pipeline,interpret:async request=>{reviewedPrompt=request.prompt;return pipeline.interpret(request)}});
 assert.equal(reviewedPrompt,prompt);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(!r.publicationAuthorized);
 const files=r.result.project.files,paths=Object.keys(files).filter(p=>p.endsWith('.html'));
 assert.equal(paths.length,inferred.flex.entries.length);assert(paths.length>=4);assert.match(files['index.html'],new RegExp('<title>'+name+'</title>'));
 for(const path of paths){const body=main(files[path]);assert.match(body,/<p>[^<]{40,}<\/p>/,path);assert((body.match(/<h3\b/g)??[]).length>=3,path);assert(inspectPublicationSource(files,path).ok,path);assert.doesNotMatch(body,/lorem ipsum|New website|Website i ri|data-order|name="cardNumber"/i);}
 assert.equal(websiteFeatures(files).contact,true);
 assert.equal(websiteFeatures(files).booking,inferred.flex.entries.some(e=>e.role==='booking'));
 assert.equal(websiteFeatures(files).catalog,inferred.flex.entries.some(e=>e.role==='catalog'));
 const intros=paths.map(path=>main(files[path]).match(/<p>([^<]+)<\/p>/)?.[1]);assert.equal(new Set(intros).size,intros.length);
});
test('short-brief inference does not change authored routes, constraints, mixed sectors or advanced prompts',async()=>{
 const start='Create a website for a hotel named "AURELIA".';
 for(const prompt of [start+'\nPages: Home, Rooms, Contact.',start+'\nNo bookings.',start+'\nAdd a calculator.',start+'\nImages: none',start+'\nText: "My content"','Create a single page website for a hotel named "AURELIA".','Krijo një faqe të vetme për hotel me emrin "AURELIA".','Create a website for a hotel and an online store named "AURELIA".','Create a website for an unknown business named "AURELIA".','Create a website for a hotel named "AURELIA".\nProject name: OTHER'])assert.equal(inferFirstDraftPlan(prompt,'en'),null,prompt);
 const explicit=await generateFromPrompt({prompt:start+'\nPages: Home, Rooms, Contact.',name:'AURELIA',language:'en',...seed},completionTransport());assert.equal(explicit.status,'draft');assert.deepEqual(Object.keys(explicit.result.project.files).filter(p=>p.endsWith('.html')).sort(),['contact.html','index.html','rooms.html']);assert.equal(websiteFeatures(explicit.result.project.files).booking,false);
 const refusal=await generateFromPrompt({prompt:start,name:'AURELIA',language:'en',...seed},{...completionTransport(),interpret:async()=>({contractVersion:'1.0.0',status:'clarification_required',questions:['Clarification needed']})});assert.equal(refusal.status,'clarification_required');
});
test('specific starter sections are clearly examples and not business records',async()=>{
 const prompt='Krijo një website për një studio arkitekture me emrin "NOVA QA".';
 const r=await generateFromPrompt({prompt,name:'Website i ri',language:'sq',...seed},completionTransport());assert.equal(r.status,'draft');
 const files=r.result.project.files;
 assert.match(main(files['sherbimet.html']),/Modele për t’u diskutuar me biznesin/);
 for(const title of ['Konsultimi i projektimit','Koncepti arkitektonik','Dizajni i brendshëm'])assert(main(files['sherbimet.html']).includes(title));
 assert.match(main(files['projektet.html']),/Koncept banimi/);
 assert.doesNotMatch(main(files['projektet.html']),/€|data-xs-order/);
 assert.equal(websiteFeatures(files).catalog,false);
});
test('project name declaration supports delegated page planning; explicit user restrictions always win',()=>{
 assert.equal(inferFirstDraftPlan('Create a website for a hotel.\nProject name: AURELIA\nNo online payments.','en')?.name,'AURELIA');
 for(const [language,prompt] of [['sq','Krijo një website me tri faqe për hotel me emrin "AURELIA".'],['fr','Créez un site statique pour un hôtel nommé "AURELIA".'],['en','Create a website for a hotel named "AURELIA" with specific rates.'],['en','Create an informational website for a restaurant named "EMBER".']])assert.equal(inferFirstDraftPlan(prompt,language),null,prompt);
});
