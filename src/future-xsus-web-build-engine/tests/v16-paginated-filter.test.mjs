import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseFilterLists,synthesizeFilterSource,assertFiltersPreserved,filterScript,filterScriptV2,filterSourceState,repairFilterRuntime,replaceFilterEntries} from '../filter-synthesis.mjs';
import {inspectPublicationSource,publicCsp} from '../publication.mjs';
import {createInteractiveBehaviorPlan,privateInteractiveScript} from '../filter-behavior.mjs';
import {createHash} from 'node:crypto';
import {examples,brief,make} from './fixtures/v16-paginated-filter-fixtures.mjs';
for(const lang of Object.keys(examples))test('paginated directory: canonical generation, independent behavior '+lang,async()=>{
 const {files,path}=await make(lang);assert.equal(files['xs-filter.js'],filterScriptV2);const state=filterSourceState(files,path);assert(state.ok);assert.equal(state.blocks[0].pageSize,2);assert.equal(state.blocks[0].entries.length,6);assert(inspectPublicationSource(files,path).ok,JSON.stringify(inspectPublicationSource(files,path)));
 const plan=createInteractiveBehaviorPlan(files,path);assert.equal(plan.summary.paginationCases,7);assert.equal(plan.summary.caseCount,14);assert.deepEqual(plan.filterRecords[0].cases.map(c=>c.visible),[[0,1],[0,2],[1,3],[0],[0],[],[0,1],[0,1],[2,3],[4,5],[2,3],[0,2],[],[0,1]]);
 assert(privateInteractiveScript(plan).includes('data-xs-filter-page-status'));
 assert(publicCsp.includes(createHash('sha256').update(filterScriptV2).digest('base64')));
 const legacy=await make(lang,null);assert.equal(legacy.files['xs-filter.js'],filterScript);assert.equal(createInteractiveBehaviorPlan(legacy.files,legacy.path).summary.caseCount,7);assert(!legacy.files[legacy.path].includes('data-xs-filter-page-size='));
});
test('bounds, malformed pagination and unknown route fail closed',async()=>{
 for(const size of [0,13,'2.5','2 extra','-1','1e1'])assert.equal(parseFilterLists(brief('en',size),'en').status,'clarification_required');
 const {files,path}=await make('en');for(const html of [files[path].replace('data-xs-filter-page-size="2"','data-xs-filter-page-size="0"'),files[path].replace('data-xs-filter-page-action="next"','data-xs-filter-page-action="previous"'),files[path].replace('1 / 3</output>','2 / 3</output>'),files[path].replace('</main>','<button type="button" data-xs-filter-page-action="next">Stray</button></main>')])assert(!inspectPublicationSource({...files,[path]:html},path).ok);
 assert(!inspectPublicationSource({...files,'xs-filter.js':filterScript},path).ok);
 assert(!inspectPublicationSource({...files,'xs-filter.js':filterScriptV2+'alert(1)'},path).ok);
});
test('missing known runtime is recoverable; edits preserve pagination; altered runtime blocked',async()=>{
 const {files,path}=await make('sq'),broken={...files};delete broken['xs-filter.js'];assert(!filterSourceState(broken,path).ok);assert(repairFilterRuntime(broken).length);assert.deepEqual(broken,files);
 const state=filterSourceState(files,path),b=state.blocks[0];const rows=b.entries.map(({title,category,body})=>({title,category,body}));rows[0].title='Piktura e re';const revised=replaceFilterEntries(files,path,b.id,rows);assert(revised);assert.equal(filterSourceState({...files,[path]:revised},path).blocks[0].pageSize,2);
 const modified={...files,'xs-filter.js':'alert(1)'};assert.deepEqual(repairFilterRuntime(modified),[]);assert.equal(modified['xs-filter.js'],'alert(1)');
});

test('add paginated list to legacy project without rewriting previous list',async()=>{
 const {files,path}=await make('en',null),before=filterSourceState(files,path).blocks[0];
 const plan=parseFilterLists(brief('en').replace('Museum directory','Second directory'),'en').plans;
 const next=synthesizeFilterSource({status:'draft',files},plan,'en');assert.equal(next.status,'draft');
 assert.equal(files['xs-filter.js'],filterScript);assert.equal(next.files['xs-filter.js'],filterScriptV2);
 assert.equal(filterSourceState(next.files,path).blocks[0].html,before.html);assertFiltersPreserved(files,next.files,'en',{allowAdd:true});
 assert.equal(createInteractiveBehaviorPlan(next.files,path).summary.caseCount,21);assert(inspectPublicationSource(next.files,path).ok);
});
