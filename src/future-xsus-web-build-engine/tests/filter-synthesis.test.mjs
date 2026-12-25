import {test} from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {createHash} from 'node:crypto';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseFilterLists,filterScript,filterSourceState,filterAnalysis} from '../filter-synthesis.mjs';
import {inspectPublicationSource,publicCsp} from '../publication.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
const software={interpret:async request=>({contractVersion:'1.0.0',status:'ready',prompt:request.prompt}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
const fixtures={
 en:['Build a museum website with two pages: Home, Contact. No online payments.','Filter list: Exhibitions\nEntry: Paintings | Art | Gallery collection\nEntry: Coins | History | Historical collection\nEntry: Sculptures | Art | Stone collection\nFilter list page: index.html'],
 sq:['Krijo website për muze me dy faqe: Kreu, Kontakt. Pa pagesa online.','Lista me filtra: Ekspozitat\nArtikull: Piktura | Arti | Koleksioni i pikturave\nArtikull: Monedha | Historia | Koleksioni i monedhave\nArtikull: Skulptura | Arti | Koleksioni i gurit\nFaqja e listës: index.html'],
 fr:['Créez un site de musée avec deux pages: Accueil, Contact. Sans paiements en ligne.','Liste filtrable: Expositions\nEntrée: Peintures | Art | Collection de peintures\nEntrée: Monnaies | Histoire | Collection historique\nEntrée: Sculptures | Art | Collection de pierre\nPage de la liste: index.html']
};
const generate=(language,prompt=fixtures[language].join('\n'))=>generateFromPrompt({name:'QA Filters',language,prompt},software);
for(const language of ['en','sq','fr'])test('custom filter component preserves exact supplied entries and trusted source '+language,async()=>{
 const r=await generate(language);assert.equal(r.status,'draft',JSON.stringify(r.questions));const {files,manifest}=r.result.project;
 assert.equal(files['xs-filter.js'],filterScript);assert.equal(manifest.find(m=>m.path==='xs-filter.js').sha256,createHash('sha256').update(filterScript).digest('hex'));
 assert.deepEqual(filterAnalysis(files).map(p=>p.rows),[3]);assert.equal(filterSourceState(files,'index.html').ok,true);assert(inspectPublicationSource(files,'index.html').ok);
 assert(!files['contact.html'].includes('data-xs-filter'));assert(r.result.project.validation.valid);
});
function mockBox(rows){
 const listeners={},q={value:'',addEventListener:(event,fn)=>listeners.q=fn},category={value:'all',addEventListener:(event,fn)=>listeners.category=fn},out={textContent:''};
 const cards=rows.map(([key,textContent])=>({textContent,hidden:false,getAttribute:()=>key}));
 const box={querySelector:s=>s.includes('query')?q:s.includes('category')?category:out,querySelectorAll:()=>cards};
 return {box,q,category,out,cards,listeners};
}
test('real trusted JavaScript combines category and accent-insensitive search, no-results and independent components',()=>{
 const first=mockBox([['c1','École Art'],['c2','Monnaies Histoire'],['c1','Sculptures Art']]),second=mockBox([['c1','First'],['c2','Second']]);
 runInNewContext(filterScript,{document:{querySelectorAll:()=>[first.box,second.box]}});
 assert.equal(first.out.textContent,'3 / 3');first.category.value='c1';first.listeners.category();assert.equal(first.out.textContent,'2 / 3');
 first.q.value='ecole';first.listeners.q();assert.equal(first.out.textContent,'1 / 3');assert.equal(first.cards[0].hidden,false);
 first.q.value='missing';first.listeners.q();assert.equal(first.out.textContent,'0 / 3');assert(first.cards.every(c=>c.hidden));assert.equal(second.out.textContent,'2 / 2');
 first.q.value='';first.category.value='all';first.listeners.category();assert.equal(first.out.textContent,'3 / 3');
 assert(!/\b(?:fetch|eval|localStorage|innerHTML|XMLHttpRequest)\b/.test(filterScript));
});
test('missing categories, invalid entries, exclusions and unknown routes ask for clarification',async()=>{
 for(const prompt of [fixtures.en[0]+'\nFilter list: One\nEntry: One | Cat | A',fixtures.en.join('\n')+'\nEntry: wrong',fixtures.en.join('\n').replace('index.html','missing.html'),fixtures.en.join('\n').replace('No online payments.','No online payments. No filter list.'),'Create a website. Add a filter list.']){
  const r=await generate('en',prompt);assert.equal(r.status,'clarification_required',prompt);assert(r.questions.length);
 }
});
test('altered runtime, markers or category options fail the publication gate',async()=>{
 const f=(await generate('en')).result.project.files;
 for(const changes of [{'xs-filter.js':'alert(1)'},{'index.html':f['index.html'].replace('<script src="xs-filter.js" defer></script>','')},{'index.html':f['index.html'].replace('value="c1"','value="c7"')},{'index.html':f['index.html'].replace('data-xs-filter-key="c1"','data-xs-filter-key="missing"')},{'index.html':f['index.html'].replace('</main>','<select><option>Unknown</option></select></main>')}])assert(!inspectPublicationSource({...f,...changes},'index.html').ok,JSON.stringify(changes).slice(0,200));
});
test('authenticated proposal adds component, preserves files, and private release renders the exact script',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-filter-'));const opts={directory,verifyIdentity:async token=>token==='a'?{id:'owner'}:token==='other'?{id:'other'}:null,generate:input=>generateFromPrompt(input,software),regenerate:input=>createCoreRegeneration({transport:software,name:input.name,language:input.language})({...input,revision:input.expectedRevision})};const runtime=await createPersistentRuntime(opts);t.after(async()=>{await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('a',{name:'QA',language:'en',prompt:fixtures.en[0]}),id=created.job.id;const f=importArchive((await runtime.download('a',id)).archive).files;await runtime.saveVersion('a',id,f,0);
 const req={name:'QA',language:'en',expectedRevision:1,prompt:fixtures.en[1],files:f,executionAllowed:false};
 await assert.rejects(runtime.proposeVersion('other',id,req),/Not found/);const proposal=await runtime.proposeVersion('a',id,req);assert.deepEqual(proposal.operations,[{kind:'add-filter-list',path:'index.html'}]);assert.equal(proposal.files['contact.html'],f['contact.html']);assert.equal((await runtime.listVersions('a',id)).revision,1);
 await runtime.saveVersion('a',id,proposal.files,1,proposal.proposalId);
 const check={sourceRevision:2,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
 const result=await runtime.checkPublication('a',id,check);assert(result.ready,JSON.stringify(result));const preview=await runtime.previewPublication('a',id,{...check,path:'index.html'});assert(preview.html.includes(filterScript));assert(preview.html.includes('data-xs-filter-category'));assert(preview.html.includes('form-action \'none\''));assert(publicCsp.includes(createHash('sha256').update(filterScript).digest('base64')));
 assert.equal((await runtime.getPublication('a',id)).published,false);
 await assert.rejects(runtime.proposeVersion('a',id,{...req,expectedRevision:2,files:proposal.files,prompt:'Remove section "Exhibitions" on page Home'}),/Clarification required|Invalid contextual target/);
});
