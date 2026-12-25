import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {componentState} from '../component-synthesis.mjs';
import {prepareFunctionalComponentEdits} from '../functional-component-edits.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {compareFunctionalImpact} from '../functional-impact.mjs';
import {createInteractiveBehaviorPlan} from '../filter-behavior.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
const transport={interpret:async request=>({contractVersion:'1.0.0',status:'ready',prompt:request.prompt}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'QA'}]}]}})};
const prompt='Create a museum website with three pages: Home, Visits, Contact. No online payments.\nAdd a step-by-step guide "Plan" on page "Home": "Group" with options "Family", "School"; "Time" with options "Morning", "Evening".\nAdd a step-by-step guide "Plan" on page "Visits": "Group" with options "Family", "School"; "Time" with options "Morning", "Evening".';
const input={prompt,name:'QA Wizard editor',language:'en'};
const generate=async(input)=>{const r=await generateFromPrompt(input,transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));return r.result.project.files};
const fixture=()=>generate(input);
const edit=(files,prompt,language='en',focus)=>createCoreRegeneration({transport,name:'QA Wizard editor',language})({files,prompt,executionAllowed:false,revision:1,focus});
const steps=(files,path='index.html')=>componentState(files,path).blocks.find(b=>b.kind==='wizard').steps;
const cases={
 en:'On pages "Home" and "Visits", add option "Friends" to step "Group" in guide "Plan"; On pages "Home" and "Visits", change option "Evening" to "Afternoon" in step "Time" in guide "Plan"; Make pages "Home" and "Visits" more elegant. Do not change anything else.',
 sq:'Në faqet "Home" dhe "Visits", shto opsionin "Friends" në hapin "Group" në udhëzuesin "Plan"; Në faqet "Home" dhe "Visits", ndrysho opsionin "Evening" në "Afternoon" në hapin "Time" në udhëzuesin "Plan"; Bëji faqet "Home" dhe "Visits" më elegante. Mos ndrysho asgjë tjetër.',
 fr:'Sur les pages "Home" et "Visits", ajoutez l’option "Friends" à l’étape "Group" dans assistant "Plan"; Sur les pages "Home" et "Visits", modifiez l’option "Evening" en "Afternoon" dans l’étape "Time" dans assistant "Plan"; Rendez les pages "Home" et "Visits" plus élégantes. Ne modifiez rien d’autre.'
};
for(const [lang,p] of Object.entries(cases))test('atomic synchronized wizard edits + design across two pages '+lang,async()=>{
 const original=await fixture(),before=structuredClone(original),r=await edit(original,p,lang);
 assert.deepEqual(r.coordinatedEdit.changedPages,['index.html','visits.html']);assert.deepEqual(r.coordinatedEdit.preservedPages,['contact.html']);assert.deepEqual(r.coordinatedEdit.sharedPaths,['design.css']);
 assert.deepEqual(r.operations.map(o=>o.kind),['component-wizard-option-add','component-wizard-option-add','component-wizard-option-rename','component-wizard-option-rename','page-style','page-style']);
 for(const path of r.coordinatedEdit.changedPages){assert.deepEqual(steps(r.files,path),[{label:'Group',options:['Family','School','Friends']},{label:'Time',options:['Morning','Afternoon']}]);assert.equal(createInteractiveBehaviorPlan(r.files,path).summary.caseCount,4)}
 assert.equal(r.files['contact.html'],original['contact.html']);assert.equal(r.files['xs-wizard.js'],original['xs-wizard.js']);assert.deepEqual(original,before);assert.equal(compareFunctionalImpact(original,r.files).changedCount,2);
});
test('all seven operations retain exact component IDs and saved focus',async()=>{
 const original=await fixture();
 const p=await edit(original,'Add option "Friends" to step "Group" in guide "Plan" on page "Home"; Remove option "School" from step "Group" in this guide; Change option "Evening" to "Afternoon" in step "Time" in this guide; Add step "Transport" with options "Walk", "Bus" in this guide; Move step "Transport" before step "Time" in this guide; Rename step "Time" to "Period" in this guide; Remove step "Group" from this guide.');
 assert.deepEqual(steps(p.files),[{label:'Transport',options:['Walk','Bus']},{label:'Period',options:['Morning','Afternoon']}]);
 assert.deepEqual(p.focus,{kind:'wizard',path:'index.html',name:'Plan'});assert.equal(p.operations.length,7);
 assert.equal(componentState(original,'index.html').blocks[0].id,componentState(p.files,'index.html').blocks[0].id);
 for(const path of Object.keys(original).filter(p=>p!=='index.html'))assert.equal(p.files[path],original[path],path);
 const follow=await edit(p.files,'Change option "Bus" to "Train" in step "Transport" in this guide','en',p.focus);assert.equal(steps(follow.files)[0].options[1],'Train');
});
test('ambiguous targets, duplicates, invalid step counts, conflicting group edits and unsupported content fail without changes',async()=>{
 const f=await fixture(),before=structuredClone(f);
 for(const p of [
 'Add option "Friends" to step "Group" in guide "Plan"',
 'Remove option "Family" from step "Group" in guide "Plan" on page "Home"',
 'Add option "family" to step "Group" in guide "Plan" on page "Home"',
 'Add option "<script>" to step "Group" in guide "Plan" on page "Home"',
 'Remove step "Time" from guide "Plan" on page "Home"',
 'Move step "Time" before step "Time" in guide "Plan" on page "Home"',
 'On pages "Home" and "Contact", add option "Friends" to step "Group" in guide "Plan"',
 'On pages "Home" and "Visits", add option "Friends" to step "Group" in guide "Plan"; Remove step "Time" from guide "Plan" on page "Visits"',
 'Add option "Friends" to step "Group" in this guide'
 ]){await assert.rejects(edit(f,p),/Clarification required/,p);assert.deepEqual(f,before)}
});
const restaurant='Krijo website për restorant në shqip.\nSEKSIONET:\n1. Kreu\n2. Menuja\n3. Rezervimet\n4. Kontakt\nIMPORTANT:\nPa pagesa online.\nShto një udhëzues me hapa "Planifiko vizitën" në faqen "Kreu": "Numri i personave" me opsionet "2", "4"; "Artikulli" me opsionet "Pica", "Sallatë"; "Sasia" me opsionet "1", "2".';
test('linked business fields keep recognized semantic roles and valid quantities',async()=>{
 const f=await generate({prompt:restaurant,name:'QA',language:'sq'});
 const r=await edit(f,'Ndrysho opsionin "2" në "3" në hapin "Sasia" në udhëzuesin "Planifiko vizitën"; Riemërto hapin "Numri i personave" në "Persona" në këtë udhëzues; Zhvendos hapin "Sasia" para hapit "Artikulli" në këtë udhëzues','sq');
 assert.deepEqual(steps(r.files),[{label:'Persona',options:['2','4']},{label:'Sasia',options:['1','3']},{label:'Artikulli',options:['Pica','Sallatë']}]);
 for(const p of [
 'Riemërto hapin "Numri i personave" në "Koha" në udhëzuesin "Planifiko vizitën"',
 'Hiq hapin "Artikulli" nga udhëzuesi "Planifiko vizitën"',
 'Shto opsionin "101" në hapin "Sasia" në udhëzuesin "Planifiko vizitën"',
 'Shto hapin "Persona" me opsionet "1", "2" në udhëzuesin "Planifiko vizitën"'
 ])await assert.rejects(edit(f,p,'sq'),/Clarification required/,p);
});
test('persistent runtime replays request, rejects forged operations and unapproved source, saves and reloads exact multi-page result',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-guide-edit-'));let forged='';
 const config={directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:async r=>{
  const result=await createCoreRegeneration({transport,name:r.name,language:r.language})({...r,revision:r.expectedRevision});
  if(forged==='extra')result.files['contact.html']=result.files['contact.html'].replace('</main>','<p>Not authorized</p></main>');
  if(forged==='wrongmode')result.mode='replacement-draft';
  if(forged==='wronglabels')result.operations=[{kind:'text',path:'index.html'}];
  return result
 }};
 const runtime=await createPersistentRuntime(config);t.after(async()=>{await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',input),id=created.job.id;const f=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,f,0);
 const req={...input,files:f,prompt:cases.sq,language:'sq',executionAllowed:false,expectedRevision:1,verifyProposal:true};
 forged='extra';await assert.rejects(runtime.proposeVersion('owner',id,req),/Invalid coordinated edit proposal/);assert.equal((await runtime.listVersions('owner',id)).revision,1);
 const single={...req,prompt:'Add option "Friends" to step "Group" in guide "Plan" on page "Home"',language:'en'};
 for(const mode of ['wrongmode','wronglabels']){forged=mode;await assert.rejects(runtime.proposeVersion('owner',id,single),/Invalid component edit proposal/)}
 forged='';const p=await runtime.proposeVersion('owner',id,req);assert.equal(p.functionalImpact.changedCount,2);assert.equal(p.functionalImpact.unchangedDefinitionCount,0);
 await assert.rejects(runtime.saveVersion('owner',id,p.files,1,p.proposalId),/verification|receipt|quality/i);
 const qa=await runtime.previewProposalQuality('owner',id,{proposalId:p.proposalId,sourceRevision:1,files:p.files,paths:p.qualityVerification.pages});assert.equal(qa.pages.length,3);
 await runtime.saveVersion('owner',id,p.files,1,p.proposalId,qa.qualityReceipt);const saved=await runtime.getVersion('owner',id,2);assert.deepEqual(saved.files,p.files);assert.equal(saved.memory.lastChange.operations.length,6);
 const restarted=await createPersistentRuntime(config);assert.deepEqual((await restarted.getVersion('owner',id,2)).files,p.files);
});
