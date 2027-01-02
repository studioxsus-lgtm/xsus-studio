import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {inferFirstDraftPlan} from '../first-draft-plan.mjs';
import {suggestProjectIdentity,normalizeProjectIdentity} from '../project-identity.mjs';
import {completionTransport} from './fixtures/page-completion-fixtures.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {inspectPublicationSource} from '../publication.mjs';
const cases=[
 ['sq','Krijo një website për një palestër me emrin PULSE FITNESS.','PULSE FITNESS'],
 ['sq','Krijo një website për një palestër me emrin ‘Pulse Fitness’.','Pulse Fitness'],
 ['sq',"Krijo një website për një palestër me emrin 'PULSE FITNESS'.",'PULSE FITNESS'],
 ['sq','Krijo një website për një palestër me emrin pulse fitness.','pulse fitness'],
 ['sq','Gjenero një web për një palestër me emrin Pulse Fitness','Pulse Fitness'],
 ['sq','Krijo një website për një palestër me emrin PULSE FITNESS. Gjuhë shqip. Pa pagesa online.','PULSE FITNESS'],
 ['sq','Krijo një website për një palestër me emrin "PULSE FITNESS".\nGjuhë shqip.\nPa pagesa online.','PULSE FITNESS'],
 ['en','Create a website for a fitness studio called Pulse Fitness. Language: English. No online payments.','Pulse Fitness'],
 ['fr','Créez un site pour une salle de sport nommée PULSE FITNESS. Langue : français. Sans paiements en ligne.','PULSE FITNESS'],
 ['fr','Créez un site pour une salle de sport appelée « Pulse Fitness ».','Pulse Fitness'],
 ['en','Generate a website for a fitness studio named PULSE FITNESS.','PULSE FITNESS']
];
const defaults={sq:'Website i ri',en:'New website',fr:'Nouveau site'};
const routes={sq:['index.html','kontakt.html','rezervime.html','rreth-nesh.html','sherbimet.html'],en:['about.html','contact.html','index.html','reservations.html','services.html'],fr:['a-propos.html','contact.html','index.html','reservations.html','services.html']};
for(const [language,prompt,name] of cases)test('natural business name and complete fitness website: '+prompt,async()=>{
 assert.equal(inferFirstDraftPlan(prompt,language)?.name,name);assert.equal(suggestProjectIdentity(prompt,language),name);assert.equal(normalizeProjectIdentity(defaults[language],prompt,language),name);
 const r=await generateFromPrompt({name:defaults[language],prompt,language,imageSeed:'name-qa',colorSeed:'name-qa',typographySeed:'name-qa'},completionTransport());assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(!r.publicationAuthorized);
 const files=r.result.project.files;assert.deepEqual(Object.keys(files).filter(p=>p.endsWith('.html')).sort(),routes[language]);assert(files['index.html'].includes('<title>'+name+'</title>'));assert.equal(r.visualIntelligence.imageIntelligence.id,'fitness-studio');assert(r.visualIntelligence.imageIntelligence.applied);assert(r.visualIntelligence.firstDraftVisual.applied);
 assert.deepEqual(websiteFeatures(files),{contact:true,booking:true,catalog:false});for(const path of routes[language])assert(inspectPublicationSource(files,path).ok);
});
test('nameless gym with generic UI title still gets a useful private draft without inventing a brand',async()=>{
 const p='Krijo një website për një palestër.';const r=await generateFromPrompt({name:'Website i ri',language:'sq',prompt:p,imageSeed:'qa'},completionTransport());assert.equal(r.status,'draft');assert.match(r.result.project.files['index.html'],/<title>Palestër<\/title>/);assert.deepEqual(websiteFeatures(r.result.project.files),{contact:true,booking:true,catalog:false});assert.equal(inferFirstDraftPlan(p,'sq',{fallbackName:'My existing project'}),null);
});
test('scope and user choices are protected, no command becomes a brand name',async()=>{
 for(const p of ['Krijo website për një palestër me emrin Pulse Fitness dhe shto rezervime.','Krijo website për një palestër me emrin Pulse Fitness. Mos shto rezervime.','Krijo website për një palestër me emrin PULSE FITNESS. Faqet: Kreu, Kontakt.','Create a landing page for a fitness studio named PULSE.','Create a website for a gym named PULSE and Add Bookings.','Create a website for a gym named PULSE.\nImages: none','Create a website for a gym named PULSE and a restaurant.','Create a website for a restaurant and gym named PULSE.'])assert.equal(inferFirstDraftPlan(p,'sq',{fallbackName:'Website i ri'}),null,p);
 assert.equal(normalizeProjectIdentity('Owner selected name','Create a website for a fitness studio called Pulse Fitness.','en'),'Owner selected name');
 const explicit=await generateFromPrompt({name:'Website i ri',language:'sq',prompt:'Krijo website për një palestër me emrin PULSE FITNESS.\nFaqet: Kreu, Kontakt.',imageSeed:'qa'},completionTransport());assert.equal(explicit.status,'draft');assert.equal(websiteFeatures(explicit.result.project.files).booking,false);assert.deepEqual(Object.keys(explicit.result.project.files).filter(p=>p.endsWith('.html')).sort(),['index.html','kontakt.html']);assert.match(explicit.result.project.files['index.html'],/<title>PULSE FITNESS<\/title>/);
});


test('persistent project identity matches generated name after reload and remains private',async t=>{
 const {createPersistentRuntime}=await import('../persistent-runtime.mjs');
 const {importArchive}=await import('../archive-import.mjs');
 const {mkdtemp,rm}=await import('node:fs/promises'),{tmpdir}=await import('node:os'),{join}=await import('node:path');
 const directory=await mkdtemp(join(tmpdir(),'xsus-natural-identity-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const config={directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,completionTransport())};
 const r=await createPersistentRuntime(config),projects=[];
 for(const [language,prompt,name] of [cases[5],cases[7],cases[8],['sq','Krijo një website për një palestër.','Palestër']]){
  const result=await r.generate('owner',{name:defaults[language],prompt,language});
  assert.equal(result.job.name,name);assert.equal(result.publicationAuthorized,false);assert.equal((await r.get('owner',result.job.id)).name,name);
  const {files}=importArchive((await r.download('owner',result.job.id)).archive);assert(files['index.html'].includes('<title>'+name+'</title>'));await r.saveVersion('owner',result.job.id,files,0);projects.push([result.job.id,name]);
 }
 await r.flushTraffic();const restarted=await createPersistentRuntime(config);
 const listed=await restarted.list('owner');for(const [id,name] of projects){assert.equal(listed.find(job=>job.id===id)?.name,name);assert.equal((await restarted.getPublication('owner',id)).published,false)}await restarted.flushTraffic();
});
