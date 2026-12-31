import {generateFromPrompt} from '../intelligence.mjs';
import {cases as components,brief as componentBrief,transport} from './fixtures/v15-component-generation-fixtures.mjs';
import {cases as programs,brief as programBrief} from './fixtures/v15-generative-code-fixtures.mjs';
import assert from 'node:assert/strict';
const fixtures=[];
for(const [language,c] of Object.entries(components)){
 for(const [kind,spec,brief] of [['configurator',c,componentBrief],['program',programs[language],programBrief]]){
  const r=await generateFromPrompt({name:'QA Secure '+language,language,prompt:brief(language)},transport);assert.equal(r.status,'draft');
  fixtures.push({language,kind,path:spec.path,files:r.result.project.files,expected:kind==='configurator'?((c.baseMinor+c.prices[0]+c.prices[1])/100).toFixed(2)+' '+c.currency:spec.vectors[0].expected,vector:kind==='program'?spec.vectors[0].input:null});
 }
}
console.log(JSON.stringify(fixtures));
