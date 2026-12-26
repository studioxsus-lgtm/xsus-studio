import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {applyResponsiveIntelligence,inspectResponsivePlan,responsiveMarker,responsiveCss} from '../responsive-intelligence.mjs';
import {componentTransport,componentVisualCases} from './fixtures/v7-component-intelligence-fixtures.mjs';
import {componentState} from '../component-synthesis.mjs';
import {createInteractiveBehaviorPlan} from '../filter-behavior.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';import {tmpdir} from 'node:os';
const generate=c=>generateFromPrompt(c,componentTransport);
test('localized generated components retain source and exact functional contracts with responsive CSS',async()=>{
 for(const c of componentVisualCases){
  const result=await generate(c);assert.equal(result.status,'draft');assert(result.visualIntelligence.responsiveIntelligence.applied);
  const p=result.result.project,f=p.files;assert(f['design.css'].includes(responsiveMarker));
  const before={...f,'design.css':f['design.css'].replace('\n'+responsiveCss,'')};
  const applied=applyResponsiveIntelligence({...p,files:before});
  assert(applied.applied);assert.deepEqual(applied.project.files,f);
  for(const path of Object.keys(f).filter(p=>p.endsWith('.html'))){
   assert.deepEqual(componentState(f,path),componentState(before,path));
   assert.deepEqual(createInteractiveBehaviorPlan(f,path),createInteractiveBehaviorPlan(before,path));
   assert(inspectPublicationSource(f,path).ok);
  }
  assert.equal(applyResponsiveIntelligence(p).applied,false);
 }
});
test('actual navigation and table widths are classified by DOM, not business keywords',()=>{
 const plan=inspectResponsivePlan({'index.html':'<nav><a>One</a><a>Two</a></nav><section data-xs-component="table"><table><thead><tr><th>A</th><th>B</th><th>C</th><th>D</th><th>E</th></tr></thead></table></section>','about.html':'<nav><a>One</a></nav><p>table restaurant</p>','design.css':'body{}'});
 assert.equal(plan.pages[0].navigationLinks,2);assert.equal(plan.pages[0].tableColumns,5);
 assert(plan.pages[0].strategies.includes('dense-table-scroll'));assert.deepEqual(plan.pages[0].components,['table']);
 assert.equal(plan.pages[1].tableColumns,0);assert(!plan.pages[1].strategies.includes('dense-table-scroll'));
});
test('source cap and non-draft retain original source; no hiding document overflow',async()=>{
 const r=await generate(componentVisualCases[0]),p=r.result.project;
 const big={...p,files:{...p.files,'design.css':'a'.repeat(249999)}};
 assert.equal(applyResponsiveIntelligence(big).project,big);
 assert.equal(applyResponsiveIntelligence({...p,status:'published'}).applied,false);
 assert(!/overflow-x\s*:\s*hidden/.test(responsiveCss));
 assert(responsiveCss.includes('min-width:44px'));assert(responsiveCss.includes('orientation:landscape'));assert(responsiveCss.includes('nth-child(4)'));
});
test('private saved project survives restart with responsive CSS and backend verification',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v710-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const config={directory,verifyIdentity:async token=>({id:token}),generate:input=>generateFromPrompt(input,componentTransport)};
 const runtime=await createPersistentRuntime(config),g=await runtime.generate('owner',componentVisualCases[0]),id=g.job.id;
 const files=importArchive((await runtime.download('owner',id)).archive).files;assert(files['design.css'].includes(responsiveMarker));
 const opts={sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
 const proof=await runtime.checkPublication('owner',id,opts);assert(proof.ready);assert.equal(proof.backendVerification.status,'passed');
 const preview=await runtime.previewPublication('owner',id,{...opts,path:'index.html'});assert(preview.html.includes('orientation:landscape'));assert.equal(preview.publicAccess,false);assert.equal(preview.submissionsEnabled,false);
 const reopened=await createPersistentRuntime(config);assert.deepEqual(importArchive((await reopened.download('owner',id)).archive).files,files);assert.equal((await reopened.getPublication('owner',id)).published,false);
});
test('private behavior probe accepts a measured local scroll only when both table edges are reachable; clipping fails',async()=>{
 const {browserComponentProbe}=await import('../filter-behavior.mjs');
 const columns=['Category','Price','Access','Availability','Description'],row=['Family','20 EUR','Open','Morning','Guided visit'];
 const cells=values=>values.map(textContent=>({textContent,clientWidth:100,scrollWidth:100}));
 const headers=cells(columns),data=cells(row);
 const table={offsetWidth:560,querySelector:s=>s==='caption'?{textContent:'Tickets'}:null,querySelectorAll:s=>s==='thead th[scope="col"]'?headers:s==='tbody tr'?[{querySelectorAll:()=>data}]:[...headers,...data],getBoundingClientRect:()=>({left:10-box.scrollLeft,right:570-box.scrollLeft})};
 let overflowX='auto',movable=true,position=10;
 const box={clientWidth:350,offsetWidth:350,scrollWidth:580,querySelector:()=>table,getBoundingClientRect:()=>({left:0,right:350}),get scrollLeft(){return position},set scrollLeft(v){if(movable)position=v}};
 const oldDoc=global.document,oldCss=global.getComputedStyle,root={clientWidth:375,scrollWidth:375};
 global.document={documentElement:root,getElementById:()=>({closest:()=>box})};global.getComputedStyle=()=>({overflowX});
 const records=[{kind:'table',id:'xs-component-1',title:'Tickets',columns,rows:[row]}];
 try{
  assert.deepEqual(browserComponentProbe(records),{passed:4,failed:0,measured:4,failures:[]});assert.equal(box.scrollLeft,10);
  overflowX='hidden';assert.deepEqual(browserComponentProbe(records).failures,['table-bounds']);overflowX='auto';
  movable=false;assert.deepEqual(browserComponentProbe(records).failures,['table-bounds']);movable=true;
  root.scrollWidth=600;assert.deepEqual(browserComponentProbe(records).failures,['table-bounds']);root.scrollWidth=375;
  data[0].scrollWidth=140;assert.deepEqual(browserComponentProbe(records).failures,['table-bounds']);data[0].scrollWidth=100;
  table.getBoundingClientRect=()=>({left:10-box.scrollLeft,right:650-box.scrollLeft});assert.deepEqual(browserComponentProbe(records).failures,['table-bounds']);
 }finally{if(oldDoc===undefined)delete global.document;else global.document=oldDoc;if(oldCss===undefined)delete global.getComputedStyle;else global.getComputedStyle=oldCss}
});
