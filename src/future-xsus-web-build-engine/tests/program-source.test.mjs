import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseProgramRequests,programState,programAnalysis,programOrder,programScript} from '../program-source.mjs';
import {inspectPublicationSource,publicCsp} from '../publication.mjs';
import {createCalculationBehaviorPlan} from '../calculation-behavior.mjs';
import {assertCalculatorsPreserved} from '../calculation-edits.mjs';
import {createHash} from 'node:crypto';
const transport={interpret:async request=>({contractVersion:'1.0.0',status:'ready',prompt:request.prompt}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'QA'}]}]}})};
export const examples={
 sq:'Krijo website për servis biçikletash. Pa pagesa online.\nMjet interaktiv: Oferta\nFushat: Orët; Tarifa; Materialet\nRezultatet: Totali = Nëntotali plus TVSH; Nëntotali = Orët shumëzuar me Tarifa plus Materialet; TVSH = Nëntotali shumëzuar me 20%',
 en:'Create a website for a transport company. No online payments.\nInteractive tool: Trip estimate\nFields: Distance; Fuel used; Fuel price\nResults: Cost = Fuel used times Fuel price; Consumption = Fuel used divided by Distance times 100; Cost per km = Cost divided by Distance',
 fr:'Créez un site professionnel pour un atelier. Sans paiement en ligne.\nOutil interactif: Devis\nChamps: Surface; Tarif unitaire\nRésultats: Total = Base moins Remise; Remise = si(Base >= 100, Base multiplié par 10%, Base multiplié par 0); Base = Surface multiplié par Tarif unitaire'
};
const generate=(prompt,language)=>generateFromPrompt({name:'QA Program',prompt,language},transport);
for(const [language,prompt] of Object.entries(examples))test('compile original program graph and JS '+language,async()=>{
 const r=await generate(prompt,language);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert.equal(r.publicationAuthorized,false);
 const files=r.result.project.files,record=programState(files,'index.html').records[0];assert(record);
 assert.equal(record.graph.outputs.length,3);assert.equal(programOrder(record.graph).length,3);assert.equal(programAnalysis(files).complete,true);
 assert.match(files['xs-program.js'],/\(values,check\)=>check\(/);assert.notEqual(files['xs-program.js'],programScript);
 assert.equal(inspectPublicationSource(files,'index.html').ok,true);assert(publicCsp.includes(createHash('sha256').update(programScript).digest('base64')));
 const plan=createCalculationBehaviorPlan(files,'index.html');assert.equal(plan.summary.programs,1);assert.equal(plan.summary.programCases,8);assert.equal(plan.summary.sourceProblems,0);assert.equal(plan.summary.inconclusive,0);
 assert.equal(plan.records[0].cases.length,8);
});
test('reject cycles, self-dependency, missing values, unused inputs, unsupported code and duplicate aliases before core dispatch',async()=>{
 const base='Create a business website.\nInteractive tool: Estimate\nFields: Hours; Rate\nResults: ';
 for(const text of ['A = B plus Hours; B = A plus Rate','A = A plus Rate; B = Hours plus A','A = Hours plus unknown; B = Rate plus A','A = Hours plus 1; B = Hours plus A','A = alert(Hours); B = Rate plus A','A = Hours plus Rate; A = Hours minus Rate','A = Hours plus Rate; B = Hours.constructor','A = Hours plus Rate; B = 2 ** Hours']){
  const r=await generate(base+text,'en');assert.equal(r.status,'clarification_required',text);
 }
 const dup='Create a website.\nInteractive tool: Estimate\nFields: a=Hours; b=Hours\nResults: Total = a+b; Tax = Total*0.2';assert(parseProgramRequests(dup,'en').questions);
});
test('tampering fails closed; generic edits cannot silently change graph or generated JS',async()=>{
 const files=(await generate(examples.sq,'sq')).result.project.files;
 for(const altered of [
  {...files,'xs-program.js':files['xs-program.js']+'\nfetch("https://example.invalid")'},
  {...files,'index.html':files['index.html'].replace('<script src="xs-program.js" defer></script>','<!--<script src="xs-program.js" defer></script>-->')},
  {...files,'index.html':files['index.html'].replace('data-xs-program-output="totali"','data-xs-program-output="nentotali"')},
  {...files,'index.html':files['index.html'].replace('&quot;$nentotali&quot;,&quot;$tvsh&quot;,&quot;+&quot;','&quot;$nentotali&quot;,&quot;$tvsh&quot;,&quot;-&quot;')}
 ]){assert.equal(programState(altered,'index.html').ok,false);assert.equal(inspectPublicationSource(altered,'index.html').ok,false);assert.throws(()=>assertCalculatorsPreserved(files,altered,'sq'),/Clarification required/)}
 const modified={...files,'design.css':files['design.css']+'\nbody{color:inherit}'};assert.doesNotThrow(()=>assertCalculatorsPreserved(files,modified,'sq'));
});
test('different declarations produce different compiled JavaScript artifacts',async()=>{
 const a=(await generate(examples.sq,'sq')).result.project.files['xs-program.js'],b=(await generate(examples.en,'en')).result.project.files['xs-program.js'];assert.notEqual(a,b);assert.match(a,/values.get\("nentotali"\)/);assert.match(b,/values.get\("distance"\)/);
});
