import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {createHash} from 'node:crypto';
import {generateFromPrompt} from '../intelligence.mjs';
import {compileCalculationProgram,calculationScript,calculationRuleScript,validCalculationProgram} from '../source-synthesis.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {calculationAnalysis,calculationEvidence} from '../calculation-edits.mjs';
import {createCalculationBehaviorPlan,evaluateCalculationOracle,browserCalculationProbe} from '../calculation-behavior.mjs';
import {inspectPublicationSource,publicCsp} from '../publication.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {prepareRepairProposal} from '../automatic-repair.mjs';
import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
const transport={interpret:async request=>({contractVersion:'1.0.0',status:'ready',prompt:request.prompt}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
const prompt='Create a museum website with two pages: Home, Visits. No online payments.\nCalculator: Estimate\nFields: hours=Hours; rate=Rate\nFormula: hours * rate\nResult: Total\nFAQ component: Visitor questions\nQuestion: Where are tickets? | Ask on arrival.\nQuestion: Reservations? | Contact us.\nComponent page: Home\nCalculator: Other\nFields: amount=Amount\nFormula: amount * 2\nResult: Total\nCalculator page: visits.html';
const input={name:'QA Rule',language:'en',prompt};
const generate=async(p=prompt)=>{const r=await generateFromPrompt({...input,prompt:p},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));return r.result.project.files};
const propose=(original,cmd,language='en')=>createCoreRegeneration({transport,name:input.name,language})({files:original,prompt:cmd,executionAllowed:false,revision:1});
const commands=[
 ['en','Set rule for calculator "Estimate": if hours >= 3 then "hours * rate * 0.9" else "hours * rate" and show FAQ "Visitor questions" when true. Do not change anything else.'],
 ['sq','Vendos rregullin e kalkulatorit "Estimate": nëse hours >= 3 atëherë "hours * rate * 0.9" përndryshe "hours * rate" dhe shfaq FAQ "Visitor questions" kur kushti plotësohet. Mos ndrysho asgjë tjetër.'],
 ['fr','Définissez la règle du calculateur "Estimate": si hours >= 3 alors "hours * rate * 0.9" sinon "hours * rate" et affichez FAQ "Visitor questions" si la condition est vraie. Ne modifiez rien d’autre.']
];
function simulate(program,fields,actions,plan){
 const out={textContent:'',getAttribute:k=>({'data-xs-calculation':JSON.stringify(program),'data-xs-empty':'empty','data-xs-undefined':'invalid'}[k])};
 const inputs=fields.map(key=>{const listening=[];return {value:'',get valueAsNumber(){return this.value===''?NaN:Number(this.value)},getAttribute:()=>key,addEventListener:(e,fn)=>listening.push(fn),dispatchEvent:()=>listening.forEach(f=>f())}});
 const box={querySelector:()=>out,querySelectorAll:()=>inputs};
 const target={hidden:false,style:{setProperty(){},removeProperty(){}},getAttribute:k=>k==='data-xs-component'?'faq':program.show?.id};
 const doc={querySelectorAll:()=>[box],getElementById:id=>({closest:()=>id===program.show?.id?target:box})};
 const ctx={document:doc,getComputedStyle:el=>({display:el.hidden?'none':'block'}),Event:class{}};
 runInNewContext(calculationRuleScript,ctx);
 const results=actions.map(values=>{inputs.forEach((f,i)=>{f.value=String(values[fields[i]]??'');f.dispatchEvent()});return {output:out.textContent,hidden:target.hidden}});
 if(plan){ctx.records=plan.records;return {results,quality:runInNewContext('('+browserCalculationProbe.toString()+')(records)',ctx)}}
 return {results};
}
for(const [lang,cmd] of commands)test('conditional formula and linked FAQ through core: '+lang,async()=>{
 const original=await generate(),r=await propose(original,cmd,lang),e=calculationEvidence(r.files,'index.html').records[0];
 assert.deepEqual(r.operations,[{kind:'calculation-rule',path:'index.html'}]);
 assert.equal(original['xs-calculation.js'],calculationScript);assert.equal(r.files['xs-calculation.js'],calculationRuleScript);
 assert.equal(r.files['visits.html'],original['visits.html']);assert.equal(r.files['design.css'],original['design.css']);assert.deepEqual(e.formula.show,{kind:'faq',id:'xs-component-1'});
 assert.deepEqual(calculationAnalysis(r.files).calculators[0].visibilityTarget,{kind:'faq',title:'Visitor questions'});
 assert.equal(inspectPublicationSource(r.files,'index.html').ok,true);assert(publicCsp.includes(createHash('sha256').update(calculationRuleScript).digest('base64')));
 const plan=createCalculationBehaviorPlan(r.files,'index.html');assert.equal(plan.summary.caseCount,4);assert.equal(plan.summary.sourceProblems,0);
 assert.deepEqual(plan.records[0].cases.map(c=>c.visible),[true,false,true,true]);
 const sim=simulate(e.formula,e.fields,[{hours:2,rate:20},{hours:3,rate:20},{hours:4,rate:20},{hours:'',rate:20}],plan);
 assert.deepEqual(sim.results,[{output:'40',hidden:true},{output:'54',hidden:false},{output:'72',hidden:false},{output:'empty',hidden:false}]);
 assert.equal(sim.quality.passed,4);assert.equal(sim.quality.failed,0);
 const updated=await propose(r.files,'Change the formula of calculator "Estimate" to "if(hours >= 4, hours * rate * 0.8, hours * rate)"');
 assert.deepEqual(calculationEvidence(updated.files,'index.html').records[0].formula.show,e.formula.show);
 const reversed=await propose(updated.files,'Remove rule from calculator "Estimate" using formula "hours * rate"');assert(Array.isArray(calculationEvidence(reversed.files,'index.html').records[0].formula));
});
test('native conditional creation, exact comparison boundaries, laziness, malformed programs',async()=>{
 const f=await generate(prompt.replace('Formula: hours * rate','Formula: if(hours == 0, 0, rate / hours)'));
 assert.equal(f['xs-calculation.js'],calculationRuleScript);
 const p=calculationEvidence(f,'index.html').records[0].formula;
 assert.equal(evaluateCalculationOracle(p,{hours:0,rate:20}),'0');
 assert.equal(evaluateCalculationOracle(p,{hours:2,rate:20}),'10');
 assert.deepEqual(simulate(p,['hours','rate'],[{hours:0,rate:20},{hours:2,rate:20}]).results.map(x=>x.output),['0','10']);
 for(const cmp of ['>=','>','<=','<','==','!=']){
  const p=compileCalculationProgram('if(a '+cmp+' 2, a*b, a+b)',['a','b']);
  const actual=simulate(p,['a','b'],[{a:1,b:5},{a:2,b:5},{a:3,b:5}]).results.map(x=>x.output);
  assert.deepEqual(actual,[1,2,3].map(a=>evaluateCalculationOracle(p,{a,b:5})));
 }
 for(const source of ['if(unknown >= 3, hours * rate, hours * rate)','if(hours >= 3, eval(rate), hours * rate)','if(hours >= 10000000000, hours * rate, 0)','if(hours >= 3, hours, 0)','if(hours >= 3, if(hours > 4, 1, 0), rate)'])assert.throws(()=>compileCalculationProgram(source,['hours','rate']));
 assert.equal(validCalculationProgram({...p,show:{kind:'contact',id:'xs-component-1'}}),false);
});
test('unknown or protected targets, modified script and lost link are handled safely',async()=>{
 const original=await generate(),before=structuredClone(original);
 for(const cmd of [commands[0][1].replace('Visitor questions','Missing'),commands[0][1].replace('show FAQ','show contact'),commands[0][1].replace('hours >= 3','unknown >= 3')])await assert.rejects(propose(original,cmd));
 assert.deepEqual(original,before);
 const r=await propose(original,commands[0][1]),damaged={...r.files};delete damaged['xs-calculation.js'];
 const repaired=prepareRepairProposal(damaged,'en');assert.deepEqual(repaired.files,r.files);
 assert.equal(inspectPublicationSource({...r.files,'xs-calculation.js':calculationScript},'index.html').ok,false);
 assert.equal(inspectPublicationSource({...r.files,'index.html':r.files['index.html'].replace('&quot;xs-component-1&quot;','&quot;xs-component-9&quot;')},'index.html').ok,false);
});
test('authenticated proposal and real release renderer replay exact rule, no unauthorized source',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-conditional-'));let forged='';
 const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:async r=>{
  const result=await createCoreRegeneration({transport,name:r.name,language:r.language})({...r,revision:r.expectedRevision});
  if(forged==='file')result.files['visits.html']=result.files['visits.html'].replace('</main>','<p>Not authorized</p></main>');
  if(forged==='ops')result.operations=[{kind:'headline',path:'index.html'}];
  return result
 }});
 t.after(async()=>{await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',input),id=created.job.id;const f=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,f,0);
 const req={...input,files:f,expectedRevision:1,prompt:commands[0][1],executionAllowed:false};
 for(const value of ['file','ops']){forged=value;await assert.rejects(runtime.proposeVersion('owner',id,req),/Invalid calculation edit proposal/)}
 forged='';const r=await runtime.proposeVersion('owner',id,req);assert.equal((await runtime.listVersions('owner',id)).revision,1);
 await runtime.saveVersion('owner',id,r.files,1,r.proposalId);
 const prev=await runtime.previewPublication('owner',id,{sourceRevision:2,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false,paths:['index.html','visits.html']});
 assert(prev.pages.find(p=>p.path==='index.html').html.includes(calculationRuleScript));assert(prev.pages.find(p=>p.path==='visits.html').html.includes(calculationScript));
 assert.equal((await runtime.getPublication('owner',id)).published,false);
});
test('a same-page table can be linked; a second controller or cross-page target is rejected',async()=>{
 const source=prompt+'\nComparison table: Tickets\nColumns: Type | Price\nRow: Adult | 10 EUR\nRow: Child | 5 EUR\nComponent page: Home\nCalculator: Second\nFields: guests=Guests\nFormula: guests * 5\nResult: Total\nCalculator page: index.html';
 const f=await generate(source),r=await propose(f,'Set rule for calculator "Estimate": if hours >= 3 then "hours * rate * 0.9" else "hours * rate" and show table "Tickets" when true');
 assert.equal(calculationAnalysis(r.files).calculators.find(c=>c.title==='Estimate').visibilityTarget.title,'Tickets');
 assert(calculationEvidence(r.files,'index.html').records.find(c=>c.id==='xs-calculation-1').formula.show.kind==='table');
 await assert.rejects(propose(r.files,'Set rule for calculator "Second": if guests >= 2 then "guests * 4" else "guests * 5" and show table "Tickets" when true'));
 await assert.rejects(propose(r.files,'Set rule for calculator "Other": if amount >= 3 then "amount * 3" else "amount * 2" and show FAQ "Visitor questions" when true'));
});
