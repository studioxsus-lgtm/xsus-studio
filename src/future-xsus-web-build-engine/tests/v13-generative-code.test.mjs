import {test} from 'node:test';
import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseGenerationDeclarations} from '../natural-program-intent.mjs';
import {parseProgramRequests,programState,programScript,programScriptV2,programCss,typedProgramCss} from '../program-source.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {createCalculationBehaviorPlan} from '../calculation-behavior.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {cases,transport} from './fixtures/v13-generative-code-fixtures.mjs';
const gen=(prompt,language='en')=>generateFromPrompt({name:'QA V13.3',prompt,language},transport);
const hash=s=>createHash('sha256').update(s).digest('hex');
function verified(r,path){
 assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(!r.publicationAuthorized);
 const files=r.result.project.files;
 assert(files['xs-program.js'].includes('(values,check)=>check('));assert(files['design.css'].includes(programCss));assert(files['design.css'].includes(typedProgramCss));
 assert(inspectPublicationSource(files,path).ok);assert(programState(files,path).ok);assert(r.engineeringPlan.programs.some(x=>x.path===path));
 return files;
}
function evaluate(graph,n){
 // Independent test evaluator, not engine's implementation. Numeric postfix.
 const values=new Map(Object.entries(n));const calc=tokens=>{const s=[];for(const t of tokens){if(typeof t==='number')s.push(t);else if(t.startsWith('$'))s.push(values.get(t.slice(1)));else{const b=s.pop(),a=s.pop();s.push(t==='+'?a+b:t==='-'?a-b:t==='*'?a*b:a/b)}}return s[0]};
 const match=p=>({'>':(a,b)=>a>b,'<=':(a,b)=>a<=b,'>=':(a,b)=>a>=b,'<':(a,b)=>a<b,'==':(a,b)=>a===b,'!=':(a,b)=>a!==b}[p.compare])(values.get(p.field),p.threshold);
 for(const o of graph.outputs){const p=o.program;values.set(o.key,calc(Array.isArray(p)?p:(p.version===2?p.conditions.every(match):match(p))?p.yes:p.no))}
 return values.get('total');
}
for(const [language,c] of Object.entries(cases)){
 test('tiered modes emit different canonical source from same data '+language,async()=>{
  const results=[];
  for(const [mode,expected] of [[c.progressive,[0,30,32,70,71,140]],[c.flat,[0,30,22,60,31,100]]]){
   const prompt=c.base+'\n'+c.tier.replace(c.progressive,mode),r=await gen(prompt,language);
   const report=parseGenerationDeclarations(prompt,language);assert.equal(report.basePrompt,c.base);
   const files=verified(r,c.path),graph=programState(files,c.path).records[0].graph;assert.equal(graph.title,c.title);
   assert.deepEqual(graph.inputs[0].domain,{kind:'integer',min:0,max:100});
   assert.deepEqual([0,10,11,30,31,100].map(hours=>evaluate(graph,{hours})),expected);
   assert.match(files[c.path],/data-xs-program-output="total"/);
   const qa=createCalculationBehaviorPlan(files,c.path);assert.equal(qa.summary.inconclusive,0);assert(qa.summary.caseCount>0);results.push(files['xs-program.js']);
  }
  assert.notEqual(...results);
 });
 test('named constants generate custom compiled expressions '+language,async()=>{
  const r=await gen(c.base+'\n'+c.constants,language),files=verified(r,'index.html'),graph=programState(files,'index.html').records[0].graph;
  assert.equal(evaluate(graph,{quantity:9,hours:2}),64.5);assert.equal(evaluate(graph,{quantity:10,hours:2}),62.1);assert.equal(evaluate(graph,{quantity:11,hours:2}),66.15);
  assert(!files['xs-program.js'].includes('hourly'));
  const r2=await gen(c.base+'\n'+c.constants.replace('material=4.5','material=6'),language),changed=verified(r2,'index.html');assert.notEqual(changed['xs-program.js'],files['xs-program.js']);
 });
}
test('explicit but incomplete natural requests ask for values, not a fake calculator',async()=>{
 for(const [language,c,request] of [['en',cases.en,'Add a tiered estimate.'],['sq',cases.sq,'Shto një përllogaritje me nivele.'],['fr',cases.fr,'Ajoutez une estimation par tranches.']]){
  const r=await gen(c.base+' '+request,language);assert.equal(r.status,'clarification_required',JSON.stringify(r.questions));
 }
});
test('legacy audited interpreter bytes retained',()=>{assert.equal(hash(programScript),'4a0e530ef3ea38d1f52e16f63333b15ad26fe5cc14fe938414467e64472b40d6');assert.equal(hash(programScriptV2),'a3cadb337e2fcb22f2be7e67bdc694ce56ab80f2c1e78f245e4eff62dfeee22d')});
const c=cases.en,base=c.base+'\n'+c.tier;
for(const p of [base.replace('10=3; 30=2','30=3; 10=2'),base.replace('10=3; 30=2','10=3; 10=2'),base.replace('rest=1','50=1'),base.replace('10=3','10=-3'),base.replace('integer 0..100','integer 0..20'),base.replace('integer 0..100','integer -1..100'),base.replace('hours=Hours','total=Hours'),base.replace('progressive','unrecognized'),base.replace('Currency: EUR','Currency: cryptocurrency'),base.replace('30=2','30=<script>'),base+'\nNo interactive tools.',base.replace('10=3; 30=2; rest=1','10=3; 30=2; 60=1; rest=0.5')])
 test('bad tier declaration blocked before upstream '+p.slice(95),async()=>{let calls=0;const r=await generateFromPrompt({name:'QA',prompt:p,language:'en'},{interpret:async()=>{calls++;throw Error()},plan:async()=>{calls++;throw Error()}});assert.equal(r.status,'clarification_required',JSON.stringify(r));assert.equal(calls,0)});
for(const p of [c.constants.replace('material=4.5','hours=4.5'),c.constants.replace('material=4.5','material=4.5; material=5'),c.constants.replace('material=4.5','material=alert(1)'),c.constants.replace('material=4.5','material=4.5; ignored=3'),c.constants.replace('discount=0.1','discount=10000000000'),c.constants.replace('hourly=12','hourly=other')])
 test('reject invalid constants '+p.slice(100,190),()=>assert(parseProgramRequests(c.base+'\n'+p,'en').questions));
test('changing only tier data changes actual JS, while two-level mode stays functional',async()=>{
 const p=base.replace('10=3; 30=2; rest=1','8=7; rest=4'),a=verified(await gen(p),'prices.html'),g=programState(a,'prices.html').records[0].graph;
 assert.deepEqual([0,8,9,100].map(hours=>evaluate(g,{hours})),[0,56,60,424]);assert.match(a['prices.html'],/7 EUR\/unit/);
 const b=verified(await gen(p.replace('8=7','8=9')),'prices.html');assert.notEqual(a['xs-program.js'],b['xs-program.js']);
 assert.equal(evaluate(programState(b,'prices.html').records[0].graph,{hours:9}),76);
});
test('fractional thresholds, exact known prices and five flat bands',async()=>{
 const p=base.replace('integer 0..100','decimal 0..100').replace('10=3; 30=2; rest=1','2.5=3; 5.25=2; rest=1');
 const f=verified(await gen(p),'prices.html'),g=programState(f,'prices.html').records[0].graph;assert.equal(evaluate(g,{hours:6}),13.75);
 const q=base.replace('progressive','flat').replace('10=3; 30=2; rest=1','10=5; 20=4; 30=3; 40=2; rest=1');
 const f2=verified(await gen(q),'prices.html'),g2=programState(f2,'prices.html').records[0].graph;assert.deepEqual([10,11,21,31,41].map(hours=>evaluate(g2,{hours})),[50,44,63,62,41]);
});
test('tier program and constants coexist with prior architecture and private persistence',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v133-')),cfg={directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt(input,transport)};
 let rt=await createPersistentRuntime(cfg);const {server}=createPersistentGateway({runtime:rt});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const post=prompt=>fetch(origin+'/projects',{method:'POST',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify({name:'QA V13.3',language:'en',prompt})});
 const invalid=await post(base.replace('rest=1','rest=NaN'));assert.equal(invalid.status,422);assert.equal((await rt.list('owner')).length,0);
 const prompt=base+'\n'+c.constants+'\nVisitor journey: Home → Prices',r=await post(prompt);assert.equal(r.status,201,await r.clone().text());const id=(await r.json()).job.id;
 const files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
 assert(programState(files,'index.html').ok&&programState(files,'prices.html').ok);assert.match(files['index.html'],/class="xs-journey-link" href="prices.html"/);assert.equal((await fetch(origin+'/sites/'+id+'/prices.html')).status,404);
 await assert.rejects(rt.getVersion('other',id,1),/Not found/);const memory=(await rt.getVersion('owner',id,1)).memory;assert(memory.analysis.engineeringPlan.sourceMatches);
 const opts={sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};assert((await rt.checkPublication('owner',id,opts)).ready);
 await rt.flushTraffic();const restarted=await createPersistentRuntime(cfg);assert.deepEqual((await restarted.getVersion('owner',id,1)).files,files);await restarted.flushTraffic();
});
