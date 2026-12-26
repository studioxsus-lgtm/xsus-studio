import test from 'node:test';import assert from 'node:assert/strict';
import {compareDesignRepair} from '../design-repair-verification.mjs';
import {generateFromPrompt} from '../intelligence.mjs';import {prepareVisualRepair,parseVisualRepair,designRepairCss} from '../visual-repair.mjs';import {inheritDesignForPage} from '../design-memory.mjs';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
const d={version:1,readingChecked:8,smallText:0,lineHeightChecked:8,tightLineHeight:0,measureChecked:4,wideLines:0,headingChecked:1,weakHeading:1,layoutPairs:3,overlapPairs:0,truncated:false};
const v={version:1,contrastChecked:4,contrastIssues:0,contrastUncertain:6,clippedText:0,targetsChecked:4,smallTargets:0,navigationChecks:1,navigationFailures:0,truncated:false};
const ev=(width,after=false,x={})=>({ready:true,width,scrollWidth:width,errors:0,images:1,brokenImages:0,pendingImages:0,fields:1,unlabelledFields:0,controls:4,smallControls:0,mainCount:1,headingCount:1,visual:after?{...v,contrastChecked:9,contrastUncertain:1}:v,design:after?{...d,weakHeading:0}:d,...x});
const behavior={version:1,calculators:1,caseCount:4,passed:4,failed:0,sourceProblems:0,inconclusive:0};
const result=()=>({status:'complete',total:3,rows:[['mobile',390],['tablet',768],['desktop',1280]].map(([device,width])=>({path:'index.html',width,device,status:'passed',evidence:ev(width,true),behavior,baseline:{status:'passed',evidence:ev(width),behavior}}))});
const targets=[{path:'index.html',kinds:['heading','contrast']}];
test('paired real measurement contract admits improvement and records before/after, not fabricated target success',()=>{
 const r=compareDesignRepair(result(),targets);assert(r.verified&&r.after>r.before&&r.targetMet);assert.equal(r.improvedViews,3);assert.equal(r.regressedViews,0);assert.deepEqual(r.findings.map(x=>[x.kind,x.before,x.after]),[['heading',3,0],['contrast',18,3]]);
});
test('no change, new defect, lost controls, missing baseline or missed requested issue must block approval',()=>{
 const a=result();a.rows.forEach(x=>x.evidence=x.baseline.evidence);assert.equal(compareDesignRepair(a,targets).verified,false);
 const b=result();b.rows[0].evidence={...b.rows[0].evidence,visual:{...b.rows[0].evidence.visual,clippedText:1}};assert.equal(compareDesignRepair(b,targets).verified,false);
 const c=result();c.rows[1].evidence={...c.rows[1].evidence,controls:3};assert.equal(compareDesignRepair(c,targets).verified,false);
 const q=result();delete q.rows[0].baseline;assert.equal(compareDesignRepair(q,targets),null);
 const u=result();u.rows.forEach(x=>x.evidence={...x.evidence,design:{...x.evidence.design,weakHeading:1}});assert.equal(compareDesignRepair(u,targets).verified,false);
 const f=result();f.rows[1].behavior={...behavior,passed:3,failed:1};assert.equal(compareDesignRepair(f,targets).verified,false);
});
test('new multilingual exact repair changes only intended page body marker and canonical CSS, never content or palette',async()=>{
 for(const [i,cmd] of ['Improve design quality on page "index.html": heading, contrast.','Përmirëso cilësinë e dizajnit në faqen "index.html": titulli, kontrast.','Améliorez la qualité du design sur la page "index.html": titre, contraste.'].entries()){
  const c=visualCases[i],draft=await generateFromPrompt(c,visualTransport),original=draft.result.project.files;
  const r=prepareVisualRepair(original,cmd,c.language);assert.equal(r.visualRepair.version,2);assert.deepEqual(r.visualRepair.targets,[{path:'index.html',kinds:['heading','contrast']}]);assert.equal(r.files['design.css'],original['design.css']+designRepairCss);
  const strip=x=>x.replace(/<body\b[^>]*>/i,t=>t.replace(/\sclass="[^"]*"/i,''));assert.equal(strip(r.files['index.html']),strip(original['index.html']));for(const p of Object.keys(original))if(p!=='index.html'&&p!=='design.css')assert.equal(r.files[p],original[p]);
  assert(!inheritDesignForPage(r.files,r.files['index.html']).classes.some(k=>k.startsWith('xs-vrepair-')));
  assert.throws(()=>prepareVisualRepair(r.files,cmd,c.language),/No changes/);
 }
 assert.throws(()=>parseVisualRepair('Improve design quality on page "Home": delete-photo','en'));
});
test('contrast repair refuses custom image background source and preserves legacy recipe contract',async()=>{
 const original=(await generateFromPrompt(visualCases[0],visualTransport)).result.project.files;
 assert.throws(()=>prepareVisualRepair({...original,'design.css':original['design.css']+'main{background-image:url(image.png)}'},'Improve design quality on page "index.html": contrast.'));
 const legacy=prepareVisualRepair(original,'Repair visual issues on page "index.html": overflow.');
 assert.equal(legacy.visualRepair.version,1);assert(!legacy.files['design.css'].includes('XSUS measured design repair v2'));
});
