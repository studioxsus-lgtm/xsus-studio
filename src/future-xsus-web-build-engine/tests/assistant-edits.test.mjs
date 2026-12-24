import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateUnifiedProject} from '../pipeline.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {validateProject} from '../quality.mjs';
import {readSeo} from '../seo.mjs';
import {editWebsiteContextually} from '../contextual-edit.mjs';
import {createPublications,publicPage} from '../publication.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
const fixture=()=>generateUnifiedProject({name:'Hotel QA',language:'sq',design:{palette:'coast',visualProfile:'hospitality'},pages:[
 {path:'index.html',title:'Ballina',sections:[{kind:'hero',title:'Mirë se vini',body:'Përshkrimi i hotelit.'},{kind:'cta',title:'Planifiko qëndrimin',body:'Përgatitu për udhëtimin.'}]},
 {path:'nested/rooms.html',title:'Dhomat',sections:[{kind:'hero',title:'Gjej dhomën',body:'Përshkrimi i dhomave.'},{kind:'features',title:'Llojet',items:[{title:'Dhoma A',body:'Çmimi: 80 €'},{title:'Dhoma B',body:'Çmimi: 100 €'}]}]},
 {path:'contact.html',title:'Kontakti',sections:[{kind:'hero',title:'Na kontakto',body:'Rruga e Provës 12.'}]}
]}).files;
const transport={interpret:async()=>{throw Error('Targeted edit must not regenerate')},plan:async()=>{throw Error('Targeted edit must not regenerate')}};
const edit=(files,prompt,language='sq')=>createCoreRegeneration({transport,name:'Hotel QA',language})({files,prompt,revision:7,executionAllowed:false});
for(const [language,command] of [
 ['sq','Ndrysho titullin kryesor të faqes Dhomat në "Akomodim i rehatshëm"'],
 ['en','Change the heading on page "Dhomat" to "Akomodim i rehatshëm"'],
 ['fr','Modifiez le titre principal de la page « Dhomat » à « Akomodim i rehatshëm »']
])test('resolve human page title '+language,async()=>{
 const original=fixture(),before=structuredClone(original);
 const out=await edit(original,command,language);
 assert.deepEqual(original,before);assert.equal(out.baseRevision,7);assert.equal(out.reviewRequired,true);assert.equal(out.publicationAuthorized,false);
 assert.deepEqual(out.operations,[{kind:'headline',path:'nested/rooms.html'}]);
 assert.match(out.files['nested/rooms.html'],/Akomodim i rehatshëm/);
 for(const p of Object.keys(original).filter(p=>p!=='nested/rooms.html'))assert.equal(out.files[p],original[p]);
 assert.equal(validateProject(out.files).valid,true);
});
for(const [language,command] of [
 ['sq','Ndrysho tekstin e seksionit "Planifiko qëndrimin" në faqen "Ballina" në "Pyet për datat e lira."'],
 ['en','Change the text of the section "Planifiko qëndrimin" on page "Ballina" to "Pyet për datat e lira."'],
 ['fr','Modifiez le texte de la section « Planifiko qëndrimin » dans la page « Ballina » à « Pyet për datat e lira. »']
])test('edit named section '+language,async()=>{
 const original=fixture();const out=await edit(original,command,language);
 assert.match(out.files['index.html'],/Pyet për datat e lira\./);assert.match(out.files['index.html'],/Përshkrimi i hotelit\./);
 assert.equal(out.files['nested/rooms.html'],original['nested/rooms.html']);
});
for(const [language,command] of [
 ['sq','Ndrysho tekstin e kartës "Dhoma B" në faqen "Dhomat" në "Çmimi: 110 €"'],
 ['en','Change the text of the card "Dhoma B" on page "Dhomat" to "Çmimi: 110 €"'],
 ['fr','Modifiez le texte de la carte « Dhoma B » sur la page « Dhomat » à « Çmimi: 110 € »']
])test('edit only selected static card '+language,async()=>{
 const original=fixture();const out=await edit(original,command,language);
 assert.match(out.files['nested/rooms.html'],/Çmimi: 110 €/);assert.match(out.files['nested/rooms.html'],/Çmimi: 80 €/);
 assert.doesNotMatch(out.files['nested/rooms.html'],/Çmimi: 100 €/);
 assert.equal(out.files['index.html'],original['index.html']);
});
for(const [language,command] of [
 ['sq','Shto seksionin "Mbërritja" në faqen "Dhomat": "Hyrja pas orës 15:00 & dalje 11:00"'],
 ['en','Add a section "Mbërritja" on page "Dhomat": "Hyrja pas orës 15:00 & dalje 11:00"'],
 ['fr','Ajoutez une section « Mbërritja » sur la page « Dhomat » : « Hyrja pas orës 15:00 & dalje 11:00 »']
])test('add explicit section '+language,async()=>{
 const original=fixture();const out=await edit(original,command,language);
 assert.match(out.files['nested/rooms.html'],/Hyrja pas orës 15:00 &amp; dalje 11:00/);
 assert.equal(out.files['index.html'],original['index.html']);
 assert.equal(Object.keys(out.files).length,Object.keys(original).length);
 assert.match(out.files['nested/rooms.html'],/aria-labelledby="xsus-assistant-0"/);
 assert.equal(validateProject(out.files).valid,true);
});
for(const [language,command] of [
 ['sq','Riemërto faqen "Dhomat" në "Akomodimi"'],
 ['en','Rename page "Dhomat" to "Akomodimi"'],
 ['fr','Renommez la page « Dhomat » en « Akomodimi »']
])test('rename navigation without renaming route '+language,async()=>{
 const original=fixture();const out=await edit(original,command,language);
 assert.equal(readSeo(out.files['nested/rooms.html']).heading,'Akomodimi');
 assert.match(readSeo(out.files['nested/rooms.html']).title,/Akomodimi/);
 assert.match(out.files['index.html'],/href="nested\/rooms.html">Akomodimi<\/a>/);
 assert.match(out.files['contact.html'],/href="nested\/rooms.html">Akomodimi<\/a>/);
 assert.match(out.files['nested/rooms.html'],/href="rooms.html" aria-current="page">Akomodimi<\/a>/);
 assert.match(out.files['nested/rooms.html'],/Çmimi: 80 €/);assert.deepEqual(Object.keys(out.files),Object.keys(original));
 assert.equal(validateProject(out.files).valid,true);
});
test('compound commands follow renamed page context and never mutate original',async()=>{
 const original=fixture(),before=structuredClone(original);
 const out=await edit(original,'Riemërto faqen "Dhomat" në "Akomodimi"; Shto seksionin "Mbërritja" në faqen "Akomodimi": "Pas orës 15:00"; Ndrysho ngjyrat në blu');
 assert.equal(out.operations.length,3);assert.equal(out.operations[1].path,'nested/rooms.html');assert.match(out.files['design.css'],/--bg:#eff6ff/);
 assert.match(out.files['nested/rooms.html'],/Pas orës 15:00/);assert.deepEqual(original,before);
});
test('readable style overrides are idempotent and only modify CSS',async()=>{
 const original=fixture();const out=await edit(original,'Bëje tekstin më të madh; Bëji butonat me cepa të rrumbullakosur');
 assert.deepEqual(Object.keys(out.files).filter(p=>out.files[p]!==original[p]),['design.css']);
 assert.match(out.files['design.css'],/font-size:clamp\(1\.1rem,2vw,1\.3rem\)/);
 assert.match(out.files['design.css'],/border-radius:2rem/);
 await assert.rejects(edit(out.files,'Bëji butonat me cepa të rrumbullakosur'),/No changes/);
 const next=await edit(out.files,'Rikthe madhësinë normale të tekstit; Bëji butonat me cepa katrore');
 assert.doesNotMatch(next.files['design.css'],/XSUS assistant text start/);
 assert.equal((next.files['design.css'].match(/XSUS assistant button start/g)||[]).length,1);
});
test('ambiguity, unsupported change or missing target cannot partially apply',async()=>{
 const original=fixture(),before=structuredClone(original);
 const cases=['Ndrysho ngjyrat në blu; Ndrysho tekstin e faqes "E panjohur" në "Test"','Shto seksionin "Llojet" në faqen "Dhomat": "Test"','Riemërto faqen "Dhomat" në "Kontakti"','Ndrysho tekstin e seksionit "Llojet" në faqen "Dhomat" në "Test"','Ndrysho ngjyrat në blu dhe fshi të gjitha faqet'];
 for(const prompt of cases)await assert.rejects(edit(original,prompt),/Invalid contextual target|Unsupported contextual edit/);
 assert.deepEqual(original,before);
});
test('added page uses website language even if command language differs',async()=>{
 const out=await edit(fixture(),'Add a gallery','en');
 assert.match(out.files['gallery.html'],/<html lang="sq">/);assert.match(out.files['gallery.html'],/<h1>Galeria<\/h1>/);
});
test('HTML-like supplied text is escaped and generated proposal passes publication sanitizer locally',async t=>{
 const original=fixture();
 const out=await edit(original,'Shto seksionin "Informacion" në faqen "Dhomat": "Përdor & <script>tekst</script>"');
 assert.match(out.files['nested/rooms.html'],/Përdor &amp; &lt;script&gt;tekst&lt;\/script&gt;/);
 const directory=await mkdtemp(join(tmpdir(),'xsus-edit-qa-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const pub=createPublications({directory}),id=randomUUID();
 const release=await pub.publish('owner',id,{files:out.files,sourceRevision:7,operations:{revision:0,capacity:null,catalog:[]},expectedRelease:null,includeCatalog:false});
 assert.ok(release.release);assert.match(publicPage(await pub.get(id),'nested/rooms.html'),/Përdor &amp; &lt;script&gt;tekst&lt;\/script&gt;/);
});
