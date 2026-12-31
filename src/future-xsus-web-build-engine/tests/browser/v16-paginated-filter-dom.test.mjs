import {test} from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {filterScript,filterScriptV2} from '../../filter-synthesis.mjs';
import {createInteractiveBehaviorPlan,privateInteractiveScript} from '../../filter-behavior.mjs';
import {examples,make} from '../fixtures/v16-paginated-filter-fixtures.mjs';
for(const lang of Object.keys(examples))test('exact pagination runtime and independent QA receipt '+lang,async()=>{
 const {files,path}=await make(lang),plan=createInteractiveBehaviorPlan(files,path);
 for(const runtime of [filterScriptV2,filterScript]){
 const dom=new JSDOM(files[path],{runScripts:'outside-only'});
 try{
  const result=new Promise(resolve=>dom.window.addEventListener('message',e=>resolve(e.data),{once:true}));
  dom.window.eval(runtime);dom.window.eval(privateInteractiveScript(plan));
  const msg=await result;assert.equal(msg.caseCount,14);if(runtime===filterScriptV2){assert.equal(msg.passed,14);assert.equal(msg.failed,0)}else assert(msg.failed>0);
 }finally{dom.window.close()}
 }
});
