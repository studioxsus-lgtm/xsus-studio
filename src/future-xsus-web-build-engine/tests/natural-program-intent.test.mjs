import {test} from 'node:test';
import assert from 'node:assert/strict';
import {parseNaturalProgramIntent} from '../natural-program-intent.mjs';
import {generateFromPrompt} from '../intelligence.mjs';
import {programState,programOrder} from '../program-source.mjs';
import {inspectPublicationSource} from '../publication.mjs';
export const examples={
 sq:{prompt:'Krijo website për muze me 2 faqe: Kreu, Vizitat, ku vizitorët zgjedhin sa bileta duan. Çdo biletë kushton dymbëdhjetë euro. Shto pesë euro tarifë fikse. Jep 10% zbritje mbi nëntotalin për të paktën dhjetë bileta. Shfaq totalin. Vendose në faqen Vizitat. Pa pagesa online.',path:'vizitat.html',vectors:[[9,['108','113','0','113']],[10,['120','125','12','113']],[15,['180','185','18','167']]]},
 en:{prompt:'Create a website for a cleaning company with 2 pages: Home, Estimate. I want a price calculator where customers enter the number of hours. The price per hour is 25 euros. Add 10 euros as a fixed fee. Offer 5% discount on the subtotal for at least 8 hours. Display the total price. Place it on page Estimate. No online payments.',path:'estimate.html',vectors:[[7,['175','185','0','185']],[8,['200','210','10','200']],[12,['300','310','15','295']]]},
 fr:{prompt:'Créez un site professionnel pour une agence avec 2 pages : Accueil, Devis. Les clients saisissent le nombre de jours. Chaque jour coûte vingt euros. Accordez une remise de 15% pour au moins sept jours. Affichez le total. Placez la sur la page Devis. Sans paiement en ligne.',path:'devis.html',vectors:[[6,['120','0','120']],[7,['140','21','119']],[10,['200','30','170']]]}
};
const transport={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'QA'}]}]}})};
for(const [language,f] of Object.entries(examples))test('natural website request generates numeric graph on requested route '+language,async()=>{
 const p=parseNaturalProgramIntent(f.prompt,language);assert.equal(p.plans.length,1,JSON.stringify(p));assert(programOrder(p.plans[0].graph).length>=3);assert.match(p.basePrompt,/2 pages|2 faqe|2 pages :/u);assert.match(p.basePrompt,/No online payments|Pa pagesa online|Sans paiement en ligne/i);assert.doesNotMatch(p.basePrompt,/tarife fikse|fixed fee|frais fixes|zbritje|discount|remise/iu);
 const r=await generateFromPrompt({name:'QA Natural V5',prompt:f.prompt,language},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(!r.publicationAuthorized);const files=r.result.project.files;
 assert(Object.hasOwn(files,f.path));assert(programState(files,f.path).ok);assert.equal(programState(files,f.path).records.length,1);assert.equal(programState(files,'index.html').records.length,0);
 assert(inspectPublicationSource(files,f.path).ok);assert.match(files['xs-program.js'],/check\(values.get\("quantity"\)\)/u);
});
test('input rate, currency, exact boundaries and explicit discount scope compose from prose',()=>{
 const p=parseNaturalProgramIntent('Build a website for a courier. Visitors enter the number of kilometres. They also enter the unit price in euros. Add 10 euros as a fixed fee. Give 20% discount on the total for more than 50 kilometres. Show the total.','en');
 const g=p.plans[0].graph;assert.equal(g.inputs.length,2);assert.equal(g.outputs[0].program.version,2);assert.deepEqual(g.outputs[2].program,{version:1,field:'quantity',compare:'>',threshold:50,yes:['$with_fee',20,100,'/','*'],no:['$base',0,'*']});
});
test('unknown unit, missing rate, mismatched currency or unit, ambiguous scope, multiple rates, hidden unsupported conditions and exclusions require clarification',async()=>{
 const base='Create a website for an event. Visitors enter the number of tickets. ';
 for(const text of [
 base+'Show the total.',
 base+'Each ticket costs 20 euros. Each ticket costs 30 euros. Show the total.',
 base+'Each hour costs 20 euros. Show the total.',
 base+'Each ticket costs 20 euros. Add 5 GBP as a flat fee. Show the total.',
 base+'Each ticket costs 20 euros. Add 5 euros as a fixed fee. Give 10% discount for at least 5 tickets.',
 base+'Each ticket costs 20 euros. Give 105% discount for at least 3 tickets.',
 base+'Each ticket costs 20 euros. Give 10% discount for at least 4 hours.',
 base+'Each ticket costs 20 euros. Only during weekends.',
 base+'Each ticket costs 20 euros. Place it on page Home. Place it on page Other.',
 'Create a website for an event. No interactive tools. Visitors enter the number of tickets. Each ticket costs 20 euros.',
 'Create a website for an event. Visitors enter the number of balloons. Each balloon costs 2 euros.'
 ]){
  const res=await generateFromPrompt({name:'QA',prompt:text,language:'en'},transport);assert.equal(res.status,'clarification_required',text);assert.equal(res.publicationAuthorized,false)
 }
});
test('preserves ordinary visitor journey and quoted copy; no new program without pricing intent',()=>{
 for(const s of ['Create a website for a museum. Visitors enter the number of people.','Create a website. Visitors first view services then request a reservation.','Create a website. Text: Visitors enter the number of tickets. Each ticket costs 20 euros.']){
  assert.deepEqual(parseNaturalProgramIntent(s,'en'),{basePrompt:s,plans:[]})
 }
});
test('natural clause order, implied same unit and plain comma-separated pricing rules work; unrelated booking remains unchanged',()=>{
 const s='Krijo website për muze. Dua që vizitorët të vendosin numrin e biletave. Secila kushton 12 euro, jep 10% zbritje për të paktën 10 bileta. Shfaq totalin. Pa pagesa online për momentin.';
 const p=parseNaturalProgramIntent(s,'sq');assert.equal(p.plans.length,1,JSON.stringify(p));assert.equal(p.plans[0].graph.outputs[1].program.threshold,10);assert.match(p.basePrompt,/Pa pagesa online për momentin/);
 const plain='Create a restaurant website with menu prices. Visitors enter the number of people.';
 assert.deepEqual(parseNaturalProgramIntent(plain,'en'),{basePrompt:plain,plans:[]});
 const unsupported='Create a price calculator for a construction site. Visitors enter material measurements. Display the total price.';
 assert(parseNaturalProgramIntent(unsupported,'en').questions);
});
