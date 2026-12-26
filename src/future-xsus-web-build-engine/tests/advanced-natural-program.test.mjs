import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseNaturalProgramIntent} from '../natural-program-intent.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {programState,programOrder} from '../program-source.mjs';
import {inspectPublicationSource} from '../publication.mjs';

import {examples} from './fixtures/advanced-natural-program-fixtures.mjs';
const transport={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'QA'}]}]}})};
for(const [language,f] of Object.entries(examples))test('advanced natural pricing generates independent conditions and results on target '+language,async()=>{
 const p=parseNaturalProgramIntent(f.prompt,language);assert.equal(p.plans.length,1,JSON.stringify(p));const g=p.plans[0].graph;assert.equal(g.inputs.length,f.vectors[0][0].length);assert.equal(programOrder(g).length,f.vectors[0][1].length);
 const r=await generateFromPrompt({name:'QA Advanced Natural',prompt:f.prompt,language},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(!r.publicationAuthorized);const files=r.result.project.files;
 assert(programState(files,f.path).ok);assert.equal(programState(files,f.path).records.length,1);assert.equal(programState(files,'index.html').records.length,0);assert(inspectPublicationSource(files,f.path).ok);
});
test('AND and OR conditions are independent; fixed fee survives both',()=>{
 const g=parseNaturalProgramIntent(examples.sq.prompt,'sq').plans[0].graph;
 assert.deepEqual(g.outputs[2].program.conditions,[{field:'quantity',compare:'>=',threshold:10},{field:'quantity_2',compare:'>=',threshold:5}]);
 assert.equal(g.outputs[2].program.mode,'all');assert.equal(g.outputs[3].program.mode,'any');assert.deepEqual(g.outputs[4].program,['$with_fee','$discount','-','$surcharge','+']);
});
test('subtotal thresholds depend on computed value, and stacking is explicit',()=>{
 const g=parseNaturalProgramIntent(examples.fr.prompt,'fr').plans[0].graph;
 assert.equal(g.outputs[2].program.field,'base');assert.equal(g.outputs[2].program.threshold,200);assert.deepEqual(g.outputs[3].program,['$base','$discount','-','$discount_2','-']);
});
test('French surcharge and written numbers work, including a subtotal condition',()=>{
 const s='Créez un site professionnel. Les clients saisissent le nombre de jours. Chaque jour coûte vingt euros. Appliquez une majoration de dix pour cent sur le sous-total pour moins de trois jours ou plus de 200 euros de sous-total. Affichez le total.';
 const r=parseNaturalProgramIntent(s,'fr');assert.equal(r.plans.length,1,JSON.stringify(r));assert.equal(r.plans[0].graph.outputs[1].key,'surcharge');assert.equal(r.plans[0].graph.outputs[1].program.conditions[1].threshold,200);
});
test('ambiguous and unsupported multi-rules fail closed without generating a draft',async()=>{
 const init='Create a website for an event. Visitors enter the number of tickets. Each ticket costs 20 euros. ';
 const discount='Give 10% discount on the subtotal for at least 5 tickets. ';
 for(const text of [
 init+discount+'Give 20% discount on the subtotal for at least 10 tickets.',
 init+discount+'Give 95% discount on the subtotal for at least 10 tickets. Combine the discounts on the subtotal.',
 init+discount+'Add 15% surcharge on the total for at least 10 tickets.',
 init+'Give 10% discount on the subtotal for at least 5 tickets and at most 3 tickets.',
 init+'Give 10% discount on the subtotal for at least 5 tickets or less than 5 tickets.',
 init+'Give 10% discount on the subtotal for at least 5 tickets and at most 12 tickets or more than 20 tickets.',
 init+'Give 10% discount on the subtotal for at least 5 tickets and at least 3 hours.',
 init+'Give 10% discount on the subtotal for at least 100 GBP of the subtotal.',
 init+'They also enter the number of hours. Give 10% discount on the subtotal for at least 5 tickets.',
 init+'They also enter the number of hours. Each hour costs 5 GBP. Show the total.',
 init+discount+'Add 15% surcharge on the subtotal for less than 2 tickets. Give 5% discount on the subtotal for at least 50 tickets.',
 init+discount+'Combine the discounts on the subtotal.',
 ]){const r=await generateFromPrompt({name:'QA Advanced',prompt:text,language:'en'},transport);assert.equal(r.status,'clarification_required',text);assert.equal(r.publicationAuthorized,false)}
});
test('two quantity fields can be stated in a single sentence',()=>{
 for(const [language,intro,tail] of [
 ['en','Create a website. Visitors enter the number of tickets and the number of people. ','Each ticket costs 12 euros. Each person costs 3 euros. Show the total.'],
 ['sq','Krijo website. Vizitorët vendosin numrin e biletave dhe numrin e personave. ','Çdo biletë kushton 12 euro. Çdo person kushton 3 euro. Shfaq totalin.'],
 ['fr','Créez un site professionnel. Les clients saisissent le nombre de billets et de personnes. ','Chaque billet coûte 12 euros. Chaque personne coûte 3 euros. Affichez le total.']
 ]){const r=parseNaturalProgramIntent(intro+tail,language);assert.equal(r.plans.length,1,JSON.stringify(r));assert.equal(r.plans[0].graph.inputs.length,2)}
});
