import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseComponents,componentState,prepareComponentAddition} from '../component-synthesis.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {createInteractiveBehaviorPlan} from '../filter-behavior.mjs';
import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
const transport={interpret:async request=>({contractVersion:'1.0.0',status:'ready',prompt:request.prompt}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
const base='Create a website for a museum with two pages: Home, Visits. No online payments.';
const components='FAQ component: Visitor questions\nQuestion: Does it require reservation? | Ask the owner.\nQuestion: Where are tickets? | Ask on arrival.\nComponent page: Visits\nComparison table: Tickets\nColumns: Type | Price\nRow: Adult | 10 EUR\nRow: Child | 5 EUR\nComponent page: visits.html\nContact component: Ask the museum\nComponent page: visits.html';
const generate=async(prompt=base,language='en')=>{const r=await generateFromPrompt({name:'QA Museum',prompt,language},transport);assert.equal(r.status,'draft',JSON.stringify(r.questions));return r.result.project.files};
for(const [lang,prompt,data] of [
 ['en',base,components],
 ['sq','Krijo website për muze me dy faqe: Kreu, Vizitat. Pa pagesa online.','Komponent FAQ: Pyetjet\nPyetje: A duhen bileta? | Pyet pronarin.\nFaqja e komponentit: Kreu\nTabelë krahasimi: Biletat\nKolonat: Lloji | Çmimi\nRreshti: I rritur | 10 EUR\nRreshti: Fëmijë | 5 EUR\nFaqja e komponentit: Kreu\nKomponent kontakti: Na pyet\nFaqja e komponentit: Kreu'],
 ['fr','Créez un site de musée avec deux pages: Accueil, Visites. Sans paiements en ligne.','Composant FAQ : Questions\nQuestion : Faut-il réserver ? | Contactez le propriétaire.\nPage du composant : Accueil\nTableau comparatif : Billets\nColonnes : Type | Prix\nLigne : Adulte | 10 EUR\nLigne : Enfant | 5 EUR\nPage du composant : Accueil\nComposant contact : Contactez-nous\nPage du composant : Accueil']
])test('generates exact multilingual native components, publication compatible: '+lang,async()=>{
 const f=await generate(prompt+'\n'+data,lang),path=lang==='en'?'visits.html':'index.html';
 const state=componentState(f,path);assert(state.ok);assert.deepEqual(state.blocks.map(b=>b.kind),['faq','table','contact']);assert.equal(state.blocks[1].rows.length,2);
 assert.equal(inspectPublicationSource(f,path).ok,true);assert.match(f[path],/<details><summary>/);assert.match(f[path],/<th scope="col">/);assert.match(f[path],/<button type="submit" disabled>/);
 const plan=createInteractiveBehaviorPlan(f,path);assert.deepEqual(plan.summary,{version:3,calculators:0,filters:0,components:3,caseCount:12,sourceProblems:0,inconclusive:0});
 assert(!Object.keys(f).some(k=>k.includes('component.js')));
});
test('adds only exact pages and stylesheet, rejects duplicates, invalid data, unsafe source and excluded forms',async()=>{
 const original=await generate(),before=JSON.stringify(original),r=prepareComponentAddition(original,components,'en');
 assert.equal(r.operations.length,3);assert.equal(r.files['index.html'],original['index.html']);assert.equal(r.files['xs-brief.js'],original['xs-brief.js']);assert(r.files['design.css'].startsWith(original['design.css']));assert.equal(JSON.stringify(original),before);
 assert.throws(()=>prepareComponentAddition(r.files,components,'en'),/Clarification required/);
 for(const cmd of ['Comparison table: Tickets\nColumns: A | B\nRow: 1','FAQ component: Empty','FAQ component: Invalid\nQuestion: X | <script>bad</script>','Contact component: Ask\nComponent page: Missing','FAQ component: Questions\nQuestion: Q | A\nComponent page: Visits\nDelete all pages'])assert.throws(()=>prepareComponentAddition(original,cmd,'en'),/Clarification required/,cmd);
 const blocked=await generate(base+' No contact forms.');assert.throws(()=>prepareComponentAddition(blocked,'Contact component: Ask\nComponent page: Visits','en'),/Clarification required/);
 const tampered={...r.files,'visits.html':r.files['visits.html'].replace('<th scope="col">','<th>')};assert.equal(inspectPublicationSource(tampered,'visits.html').ok,false);
 assert.equal(parseComponents('Add comparison table','en').status,'clarification_required');
});
test('exact authenticated proposal, private preview, public contact route and owner data use real local HTTP',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-component-'));let forged=false;
 const opts={directory,verifyIdentity:async token=>token==='owner'?{id:token}:token==='other'?{id:token}:null,generate:input=>generateFromPrompt(input,transport),regenerate:async input=>{const r=await createCoreRegeneration({transport,name:input.name,language:input.language})({...input,revision:input.expectedRevision});if(forged)r.files['index.html']=r.files['index.html'].replace('</main>','<p>Not authorized</p></main>');return r}};
 const runtime=await createPersistentRuntime(opts),{server}=createPersistentGateway({runtime});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',{name:'QA Museum',language:'en',prompt:base}),id=created.job.id;const f=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,f,0);
 const req={name:'QA Museum',language:'en',files:f,expectedRevision:1,prompt:components,executionAllowed:false};
 forged=true;await assert.rejects(runtime.proposeVersion('owner',id,req),/Invalid component edit proposal/);forged=false;
 await assert.rejects(runtime.proposeVersion('other',id,req));const r=await runtime.proposeVersion('owner',id,req);assert.equal((await runtime.listVersions('owner',id)).revision,1);
 await runtime.saveVersion('owner',id,r.files,1,r.proposalId);
 const host='http://127.0.0.1:'+server.address().port,project='/projects/'+id,site='/sites/'+id+'/';
 const call=(path,data,token='owner')=>fetch(host+path,{method:data?'POST':'GET',headers:{Authorization:'Bearer '+token,Connection:'close',...(data?{'Content-Type':'application/json'}:{})},...(data?{body:JSON.stringify(data)}:{})});
 const input={sourceRevision:2,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
 const pre=await call(project+'/publication/preview',{...input,paths:['index.html','visits.html']});assert.equal(pre.status,200,await pre.clone().text());const preview=await pre.json();const page=preview.pages[1];assert.equal(page.behavior.version,3);assert.equal(page.behavior.caseCount,12);assert.match(page.html,/xsus-behavior-v3/);assert.match(page.html,/button type="submit" disabled/);assert.match(page.html,/form-action 'none'/);assert.equal((await call(site+'visits.html')).status,404);
 const pub=await call(project+'/publication',{...input,action:'publish',approved:true});assert.equal(pub.status,200,await pub.clone().text());const release=await pub.json();assert(release.features.contact);assert.equal(release.features.orders,false);
 const html=await(await call(site+'visits.html')).text();assert.match(html,/button type="submit">/);assert.doesNotMatch(html,/xsus-behavior-v3/);assert.match(html,/<table>/);assert.match(html,/<details><summary>/);
 const requestId=/name="requestId" value="([^"]+)"/.exec(html)[1];const payload={release:release.release,requestId,name:'QA Visitor',email:'qa@example.invalid',message:'Question from native component'};
 const reply=await fetch(host+site+'contact',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams(payload)});assert.equal(reply.status,200,await reply.clone().text());
 const owner=await runtime.getOperations('owner',id);assert.equal(owner.contacts.length,1);assert.equal(owner.contacts[0].message,payload.message);assert.doesNotMatch(await reply.text(),/qa@example.invalid/);
 await assert.rejects(runtime.getOperations('other',id));await call(project+'/publication',{...input,action:'unpublish',expectedRelease:release.release});assert.equal((await call(site+'visits.html')).status,404);
});
test('natural request adds the real existing contact backend component to an exact page',async()=>{
 const original=await generate();
 for(const [lang,prompt] of [['en','Add a contact form on page Visits'],['sq','Shto një formular kontakti në faqen Visits'],['fr','Ajoutez un formulaire de contact sur la page Visits']]){
  const r=prepareComponentAddition(original,prompt,lang);assert.equal(r.operations[0].kind,'add-contact-component');assert.equal(r.operations[0].path,'visits.html');assert.equal(componentState(r.files,'visits.html').blocks[0].kind,'contact');
 }
});
