import {test} from 'node:test';import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';import {parseScenarioStories,scenarioAnalysis} from '../scenario-intelligence.mjs';import {websiteFeatures} from '../website-operations.mjs';import {ordersAllowed} from '../requirement-policy.mjs';
import {cases,prompt,transport} from './fixtures/v17-open-narrative-fixtures.mjs';
import {briefs,story} from './fixtures/v16-story-fixtures.mjs';
const direct=(l,line,owner=false)=>{const c=cases[l];if(l==='en')return line.replace(/^As (?:a|an) \w+, I (?:want|need) to /u,owner?c.owner:c.visitor);if(l==='fr')return line.replace(/^En tant que \w+, je (?:veux|souhaite) /u,owner?c.owner:c.visitor);return line.replace(/^Si \w+, dua të /u,owner?c.owner:c.visitor).replace(/përdor /u,'përdorin ').replace(/hap /u,'hapin ').replace(/menaxhoj /u,'menaxhojë ').replace(/ekzekutoj /u,'ekzekutojë ')};
for(const [l,c] of Object.entries(cases)){
 for(const variant of [0,1])test('compound narrative binds every requested route '+l+' '+variant,async()=>{
  const {text,routes}=prompt(l,variant),parsed=parseScenarioStories(text,l);
  assert.equal(parsed.stories?.length,7,JSON.stringify(parsed.questions));assert.equal(parsed.stories.filter(s=>s.deny).length,1);assert.deepEqual(parsed.stories.slice(0,3).map(x=>x.target),variant?[c.pages[3],c.pages[1],c.pages[2]]:c.pages.slice(1));
  const result=await generateFromPrompt({name:'QA fresh maritime',language:l,prompt:text},transport);assert.equal(result.status,'draft',JSON.stringify(result.questions));assert.equal(result.scenarioCoverage.covered,7);assert.deepEqual(result.scenarioCoverage.stories.slice(0,3).map(x=>x.route),routes);
  assert.deepEqual(websiteFeatures(result.result.project.files),{contact:true,booking:true,catalog:true});assert(!ordersAllowed(result.result.project.files));assert(!result.publicationAuthorized);assert(!result.scenarioCoverage.paymentsEnabled);
  const broken={...result.result.project.files,[routes[0]]:result.result.project.files[routes[0]].replace(/data-xs-workflow-form/g,'data-broken-form').replace(/data-xs-contact/g,'data-broken-contact')}; // route removal is independently detected
  delete broken[routes[0]];assert(!scenarioAnalysis(broken,result.scenarioCoverage.stories).complete);
 });
 test('narrative prose in one paragraph '+l,async()=>{
  const base=c.base.split(/\. (?:With|Me|Avec)/u)[0]+'.';
  const text=[base,c.visitor+c.quote+c.join+c.booking+'.',c.owner+c.inbox+c.join+c.review+'.',c.deny+c.order+'.',c.payment].join(' ');
  const p=parseScenarioStories(text,l);assert.equal(p.stories?.length,5,JSON.stringify(p.questions));assert(p.stories.at(-1).deny);
  const r=await generateFromPrompt({name:'QA paragraph',language:l,prompt:text},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert.equal(r.scenarioCoverage.covered,5);
 });
 for(const spec of briefs(l).slice(1))test('named function coverage from third-person narrative '+l+' '+spec.kind,async()=>{
  let text=spec.prompt;for(const key of ['component','faq','calculator','collection','report'])text=text.replace(story[l][key],direct(l,story[l][key],['collection','report'].includes(key)));
  const p=parseScenarioStories(text,l);assert.equal(p.stories?.length,spec.count,JSON.stringify(p.questions));
  const r=await generateFromPrompt({name:'QA named narrative',language:l,prompt:text},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert.equal(r.scenarioCoverage.covered,spec.count);
 });
 for(const [i,body] of [c.visitor+c.quote+c.join+c.unknown+'.',c.role,c.owner+c.stock+'.',c.visitor+c.quote+c.alternative+c.booking+'.',c.visitor+c.quote+c.join+c.booking+c.scope+'"'+c.pages[1]+'".',c.visitor+c.order+'. '+c.deny+c.order+'.',c.visitor+c.quote+c.scope+'"Missing".',c.visitor+c.quote+c.join+c.quote+'.'].entries())test('clarifies ambiguous, conflicting, duplicate or unsafe narrative '+l+' '+i,async()=>{
  let calls=0;const r=await generateFromPrompt({name:'QA refused narrative',language:l,prompt:c.base+'\n'+body},{interpret:async()=>{calls++;throw Error()},plan:async()=>{calls++;throw Error()}});assert.equal(r.status,'clarification_required',JSON.stringify(r));assert.equal(calls,0);assert(!r.publicationAuthorized);
 });
 test('literal copy does not become an action '+l,()=>{const p=c.base+'\nText: '+c.visitor+c.quote+c.join+c.unknown+'.';assert.deepEqual(parseScenarioStories(p,l),{prompt:p,stories:[]})});
}
for(const [l,c] of Object.entries(cases)){
 test('quoted conjunctions in named functions are not split '+l,()=>{
  const text=direct(l,story[l].calculator).replace(/"([^"]+)"/u,(_,name)=>'"'+name+c.join+'QA"');
  const p=parseScenarioStories(c.base+'\n'+text,l);assert.equal(p.stories?.length,1,JSON.stringify(p.questions));assert(p.stories[0].title.includes(c.join+'QA'));
 });
 test('explicit second actor in one clause '+l,()=>{
  const p=parseScenarioStories(c.base+'\n'+c.visitor+c.quote+c.join.replace(/të $/u,'')+c.owner+c.inbox+'.',l);assert.equal(p.stories?.length,2,JSON.stringify(p.questions));assert.deepEqual(p.stories.map(x=>x.role),['visitor','owner']);
 });
}
