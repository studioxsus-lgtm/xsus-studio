import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {editWebsiteContextually} from '../contextual-edit.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {importArchive} from '../archive-import.mjs';
import {navigationOrder,resolveNavigationOrdinal} from '../navigation-context.mjs';
import {parseHistoricalEdit,prepareHistoricalEdit} from '../historical-context-edit.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
const transport={interpret:async request=>({contractVersion:'1.0.0',status:'ready',prompt:request.prompt}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Home'}]}]}})};
const fixtures={
 en:'Build a museum website with three pages: Home, Visits, Contact. No online payments.',
 sq:'Krijo website për muze me tri faqe: Kreu, Vizitat, Kontakt. Pa pagesa online.',
 fr:'Créez un site de musée avec trois pages: Accueil, Visites, Contact. Sans paiements en ligne.'
};
const generate=async(language,prompt=fixtures[language])=>(await generateFromPrompt({name:'QA History',prompt,language},transport)).result.project.files;
const scenarios=[
 ['en','Make the second page more elegant','visits.html','Change the heading on page Home to "New heading"','Restore the heading on page Home from version 1'],
 ['sq','Bëje faqen e dytë më elegante','vizitat.html','Ndrysho titullin kryesor e faqes Kreu në "Titulli i ri"','Rikthe titullin kryesor të faqes Kreu nga versioni 1'],
 ['fr','Rendez la deuxième page plus élégante','visites.html','Modifiez le titre principal de la page Accueil en "Nouveau titre"','Restaurez le titre principal de la page Accueil depuis la version 1']
];
for(const [lang,style,maybePath,edit,restore] of scenarios)test('navigation order + historical text node in '+lang,async()=>{
 const original=await generate(lang),order=navigationOrder(original);assert.equal(order.length,3);assert.equal(order[0],'index.html');
 const second=order[1];assert(second!==order[2]);assert.equal(resolveNavigationOrdinal(original,{en:'second',sq:'e dytë',fr:'deuxième'}[lang]),second);
 const styled=editWebsiteContextually(style,original,lang);assert.equal(styled.operations[0].path,second);assert.match(styled.files[second],/xs-assistant-page-elegant/);
 const changed=editWebsiteContextually(edit,styled.files,lang);const req=parseHistoricalEdit(restore,lang);assert.equal(req.revision,1);
 const result=prepareHistoricalEdit({request:req,current:changed.files,previous:original,language:lang,revision:3});
 assert.equal(result.restoredFrom,1);assert.equal(result.files['index.html'],original['index.html']);
 assert.equal(result.files[second],changed.files[second]);assert.equal(result.files['design.css'],changed.files['design.css']);
});
test('ordinal follows actual menu reorder and refuses duplicate, partial or ambiguous navigation',async()=>{
 const f=await generate('en'),before=navigationOrder(f);
 const reordered=editWebsiteContextually('Move page Contact before page Visits',f,'en').files;
 assert.notDeepEqual(navigationOrder(reordered),before);
 assert.equal(editWebsiteContextually('Make the second page more elegant',reordered,'en').operations[0].path,'contact.html');
 const broken={...f,'index.html':f['index.html'].replace(/<a href="visits.html"[^>]*>[^<]*<\/a>/i,'')};
 assert.equal(navigationOrder(broken),null);assert.equal(resolveNavigationOrdinal(broken,'second'),null);
});
test('authenticated history retrieval, candidate receipt, restart, and stale/cross-project denial',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-history-edit-'));const opts={directory,verifyIdentity:async token=>token==='a'||token==='b'?{id:'owner'}:token==='other'?{id:'other'}:null,generate:input=>generateFromPrompt(input,transport),regenerate:input=>createCoreRegeneration({transport,name:input.name,language:input.language})({...input,revision:input.expectedRevision})};
 let runtime=await createPersistentRuntime(opts);
 t.after(async()=>{await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('a',{name:'QA History',language:'en',prompt:fixtures.en}),id=created.job.id;
 const f=importArchive((await runtime.download('a',id)).archive).files;await runtime.saveVersion('a',id,f,0);
 const propose=(files,revision,prompt,token='a')=>runtime.proposeVersion(token,id,{name:'QA History',language:'en',expectedRevision:revision,prompt,files,executionAllowed:false});
 const first=await propose(f,1,'Change the heading on page Home to "Updated heading"');
 await runtime.saveVersion('a',id,first.files,1,first.proposalId);
 const style=await propose(first.files,2,'Make the second page more elegant');
 await runtime.saveVersion('a',id,style.files,2,style.proposalId);
 runtime=await createPersistentRuntime(opts);
 const gateway=createPersistentGateway({runtime,maxBodyBytes:1048576});await new Promise(r=>gateway.server.listen(0,'127.0.0.1',r));t.after(()=>new Promise(r=>{gateway.server.close(r);gateway.server.closeAllConnections()}));
 const base='http://127.0.0.1:'+gateway.server.address().port+'/projects/'+id;
 const call=(suffix,body,token='b')=>fetch(base+suffix,{method:body?'POST':'GET',headers:{Authorization:'Bearer '+token,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const req={name:'QA History',language:'en',expectedRevision:3,prompt:'Restore the heading on page Home from version 1',files:style.files,executionAllowed:false};
 assert.equal((await call('/regenerate',req,'other')).status,404);
 assert.equal((await call('/regenerate',{...req,expectedRevision:2})).status,409);
 assert.equal((await call('/regenerate',{...req,prompt:'Restore the heading on page Home from version 99'})).status,422);
 const response=await call('/regenerate',req);assert.equal(response.status,200,await response.clone().text());const prop=await response.json();assert.equal(prop.restoredFrom,1);
 assert.equal(prop.files['index.html'],f['index.html']);assert.equal(prop.files['design.css'],style.files['design.css']);assert.equal(prop.files[navigationOrder(f)[1]],style.files[navigationOrder(f)[1]]);
 assert.equal((await runtime.listVersions('a',id)).revision,3);
 assert.equal((await call('/versions',{expectedRevision:3,proposalId:prop.proposalId,files:{...prop.files,'index.html':style.files['index.html']}})).status,409);
 assert.equal((await call('/versions',{expectedRevision:3,proposalId:prop.proposalId,files:prop.files})).status,201);
 const saved=await (await call('/versions/4')).json();assert.equal(saved.memory.lastChange.restoredFrom,1);assert.equal(saved.memory.lastChange.kind,'targeted-edit');assert.equal(saved.memory.lastChange.changedPaths.length,1);
 assert.equal(saved.files['index.html'],f['index.html']);
});
test('history restore rejects a different section identity, missing page and no-op',async()=>{
 const f=await generate('en');const req=parseHistoricalEdit('Restore the heading on page Home from version 1','en');
 const changed=editWebsiteContextually('Change the heading on page Home to "New heading"',f,'en').files;
 for(const previous of [{...f,'index.html':f['index.html'].replaceAll('section-0','different-section').replace('id="home"','id="different-home"')},Object.fromEntries(Object.entries(f).filter(([p])=>p!=='index.html')),changed]){
  assert.throws(()=>prepareHistoricalEdit({request:req,current:changed,previous,language:'en',revision:2}),/Clarification required/);
 }
});
test('historical paragraph restores exact escaped owner text, not markup or other page code',async()=>{
 const base=await generate('en');
 const old=editWebsiteContextually('Add page "Archive": "A & B: historical text." ',base,'en').files;
 const newer=editWebsiteContextually('Change the text on page Archive to "New text."',old,'en').files;
 const request=parseHistoricalEdit('Restore the paragraph on page Archive from version 2','en');
 const result=prepareHistoricalEdit({request,current:newer,previous:old,language:'en',revision:3});
 assert.equal(result.files['archive.html'],old['archive.html']);
 assert.equal(result.files['index.html'],newer['index.html']);
 assert.equal(result.files['design.css'],newer['design.css']);
});
