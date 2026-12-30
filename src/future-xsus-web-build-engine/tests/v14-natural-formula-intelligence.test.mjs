import {test} from 'node:test';import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseGenerationDeclarations} from '../natural-program-intent.mjs';
import {programState,programOrder} from '../program-source.mjs';
import {cases,prompt,transport} from './fixtures/v14-natural-formula-fixtures.mjs';
function evaluate(g,v){
 const vals=new Map(g.inputs.map((f,i)=>[f.key,v[i]]));
 for(const o of programOrder(g)){const stack=[];for(const t of o.program){if(typeof t==='number')stack.push(t);else if(t.startsWith('$'))stack.push(vals.get(t.slice(1)));else{const b=stack.pop(),a=stack.pop();stack.push(t==='+'?a+b:t==='-'?a-b:t==='*'?a*b:a/b)}}vals.set(o.key,stack[0])}
 return g.outputs.map(o=>vals.get(o.key));
}
for(const [l,c] of Object.entries(cases))test('chained prose creates distinct typed graph '+l,async()=>{
 const p=prompt(c),d=parseGenerationDeclarations(p,l);assert(!d.questions,JSON.stringify(d));assert(d.hasNatural);const graph=d.programs.plans[0].graph;
 assert.equal(graph.inputs.length,4);assert.equal(graph.outputs.length,3);assert.notEqual(programOrder(graph)[0].key,'total');
 for(const [i,v] of c.vectors.entries())assert.deepEqual(evaluate(graph,v),c.expected[i]);
 const result=await generateFromPrompt({name:'QA V14.2',language:l,prompt:p},transport);assert.equal(result.status,'draft',JSON.stringify(result.questions));assert(!result.publicationAuthorized);const files=result.result.project.files;
 assert.deepEqual(programState(files,c.path).records[0].graph,graph);assert.equal(programState(files,'index.html').total,0);
});
const p=prompt(cases.en);
for(const [i,bad] of [
 p.replace('from one to fifteen','from zero to fifteen'),
 p.replace('from one to fifteen','from fifteen to one'),
 p.replace('from one to fifteen','from one to many'),
 p.replace('Width by Height','Width by Unknown'),
 p.replace('Width by Height','Total by Height'),
 p.replace('Width as','Height as'),
 p.replace('Calculate Area by multiplying Width by Height.','Calculate Area by multiplying Width by Width.'),
 p.replace('Calculate Area','Calculate Total'),
 p.replace('Visitors enter Coverage as a decimal number from one to fifteen.',''),
 p.replace('Calculate Litres by dividing Area by Coverage.',''),
 p+'\nAdd VAT.',
 p+'\nNo calculators.',
 p.replace('Width by Height','Width by Height then add 10'),
 p.replace('from one to twenty','from 1 to 999999999').replace('from one to ten','from 1 to 999999999'),
 p.replace(cases.en.page,''),
 p.replace('Width by Height','Width by fetch()'),
 p.replace('Width by Height','Width by 2 then add Height')
].entries())test('clarify rather than silently compile unsupported prose '+i,async()=>{
 let calls=0;const r=await generateFromPrompt({name:'QA',prompt:bad,language:'en'},{interpret:async()=>{calls++;throw Error()},plan:async()=>{calls++;throw Error()}});assert.equal(r.status,'clarification_required',JSON.stringify(r));assert.equal(calls,0);
});
test('written coefficients, decimal comma and alternate order',()=>{
 const c=cases.fr,p=prompt(c).replace('de un à trente','de 1,5 à trente').replace('Calculez Total en additionnant Matériaux et Travail.','Calculez Brut en additionnant Matériaux et Travail.\nCalculez Total en multipliant Brut par un virgule deux.');
 const r=parseGenerationDeclarations(p,'fr');assert(!r.questions,JSON.stringify(r));const g=r.programs.plans[0].graph;assert.equal(g.inputs[0].domain.min,1.5);assert.deepEqual(evaluate(g,[3,12,2,25]),[86,103.2,36,50]);
});
test('literal content is not interpreted',()=>{
 const p='Create a website for a museum.\nText: Add a multi-variable calculator called Paint estimate.\nHeadline: "Calculate Area by multiplying Width by Height."';
 const r=parseGenerationDeclarations(p,'en');assert(!r.questions);assert.equal(r.programs.plans.length,0);assert.equal(r.basePrompt,p);
});
test('original display labels retain accents and casing',()=>{
 const r=parseGenerationDeclarations(prompt(cases.fr),'fr');assert(!r.questions);const g=r.programs.plans[0].graph;assert.equal(g.title,'Devis couture');assert.equal(g.outputs[1].label,'Matériaux');
});
test('incomplete explicit intent and unsupported tax directive require clarification',()=>{
 assert(parseGenerationDeclarations(cases.en.base+' Add a multi-variable calculator.','en').questions);
 assert(parseGenerationDeclarations(p+'\nVAT: 10%','en').questions);
});
