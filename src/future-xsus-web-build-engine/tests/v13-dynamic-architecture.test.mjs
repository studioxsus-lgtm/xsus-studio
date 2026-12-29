import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseDynamicArchitecture,compileDynamicArchitecture,verifyDynamicArchitecture} from '../dynamic-architecture.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {ordersAllowed} from '../requirement-policy.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

export const transport={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
export const cases=[
 ['en','Create a website for a museum. Four pages: Home, Exhibitions, Gallery, Contact. No online payments.','Visitor journey: Home → Exhibitions → Contact\nVisitor journey: Home → Gallery → Contact','Visitor journey: Home → Contact → Gallery → Exhibitions'],
 ['sq','Krijo website për një muze. Katër faqe: Kreu, Ekspozitat, Galeria, Kontakti. Pa pagesa online.','Rrugëtimi i vizitorit: Kreu → Ekspozitat → Kontakti\nRrugëtimi i vizitorit: Kreu → Galeria → Kontakti','Rrugëtimi i vizitorit: Kreu → Kontakti → Galeria → Ekspozitat'],
 ['fr','Créez un site professionnel pour un musée. Quatre pages: Accueil, Expositions, Galerie, Contact. Sans paiements en ligne.','Parcours du visiteur : Accueil → Expositions → Contact\nParcours du visiteur : Accueil → Galerie → Contact','Parcours du visiteur : Accueil → Contact → Galerie → Expositions']
];
const generate=(prompt,language='en')=>generateFromPrompt({name:'QA V13.2',prompt,language},transport);
const path=o=>o.result.plan.design.siteArchitecture;
const edges=o=>Object.fromEntries(Object.entries(path(o).pages).map(([p,g])=>[p,g.flatMap(s=>s.links.map(l=>l.path))]));
for(const [language,base,branch,linear] of cases){
 test('branching and linear visitor flows compile different real route graphs '+language,async()=>{
  const a=await generate(base+'\n'+branch,language),b=await generate(base+'\n'+linear,language);
  for(const o of [a,b]){assert.equal(o.status,'draft',JSON.stringify(o.questions));assert(!o.publicationAuthorized);const files=o.result.project.files;assert(verifyDynamicArchitecture(files,path(o)));assert.equal(Object.keys(files).filter(p=>p.endsWith('.html')).length,4);for(const p of Object.keys(files).filter(p=>p.endsWith('.html')))assert(inspectPublicationSource(files,p).ok,p);assert(!ordersAllowed(files)||!websiteFeatures(files).catalog);}
  assert.equal(edges(a)['index.html'].length,2);assert.equal(edges(b)['index.html'].length,1);assert.notDeepEqual(edges(a),edges(b));assert.deepEqual(websiteFeatures(a.result.project.files),websiteFeatures(b.result.project.files));
  const [first,second]=edges(a)['index.html'];assert.deepEqual(edges(a)[first],edges(a)[second]);assert(!Object.hasOwn(edges(a),edges(a)[first][0]));
  assert.match(a.result.project.files['index.html'],/xs-journey-cards/);assert.match(b.result.project.files['index.html'],/xs-journey-action/);
  const tampered={...a.result.project.files,'index.html':a.result.project.files['index.html'].replace('class="xs-journey-link"','class="removed"')};assert(!verifyDynamicArchitecture(tampered,path(a)));
 });
}
const base=cases[0][1];
for(const extra of [
 'Visitor journey: Home',
 'Visitor journey: Home → Home',
 'Visitor journey: Home → https://example.com',
 'Visitor journey: Home → Missing',
 'Visitor journey: Home → Gallery\nVisitor journey: Gallery → Contact\nVisitor journey: Contact → Home',
 'Visitor journey: Home → Gallery\nNo extra sections.',
 'Visitor journey: Home → Gallery\nOn page "Home", introduce "Story" with "Text".'
])test('reject invalid or conflicting graph '+extra,async()=>{const r=await generate(base+'\n'+extra);assert.equal(r.status,'clarification_required',JSON.stringify(r.questions));assert(!r.publicationAuthorized)});
test('merged routes share edges only once, reject ambiguous titles and excess branching',()=>{
 const pages=[{title:'Home',path:'index.html'},...['A','B','C','D'].map(x=>({title:x,path:x.toLowerCase()+'.html'}))];
 const decl=routes=>({routes});
 assert.deepEqual(compileDynamicArchitecture(decl([['Home','A','B'],['Home','A','C']]),pages).pages['index.html'][0].links.map(l=>l.path),['a.html']);
 assert(compileDynamicArchitecture(decl([['Home','A'],['Home','B'],['Home','C'],['Home','D']]),pages).questions);
 assert(compileDynamicArchitecture(decl([['Home','A']]),[...pages,{title:'A',path:'other.html'}]).questions);
});
test('understands natural sequence separators in all three languages',()=>{
 for(const [language,header,sep] of [['en','Visitor journey',', then '],['sq','Rruga e vizitorit',', pastaj '],['fr','Parcours visiteur',', puis ']]){
  const chain=['A','B','C'];assert.deepEqual(parseDynamicArchitecture('Website\n'+header+': '+chain.join(sep),language).routes,[chain]);
 }
});
test('custom page titles drive the graph independently of the sector template',async()=>{
 const p='Create a website for a design studio. Four pages: Home, Materials, Process, Studio Notes. No online payments.\nVisitor journey: Home → Materials → Studio Notes\nVisitor journey: Home → Process → Studio Notes';
 const r=await generate(p);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(verifyDynamicArchitecture(r.result.project.files,path(r)));
 const files=r.result.project.files;assert.equal(Object.keys(files).filter(p=>p.endsWith('.html')).length,4);
 assert.deepEqual(path(r).pages['index.html'][0].links.map(x=>x.label),['Materials','Process']);
});
test('declarations are isolated from core prompts and preserve unrelated labeled text',async()=>{
 const p=base+'\n'+cases[0][2],clean=parseDynamicArchitecture(p).prompt;assert.equal(clean,base);
 let reviewed;
 const r=await generateFromPrompt({prompt:p,name:'QA',language:'en'},{...transport,interpret:async request=>{reviewed=request.prompt;return transport.interpret(request)}});
 assert.equal(r.status,'draft');assert(!reviewed.includes('Visitor journey:'));assert.equal(parseDynamicArchitecture('Text: Visitor journey: Home → Gallery').routes.length,0);
});
test('branching flow preserves V13.1 order exclusion, catalogue and actual inventory',async()=>{
 const prompt='Create a website for a ceramics shop. Four pages: Home, Products, About, Contact. I want customers to be able to browse products, but not place orders or pay online.\nVisitor journey: Home → Products → Contact\nVisitor journey: Home → About → Contact';
 const r=await generate(prompt);assert.equal(r.status,'draft',JSON.stringify(r.questions));assert(verifyDynamicArchitecture(r.result.project.files,path(r)));assert(websiteFeatures(r.result.project.files).catalog);assert(!ordersAllowed(r.result.project.files));assert(!r.businessIntelligence.paymentsEnabled);
});
test('authenticated HTTP generation persists exact architecture privately and survives restart',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-v132-'));const config={directory,verifyIdentity:async token=>['owner','other'].includes(token)?{id:token}:null,generate:input=>generateFromPrompt(input,transport)};
 let rt=await createPersistentRuntime(config);const {server}=createPersistentGateway({runtime:rt});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await rt.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const post=(prompt)=>fetch(origin+'/projects',{method:'POST',headers:{Authorization:'Bearer owner','Content-Type':'application/json'},body:JSON.stringify({name:'QA V13.2',language:'en',prompt})});
 for(const extra of ['Visitor journey: Home','Visitor journey: Home → Missing','Visitor journey: Home → Gallery\nVisitor journey: Gallery → Home']){
  const r=await post(base+'\n'+extra);assert.equal(r.status,422,await r.clone().text());assert.equal((await rt.list('owner')).length,0);
 }
 const prompt=base+'\n'+cases[0][2],r=await post(prompt);assert.equal(r.status,201,await r.clone().text());const id=(await r.json()).job.id;
 const files=importArchive((await rt.download('owner',id)).archive).files;await rt.saveVersion('owner',id,files,0);
 const ref=await generate(prompt);assert(verifyDynamicArchitecture(files,path(ref)));assert.equal((await fetch(origin+'/sites/'+id+'/index.html')).status,404);
 await assert.rejects(rt.getVersion('other',id,1),/Not found/);await rt.flushTraffic();
 const reopened=await createPersistentRuntime(config);assert.deepEqual((await reopened.getVersion('owner',id,1)).files,files);await reopened.flushTraffic();
});
