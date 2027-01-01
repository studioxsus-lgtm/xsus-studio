import test from 'node:test';
import assert from 'node:assert/strict';
import {checkedHitMeasurement,scoreDesignView} from '../design-quality-score.mjs';
import {compareDesignRepair,suggestDesignRepairs} from '../design-repair-verification.mjs';
import {prepareVisualRepair,pointerRepairCss} from '../visual-repair.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
const d={version:1,readingChecked:8,smallText:0,lineHeightChecked:8,tightLineHeight:0,measureChecked:4,wideLines:0,headingChecked:1,weakHeading:0,layoutPairs:3,overlapPairs:0,truncated:false};
const v={version:1,contrastChecked:10,contrastIssues:0,contrastUncertain:0,clippedText:0,targetsChecked:4,smallTargets:0,navigationChecks:1,navigationFailures:0,truncated:false};
const hits=(blocked=0,repairable=blocked)=>({hitChecked:5,hitBlocked:blocked,hitUncertain:3,repairableHits:repairable,hitScanLimited:false});
const ev=(width,hit)=>({ready:true,width,scrollWidth:width,errors:0,images:1,brokenImages:0,pendingImages:0,fields:1,unlabelledFields:0,controls:4,smallControls:0,mainCount:1,headingCount:1,visual:{...v,...hit},design:d});
const targets=[{path:'index.html',kinds:['pointer']}];
function result(){return {status:'complete',total:3,rows:[['mobile',390],['tablet',768],['desktop',1280]].map(([device,width])=>({path:'index.html',width,device,status:'passed',evidence:ev(width,hits()),baseline:{status:'failed',evidence:ev(width,hits(1))}}))}}
test('a blocked control caps the quality score even when all other metrics pass; old receipts stay readable',()=>{
 const bad=scoreDesignView(ev(390,hits(1)));assert.equal(bad.score,69);assert(!bad.targetMet);assert(bad.findings.some(f=>f.code==='blocked_target'));assert.equal(scoreDesignView(ev(390,hits())).score,100);assert.equal(scoreDesignView(ev(390,{})).score,100);
 for(const h of [{hitChecked:4},{...hits(),hitBlocked:6},{...hits(),repairableHits:1},{...hits(),hitUncertain:401}]){assert.equal(checkedHitMeasurement(h),null);assert.equal(scoreDesignView(ev(390,h)),null)}
});
test('paired repair requires actual checked coverage, improvement, no new defects; unsupported occlusion is not auto-repaired',()=>{
 const r=result(),report=compareDesignRepair(r,targets);assert(report.verified&&report.after===100&&report.before===69);assert.deepEqual(suggestDesignRepairs(r.rows.map(x=>({...x,evidence:x.baseline.evidence}))),targets);
 const blocked=result();blocked.rows[0].evidence=ev(390,hits(1,0));assert(!compareDesignRepair(blocked,targets).verified);assert.deepEqual(suggestDesignRepairs(blocked.rows),[]);
 const missing=result();missing.rows[0].evidence=ev(390,{});assert.equal(compareDesignRepair(missing,targets),null);
 const reduced=result();reduced.rows[0].evidence=ev(390,{...hits(),hitChecked:4,hitUncertain:4});assert(!compareDesignRepair(reduced,targets).verified);
});
test('pointer repair is an exact scoped CSS addition for a known immersive image; unsupported pages refused',async()=>{
 const c=visualCases[0],p=c.prompt.split('\nData collection:')[0]+'\nImages: pizza\nInteractive experience: immersive',draft=await generateFromPrompt({...c,prompt:p,imageSeed:'fixed'},visualTransport),files=draft.result.project.files;
 const repair=prepareVisualRepair(files,'Improve design quality on page "Home": pointer.','en');
 assert.equal(repair.files['design.css'],files['design.css']+pointerRepairCss);assert(repair.files['index.html'].includes('xs-vrepair-pointer'));assert.equal(repair.files['menu.html'],files['menu.html']);assert.deepEqual(repair.visualRepair.targets,targets);
 assert.throws(()=>prepareVisualRepair(files,'Improve design quality on page "Menu": pointer.','en'),/Clarification required/);
});
test('V20.5 paired design repair cannot hide a below-fold regression or lose new coverage',()=>{
 const reach={version:1,eligible:2,scanned:2,checked:2,blocked:0,uncertain:0,scopeLimited:false,limited:false};
 const valid=result();for(const row of valid.rows){row.evidence.reachability={...reach};row.baseline.evidence.reachability={...reach}}
 assert(compareDesignRepair(valid,targets).verified);
 const absent=structuredClone(valid);delete absent.rows[0].evidence.reachability;assert(!compareDesignRepair(absent,targets).verified);
 const blocked=structuredClone(valid);blocked.rows[0].evidence.reachability.blocked=1;assert(!compareDesignRepair(blocked,targets).verified);
});
