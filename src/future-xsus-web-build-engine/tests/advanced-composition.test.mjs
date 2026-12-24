import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {generateUnifiedProject} from '../pipeline.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {resolveAdvancedDesign,withComposition,withMotion} from '../advanced-composition.mjs';
import {validateProject} from '../quality.mjs';
import {createPublications,publicPage} from '../publication.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
const pages=[
 {path:'index.html',title:'Kreu',sections:[{kind:'hero',title:'Mirë se vini',body:'Përmbajtje e konfirmuar.'},{kind:'cta',title:'Më shumë informacion',body:'Kontrollo faqet.'}]},
 {path:'rooms.html',title:'Dhomat',sections:[{kind:'hero',title:'Dhomat',body:'Përmbajtje e konfirmuar.'},{kind:'features',title:'Llojet',items:[{title:'Dhoma A',body:'80 €'},{title:'Dhoma B',body:'100 €'},{title:'Dhoma C',body:'120 €'}]},{kind:'faq',title:'Pyetjet',items:[{title:'Kur?',body:'Pyet hotelin.'}]}]},
 {path:'contact.html',title:'Kontakti',sections:[{kind:'hero',title:'Kontakti',body:'Informacion i konfirmuar.'}]}
];
const upstream={pages,design:{palette:'studio',layout:'grid',motion:false}};
const adapters=specification=>({interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification})});
const generate=(prompt,language='sq')=>generateFromPrompt({name:'Hotel QA',prompt,language},adapters(upstream));
const examples=[
 ['minimal','sq','Krijo website për hotel me dizajn minimalist dhe animacione të lehta'],
 ['minimal','en','Build a hotel with minimalist design and light animations'],
 ['minimal','fr','Créez un site pour un hôtel avec style minimaliste et animations légères'],
 ['editorial','sq','Krijo website për hotel me dizajn editorial dhe animacione të lehta'],
 ['editorial','en','Build a hotel with editorial design and light animations'],
 ['editorial','fr','Créez un site pour un hôtel avec style éditorial et animations légères'],
 ['showcase','sq','Krijo website për hotel me stil modern dhe animacione të lehta'],
 ['showcase','en','Build a hotel with showcase design and light animations'],
 ['showcase','fr','Créez un site pour un hôtel avec style moderne et animations légères'],
 ['elegant','sq','Krijo website për hotel me dizajn luksoz dhe animacione të lehta'],
 ['elegant','en','Build a hotel with luxury design and light animations'],
 ['elegant','fr','Créez un site pour un hôtel avec style élégant et animations légères']
];
for(const [style,language,prompt] of examples)test('explicit design '+style+' '+language,async()=>{
 const original=structuredClone(upstream),out=await generate(prompt,language);assert.equal(out.status,'draft');
 assert.deepEqual(upstream,original);assert.equal(out.result.plan.design.advancedStyle,style);assert.equal(out.result.plan.design.palette,'coast');assert.equal(out.result.plan.design.motion,true);
 const files=out.result.project.files;
 assert.match(files['design.css'],new RegExp('XSUS composition: '+style));assert.match(files['design.css'],/XSUS motion: on/);
 assert.match(files['design.css'],/prefers-reduced-motion:no-preference/);
 assert.match(files['index.html'],/xs-page-home/);assert.match(files['rooms.html'],/xs-page-rooms/);assert.match(files['contact.html'],/xs-page-contact/);
 for(const price of ['80 €','100 €','120 €'])assert.ok(files['rooms.html'].includes(price));
 assert.equal(validateProject(files).valid,true);assert.equal(out.publicationAuthorized,false);assert.equal(out.result.runtimeConnected,false);
});
test('automatic sector composition and distinct role-specific card layouts',async()=>{
 const out=await generate('Krijo website për hotel');assert.equal(out.result.plan.design.advancedStyle,undefined);
 const css=out.result.project.files['design.css'];
 assert.match(css,/XSUS composition: elegant/);assert.match(css,/\.xs-page-menu main>section \.items/);assert.match(css,/\.xs-page-products,\.xs-page-rooms/);
 assert.match(css,/\.xs-page-contact,\.xs-page-reservations/);assert.match(css,/XSUS motion: off/);
 assert.equal(new Set(['balanced','minimal','editorial','showcase','elegant'].map(style=>withComposition('',style).replace(/XSUS composition: \w+/,'XSUS composition'))).size,5);
});
test('conflicting or negated style does not impose a preference; explicit no motion wins',()=>{
 const design={palette:'studio',motion:true};
 assert.equal(resolveAdvancedDesign('Build a hotel with minimal design and editorial style',design),design);
 assert.equal(resolveAdvancedDesign('Build a hotel, not a minimalist design',design),design);
 assert.deepEqual(resolveAdvancedDesign('Krijo hotel me dizajn editorial, pa animacione',design),{...design,advancedStyle:'editorial',motion:false});
 assert.throws(()=>withComposition('', 'url(evil)'),/Invalid design style/);
});
const transport={interpret:async()=>{throw Error('Unexpected interpretation')},plan:async()=>{throw Error('Unexpected planning')}};
const edit=(files,prompt,language='sq')=>createCoreRegeneration({transport,name:'Hotel QA',language})({files,prompt,revision:4,executionAllowed:false});
const fixture=()=>generateUnifiedProject({name:'Hotel QA',language:'sq',design:{palette:'coast',visualProfile:'hospitality'},pages}).files;
for(const [language,prompt] of [
 ['sq','Ndrysho stilin në minimalist; Aktivizo animacione të lehta'],
 ['en','Change design style to minimalist; Enable subtle animations'],
 ['fr','Changez le style en minimaliste; Activez les animations légères']
])test('existing website can change composition and motion without changing HTML '+language,async()=>{
 const files=fixture(),before=structuredClone(files),out=await edit(files,prompt,language);
 assert.deepEqual(files,before);assert.equal(out.baseRevision,4);assert.deepEqual(Object.keys(out.files).filter(p=>out.files[p]!==files[p]),['design.css']);
 assert.match(out.files['design.css'],/XSUS composition: minimal/);assert.match(out.files['design.css'],/XSUS motion: on/);
 assert.equal((out.files['design.css'].match(/XSUS advanced composition start/g)||[]).length,1);
 assert.match(out.files['design.css'],/--bg:#f8f5ed/);
 assert.equal(out.publicationAuthorized,false);
 const stopped=await edit(out.files,'Çaktivizo animacionet');
 assert.match(stopped.files['design.css'],/XSUS motion: off/);assert.doesNotMatch(stopped.files['design.css'],/XSUS motion: on/);
 await assert.rejects(edit(stopped.files,'Çaktivizo animacionet'),/No changes/);
});
for(const [language,prompt] of [
 ['sq','Vendos seksionin "Llojet" në faqen "Dhomat" në tri kolona'],
 ['en','Set section "Llojet" on page "Dhomat" to three columns'],
 ['fr','Mettez la section « Llojet » sur la page « Dhomat » en trois colonnes']
])test('personalized card-layout section '+language,async()=>{
 const files=fixture(),out=await edit(files,prompt,language);
 assert.deepEqual(out.operations,[{kind:'section-layout',path:'rooms.html'}]);assert.match(out.files['rooms.html'],/class="items xs-ve-layout-three"/);
 assert.equal(out.files['index.html'],files['index.html']);assert.equal(out.files['contact.html'],files['contact.html']);
 for(const price of ['80 €','100 €','120 €'])assert.ok(out.files['rooms.html'].includes(price));
 const next=await edit(out.files,'Vendos seksionin "Llojet" në faqen "Dhomat" në dy kolona');
 assert.match(next.files['rooms.html'],/class="items xs-ve-layout-two"/);assert.doesNotMatch(next.files['rooms.html'],/xs-ve-layout-three/);
 assert.match(next.files['design.css'],/@media\(max-width:640px\).*xs-ve-layout-two/);
});
test('missing targets and invalid style do not partially change existing files',async()=>{
 const files=fixture(),before=structuredClone(files);
 for(const prompt of ['Ndrysho stilin në minimalist; Vendos seksionin "Nuk ekziston" në faqen "Dhomat" në dy kolona','Vendos seksionin "Pyetjet" në faqen "Dhomat" në tri kolona','Change design style to url(evil)'])await assert.rejects(edit(files,prompt),/Invalid contextual target|Unsupported contextual edit/);
 assert.deepEqual(files,before);
});
test('advanced composition supports the exact public sanitizer and adds no scripts or external resources',async t=>{
 const files=fixture(),out=await edit(files,'Ndrysho stilin në editorial; Aktivizo animacione të lehta; Vendos seksionin "Llojet" në faqen "Dhomat" në dy kolona');
 const directory=await mkdtemp(join(tmpdir(),'xsus-design-proof-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const pub=createPublications({directory}),id=randomUUID(),release=await pub.publish('owner',id,{files:out.files,sourceRevision:4,operations:{revision:0,capacity:null,catalog:[]},expectedRelease:null,includeCatalog:false});
 assert.ok(release.release);const html=publicPage(await pub.get(id),'rooms.html');
 assert.match(html,/class="items xs-ve-layout-two"/);assert.match(html,/80 €/);
 assert.doesNotMatch(out.files['design.css'],/url\s*\(|@import/i);
});

test('reviewed two-column or one-column contract survives adaptive role CSS',async()=>{
 for(const layout of ['split','stack']){const output=generateUnifiedProject({name:'Hotel QA',language:'sq',pages,design:{palette:'coast',visualProfile:'hospitality',layout}});
  const css=output.files['design.css'];assert.ok(css.indexOf('XSUS reviewed column layout: '+layout)>css.indexOf('XSUS role-aware sections'));assert.match(css,/body\[class\*="xs-page-"\] main>section \.items\{grid-template-columns:/);
 }
});
