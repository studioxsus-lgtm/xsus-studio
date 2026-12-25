import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {generateFromPrompt} from '../intelligence.mjs';
import {measureVisualQuality,measureNavigation} from '../visual-quality.mjs';
import {privateLayoutScript,publicationQualityCss} from '../publication-quality.mjs';
import {prepareVisualRepair,parseVisualRepair,visualRepairCss} from '../visual-repair.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {compareFunctionalImpact} from '../functional-impact.mjs';
import {createInteractiveBehaviorPlan} from '../filter-behavior.mjs';
const transport={interpret:async request=>({contractVersion:'1.0.0',status:'ready',prompt:request.prompt}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
const base='Create a website for a bicycle repair workshop. Two pages: Home, Services. No online payments.\nAdd a package selector "Packages" on page Services with options "Basic" with "20 EUR" and "Plus" with "35 EUR".\nAdd a calculator "Estimate" on page Home with fields "Hours" and "Rate", multiply them and show result "Total".';
const original=async()=>{const r=await generateFromPrompt({name:'QA Visual Repair',prompt:base,language:'en'},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));return r.result.project.files};
const strip=s=>s.replace(/<body\b[^>]*>/i,t=>t.replace(/\sclass="[^"]*"/i,''));
const damaged=f=>({...f,'design.css':f['design.css']+'\nbody main{width:1400px!important;max-width:none!important}main h2{height:12px!important;overflow:hidden!important}header details.xs-mobile-nav>summary{display:none!important}'});
test('computed visual measurements distinguish contrast, clipping, and actual label touch area',()=>{
 const background={color:'rgb(17, 17, 17)',backgroundColor:'rgb(255, 255, 255)',backgroundImage:'none',opacity:'1',filter:'none',mixBlendMode:'normal',visibility:'visible',display:'block',fontSize:'16px',fontWeight:'400',overflowX:'visible',overflowY:'visible'};
 const el=(over={},r={width:100,height:30},extra={})=>({style:{...background,...over},parentElement:null,getBoundingClientRect:()=>r,childNodes:[{nodeType:3,textContent:'text'}],clientWidth:100,clientHeight:30,scrollWidth:100,scrollHeight:30,matches:()=>false,...extra});
 const good=el(),bad=el({color:'rgb(230, 230, 230)'}),uncertain=el({backgroundImage:'linear-gradient(red, blue)'}),clip=el({overflowY:'hidden'},undefined,{scrollHeight:60});
 const accessibleHeading=el({position:'absolute',overflowX:'hidden',overflowY:'hidden',clipPath:'inset(50%)',whiteSpace:'nowrap'}, {width:1,height:1},{clientWidth:1,clientHeight:1,scrollWidth:100,scrollHeight:40});
 const label=el({}, {width:120,height:60}),radio=el({}, {width:15,height:15},{matches:()=>true,labels:[label]}),button=el({}, {width:20,height:30});
 const document={documentElement:{clientWidth:390},defaultView:{getComputedStyle:e=>e.style},querySelectorAll:s=>s.startsWith('h1')?[good,bad,uncertain,clip,accessibleHeading]:[radio,button]};
 const v=runInNewContext('('+measureVisualQuality.toString()+')()', {document});
 assert.equal(v.contrastChecked,3);assert.equal(v.contrastIssues,1);assert.equal(v.contrastUncertain,1);assert.equal(v.clippedText,1);assert.equal(v.smallTargets,1);assert.equal(v.smallControls,1);assert.equal(v.targetsChecked,2);
});
test('native navigation toggles twice, restores state, and detects hidden summary',()=>{
 const s={style:{display:'list-item',visibility:'visible'},getBoundingClientRect:()=>({width:100,height:44})},link={style:{display:'block',visibility:'visible'},getBoundingClientRect:()=>({width:100,height:44})};
 const d={open:true,querySelector:q=>q.includes('summary')?s:{querySelectorAll:()=>[link]}};
 let clicks=0;s.click=()=>{d.open=!d.open;clicks++};
 const doc={documentElement:{clientWidth:390},querySelectorAll:()=>[d]};
 const ctx={document:doc,getComputedStyle:e=>e.style};
 let r=runInNewContext('('+measureNavigation.toString()+')()',ctx);assert.equal(r.navigationChecks,1);assert.equal(r.navigationFailures,0);assert(d.open);assert.equal(clicks,2);
 s.style.display='none';r=runInNewContext('('+measureNavigation.toString()+')()',ctx);assert.equal(r.navigationFailures,1);assert(d.open);
 assert.doesNotMatch(visualRepairCss,/overflow\s*:\s*hidden/);assert.match(privateLayoutScript,/contrastIssues/);assert.match(privateLayoutScript,/navigationFailures/);
});
for(const [lang,prompt] of [['en','Repair visual issues on page "Home": overflow, clipping, targets, navigation.'],['sq','Korrigjo problemet vizuale në faqen "Kreu": tejkalim horizontal, tekst i prerë, kontrolle të vogla, navigim.'],['fr','Corrigez les problèmes visuels sur la page "Accueil": débordement horizontal, texte tronqué, cibles tactiles, navigation.']])test('bounded visual fix preserves exact content '+lang,async()=>{
 const f=damaged(await original()),r=prepareVisualRepair(f,prompt,lang);
 assert.deepEqual(r.visualRepair,{version:1,targets:[{path:'index.html',kinds:['overflow','clipping','targets','navigation']}]});assert.equal(r.operations[0].kind,'visual-repair');
 assert.equal(strip(r.files['index.html']),strip(f['index.html']));assert.equal(r.files['services.html'],f['services.html']);assert(r.files['design.css'].startsWith(f['design.css']));assert(r.files['design.css'].includes(visualRepairCss));
 assert.equal(inspectPublicationSource(r.files,'index.html').ok,true);assert.equal(compareFunctionalImpact(f,r.files).changedCount,0);assert.deepEqual(createInteractiveBehaviorPlan(f,'index.html'),createInteractiveBehaviorPlan(r.files,'index.html'));
});
test('unsupported issue, missing page and repeat repair fail rather than guess',async()=>{
 const f=damaged(await original());
 for(const prompt of ['Repair visual issues on page "Home": contrast.','Repair visual issues on page "Home": overflow, delete text.','Repair visual issues on page "Missing": overflow.','Repair visual issues on page "Home": overflow, overflow.'])assert.throws(()=>prepareVisualRepair(f,prompt,'en'),/Clarification required/);
 const r=prepareVisualRepair(f,'Repair visual issues on page "Home": overflow.','en');assert.throws(()=>prepareVisualRepair(r.files,'Repair visual issues on page "Home": overflow.','en'),/No changes/);
 assert.equal(parseVisualRepair('Check and repair website errors','en'),null);
});
test('authenticated proposal exact replay and verification receipt',async t=>{
 const {mkdtemp,rm}=await import('node:fs/promises'),{join}=await import('node:path'),{tmpdir}=await import('node:os');
 const {createPersistentRuntime}=await import('../persistent-runtime.mjs'),{createCoreRegeneration}=await import('../core-regeneration.mjs'),{importArchive}=await import('../archive-import.mjs');
 const directory=await mkdtemp(join(tmpdir(),'xsus-visual-repair-'));let forged=false;
 const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:async input=>{const r=await createCoreRegeneration({transport,name:input.name,language:input.language})({...input,revision:input.expectedRevision});if(forged)r.files['services.html']=r.files['services.html'].replace('</main>','<p>Not authorized</p></main>');return r}});
 t.after(async()=>{await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',{name:'QA Visual Repair',language:'en',prompt:base}),id=created.job.id;const f=damaged(importArchive((await runtime.download('owner',id)).archive).files);await runtime.saveVersion('owner',id,f,0);
 const req={name:'QA Visual Repair',language:'en',files:f,expectedRevision:1,prompt:'Repair visual issues on page "Home": overflow, clipping, navigation.',executionAllowed:false};
 forged=true;await assert.rejects(runtime.proposeVersion('owner',id,req),/Invalid visual repair proposal/);forged=false;
 const r=await runtime.proposeVersion('owner',id,req);assert(r.qualityVerification.required);assert(r.qualityVerification.staticPassed);
 await assert.rejects(runtime.saveVersion('owner',id,r.files,1,r.proposalId),/Proposal verification required/);
 const quality=await runtime.previewProposalQuality('owner',id,{proposalId:r.proposalId,sourceRevision:1,files:r.files,paths:r.qualityVerification.pages});
 assert(quality.qualityReceipt);assert(quality.pages.find(p=>p.path==='index.html').html.includes('xs-vrepair-overflow'));
 await runtime.saveVersion('owner',id,r.files,1,r.proposalId,quality.qualityReceipt);assert.equal((await runtime.listVersions('owner',id)).revision,2);
});

test('multiple affected pages are repaired atomically with independently bounded scopes',async()=>{
 const f=damaged(await original()),r=prepareVisualRepair(f,'Repair visual issues: "index.html": overflow, clipping; "services.html": targets.','en');
 assert.equal(r.operations[0].path,'design.css');assert.equal(r.focus,undefined);
 assert(r.files['index.html'].includes('xs-vrepair-overflow'));assert(!r.files['index.html'].includes('xs-vrepair-targets'));assert(r.files['services.html'].includes('xs-vrepair-targets'));assert(!r.files['services.html'].includes('xs-vrepair-overflow'));
 assert.equal(strip(r.files['index.html']),strip(f['index.html']));assert.equal(strip(r.files['services.html']),strip(f['services.html']));
 assert.throws(()=>prepareVisualRepair(f,'Repair visual issues: "Home": overflow; "index.html": clipping.','en'),/Clarification required/);
});
