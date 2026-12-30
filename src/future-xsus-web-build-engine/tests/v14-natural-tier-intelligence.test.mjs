import {test} from 'node:test';import assert from 'node:assert/strict';import {mkdtemp,rm} from 'node:fs/promises';import {tmpdir} from 'node:os';import {join} from 'node:path';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseGenerationDeclarations} from '../natural-program-intent.mjs';
import {identifyTieredGraph} from '../generative-code.mjs';
import {programState} from '../program-source.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {importArchive} from '../archive-import.mjs';
import {cases,prompt,transport} from './fixtures/v14-natural-tier-fixtures.mjs';
const gen=(p,l)=>generateFromPrompt({name:'QA V14.1',language:l,prompt:p},transport);
const evaluate=(g,n)=>{const vals={quantity:n};const stack=tokens=>{const s=[];for(const t of tokens){if(typeof t==='number')s.push(t);else if(t.startsWith('$'))s.push(vals[t.slice(1)]);else{const b=s.pop(),a=s.pop();s.push(t==='+'?a+b:t==='-'?a-b:t==='*'?a*b:a/b)}}return s[0]};const cond=p=>({'>':(a,b)=>a>b,'<=':(a,b)=>a<=b,'>=':(a,b)=>a>=b,'<':(a,b)=>a<b,'==':(a,b)=>a===b,'!=':(a,b)=>a!==b}[p.compare])(vals[p.field],p.threshold);for(const o of g.outputs){const p=o.program;vals[o.key]=stack(Array.isArray(p)?p:(p.version===2?p.conditions.every(cond):cond(p))?p.yes:p.no)}return vals.total};
for(const [l,c] of Object.entries(cases))for(const mode of ['progressive','flat']){
 test('natural '+mode+' prose compiles audited exact graph '+l,async()=>{
  const text=prompt(c,mode),d=parseGenerationDeclarations(text,l);assert(!d.questions,JSON.stringify(d));assert(d.hasNatural);assert.equal(d.programs.plans.length,1);const graph=d.programs.plans[0].graph;
  assert.deepEqual(graph.inputs[0].domain,{kind:'integer',min:0,max:100});assert.deepEqual(identifyTieredGraph(graph),{language:l,mode,currency:'EUR',bands:[{threshold:3,rate:5},{threshold:8,rate:3},{threshold:null,rate:2}]});
  const result=await gen(text,l);assert.equal(result.status,'draft',JSON.stringify(result.questions));assert(!result.publicationAuthorized);assert(!result.businessIntelligence?.paymentsEnabled);const files=result.result.project.files;
  const g=programState(files,c.path).records[0].graph;assert.deepEqual(g,graph);assert(inspectPublicationSource(files,c.path).ok);
  for(let n=0;n<=100;n++){const expected=mode==='progressive'?Math.min(n,3)*5+Math.max(0,Math.min(n,8)-3)*3+Math.max(0,n-8)*2:n*(n<=3?5:n<=8?3:2);assert.equal(evaluate(g,n),expected)}
 });
}
test('nontranslated decimal values and explicit destination preserve independent page journeys',async()=>{
 const p='Create a website for a print studio. Two pages: Home, Prices. No online payments.\nVisitors enter a decimal number of hours from 0 to 20. The first 2.5 hours cost 4.5 euros each; the next 3.5 hours cost 3 euros each; the remaining hours cost 1.25 euros each. Show it on the "Prices" page.\nVisitor journey: Home → Prices';
 const r=await gen(p,'en');assert.equal(r.status,'draft',JSON.stringify(r.questions));const f=r.result.project.files,g=programState(f,'prices.html').records[0].graph;
 assert.deepEqual(g.inputs[0].domain,{kind:'decimal',min:0,max:20});assert.equal(evaluate(g,7),23);assert.match(f['index.html'],/class="xs-journey-link" href="prices.html"/u);
});
const e=cases.en,s=cases.sq,f=cases.fr,p=prompt(e),bad=[
 ['en',p.replace('from zero to one hundred','from zero to lots')],
 ['en',p.replace('The first three','The first zero')],
 ['en',p.replace('The first three','The first 2.5')],
 ['en',p.replace('five euros each','five USD each')],
 ['en',p.replace('the next five hours cost three euros each;', '')],
 ['en',p.replace('the remaining hours cost two euros each.','')],
 ['en',p.replace('the remaining hours','the remaining days')],
 ['en',p.replace('the remaining hours cost two euros each','the remaining hours cost two euros per day')],
 ['en',p.replace('the remaining hours cost two euros each','the remaining hours cost negative two euros each')],
 ['en',p+' Apply a 10% discount.'],
 ['en',p+' Add 20% VAT.'],
 ['en',p+' No interactive tools.'],
 ['en',p.replace('from zero to one hundred','from zero to eight')],
 ['en',prompt(e,'flat').replace('for over eight','for over seven')],
 ['en',prompt(e,'flat').replace('for all hours','for all days')],
 ['en',prompt(e,'flat').replace('for all hours','')],
 ['sq',prompt(s).replace('dy euro secila','dy USD secila')],
 ['fr',prompt(f).replace('cent.','huit.')],
 ['fr',prompt(f,'flat').replace('plus de huit','plus de sept')]
];
// A two-tier progressive schedule is valid; the explicit skipped-next clause
// is not inherently malformed, so test duplicate first instead.
bad[4]=['en',p.replace('the next five','the first five')];
for(const [i,[language,text]] of bad.entries())test('malformed or unsupported prose must clarify before core '+i,async()=>{
 let calls=0;const r=await generateFromPrompt({name:'QA',prompt:text,language},{interpret:async()=>{calls++;throw Error()},plan:async()=>{calls++;throw Error()}});assert.equal(r.status,'clarification_required',JSON.stringify(r));assert.equal(calls,0);assert(!r.publicationAuthorized);
});
test('literal content and previously supported ordinary single-rate calculator remain unchanged',()=>{
 const copy='Create a website for a museum.\nText: The first three hours cost five euros each.\nHeadline: "The next five hours cost three euros each."';
 const d=parseGenerationDeclarations(copy,'en');assert.equal(d.basePrompt,copy);assert.equal(d.programs.plans.length,0);
 const old='Create a website for a museum. Visitors enter the number of tickets. Each ticket costs five euros. Show the total.';
 const r=parseGenerationDeclarations(old,'en');assert(!r.questions);assert.equal(r.programs.plans.length,1);assert.equal(identifyTieredGraph(r.programs.plans[0].graph),null);
});
test('admission, private storage, publication backend preflight and memory share the lowered source',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v141-')),config={directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:input=>generateFromPrompt(input,transport)};
 let rt=await createPersistentRuntime(config);const {server}=createPersistentGateway({runtime:rt});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const post=(p,l)=>fetch(origin+'/projects',{method:'POST',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify({name:'QA V14.1',prompt:p,language:l})});
 assert.equal((await post(p+' Add VAT.','en')).status,422);assert.equal((await rt.list('owner')).length,0);
 const response=await post(prompt(s),'sq');assert.equal(response.status,201,await response.clone().text());const id=(await response.json()).job.id;
 const files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
 const saved=await rt.getVersion('owner',id,1);assert(identifyTieredGraph(programState(saved.files,s.path).records[0].graph));assert(saved.memory.origin.excluded.includes('payments'));assert(saved.memory.decisionMemory.entries[0].programs.some(x=>x.tierSchedule?.bands[1].rate===3&&!x.tierRecallable));assert.equal((await fetch(origin+'/sites/'+id+'/'+s.path)).status,404);
 const check=await rt.checkPublication('owner',id,{sourceRevision:1,operationsRevision:0,expectedRelease:null,indexable:false,includeCatalog:false,includeOrders:false});assert(check.ready,JSON.stringify(check.issues));
 await rt.flushTraffic();const reopened=await createPersistentRuntime(config);assert.deepEqual((await reopened.getVersion('owner',id,1)).files,files);await reopened.flushTraffic();
});
test('natural conjunctions and synonymous pricing verbs lower to the identical graph',async()=>{
 const original=prompt(e),variant=original.replace('cost five euros each; the next five hours cost three euros each; the remaining','are charged at five euros per hour, the next five hours are billed at three euros each and the remaining');
 const a=await gen(original,'en'),b=await gen(variant,'en');assert.equal(b.status,'draft',JSON.stringify(b.questions));
 assert.deepEqual(programState(a.result.project.files,e.path).records[0].graph,programState(b.result.project.files,e.path).records[0].graph);
});
test('natural request coexists with separately declared typed program and clarification protects unspecified bounds',async()=>{
 const p=prompt(e)+'\nInteractive tool: Materials\nFields: Units [integer 1..100]; Rate [decimal 0..50]\nResults: Base = Units * Rate; Total = Base + 5\nTool page: Home';
 const r=await gen(p,'en');assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(programState(r.result.project.files,'index.html').ok);assert.equal(programState(r.result.project.files,'index.html').records.length,1);assert.equal(programState(r.result.project.files,e.path).records.length,1);
 for(const x of [prompt(e).replace(e.anchor,'Visitors enter the number of hours.'),prompt(e)+'\nVAT: 20%',prompt(e).replace('cost five euros each','could cost about five euros each')]){
  assert(parseGenerationDeclarations(x,'en').questions);
 }
});
test('new sectors, units and different band counts produce genuinely different arithmetic',async()=>{
 const prompts=[
 ['en','Create a website for a print shop. Two pages: Home, Prices. No online payments. Customers enter a whole number of copies from 0 to 90. The first 20 copies cost 1.5 euros each; the remaining copies cost 0.75 euros each. Show it on the Prices page.','prices.html',21,30.75],
 ['sq','Krijo website për një muze. Dy faqe: Kreu, Çmimet. Pa pagesa online. Vizitorët vendosin një numër të plotë biletash nga zero deri në njëqind. Të parat dhjetë bileta kushtojnë gjashtë euro secila; të mbetura bileta kushtojnë katër euro secila. Shfaqe në faqen Çmimet.','cmimet.html',12,68],
 ['fr','Créez un site professionnel pour une maison d’hôtes. Deux pages: Accueil, Tarifs. Sans paiements en ligne. Les clients saisissent un nombre entier de nuits de zéro à nonante. Les deux premières nuits coûtent trente euros chacune; les huit nuits suivantes coûtent vingt euros chacune; les nuits restantes coûtent dix euros chacune. Affichez l’estimation sur la page Tarifs.','tarifs.html',11,230]
 ];
 for(const [l,p,path,n,expected] of prompts){const r=await gen(p,l);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert.equal(evaluate(programState(r.result.project.files,path).records[0].graph,n),expected)}
});
