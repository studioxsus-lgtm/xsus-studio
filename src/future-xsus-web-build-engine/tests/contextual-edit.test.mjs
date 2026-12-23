import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateUnifiedProject} from '../pipeline.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {validateProject} from '../quality.mjs';
const transport={interpret:async()=>{throw Error('Unexpected interpretation')},plan:async()=>{throw Error('Unexpected plan')}};
const make=(language='sq')=>createCoreRegeneration({transport,name:'Restaurant',language});
const fixture=()=>generateUnifiedProject({name:'Restaurant',language:'sq',design:{palette:'bistro',visualProfile:'restaurant'},pages:[{path:'index.html',title:'Kreu',sections:[{kind:'hero',title:'Shije italiane',body:'Piceria jonë'}]},{path:'nested/menu.html',title:'Menuja',sections:[{kind:'hero',title:'Menuja',body:'Pizza 12 €'}]},{path:'contact.html',title:'Kontakti',sections:[{kind:'hero',title:'Kontakti',body:'Telefon i konfirmuar'}]}]}).files;
const input=(files,prompt)=>({files,prompt,revision:4,executionAllowed:false});
for(const [lang,prompt] of [['sq','Ndrysho ngjyrat në blu dhe shto një galeri'],['en','Change colors to blue and add a gallery'],['fr','Changez les couleurs en bleu et ajoutez une galerie']])test('atomic compound edit '+lang,async()=>{
 const original=fixture(),before=structuredClone(original);
 const r=await make(lang)(input(original,prompt));
 assert.deepEqual({...original},before);assert.equal(r.baseRevision,4);assert.equal(r.contextualEditing,true);assert.equal(r.publicationAuthorized,false);assert.deepEqual(r.removedPaths,[]);
 assert.equal(validateProject(r.files).valid,true);assert.equal(Object.keys(r.files).length,Object.keys(original).length+1);
 assert.match(r.files['design.css'],/--bg:#eff6ff/);assert.match(r.files['design.css'],/XSUS adaptive profile: restaurant/);
 assert.ok(r.files['nested/menu.html'].includes('Pizza 12 €'));
 assert.match(r.files['nested/menu.html'],/href="\.\.\/gallery.html"/);
 assert.match(r.files['gallery.html'],/href="gallery.html" aria-current="page"/);
 assert.ok(!/<img|<form/.test(r.files['gallery.html']));
 assert.ok(r.files['contact.html'].includes('Telefon i konfirmuar'));
});
test('palette-only modifies CSS and no HTML',async()=>{
 const files=fixture();const r=await make()(input(files,'Ndrysho ngjyrat në blu'));
 assert.deepEqual(Object.keys(r.files).filter(p=>r.files[p]!==files[p]),['design.css']);
});
test('title and headline edit only the requested page, preserve quoted conjunction',async()=>{
 const files=fixture();const r=await make()(input(files,'Ndrysho titullin e kryefaqes në "Muzeu & restoranti dhe shto një galeri"'));
 assert.match(r.files['index.html'],/<title>Muzeu &amp; restoranti dhe shto një galeri<\/title>/);
 assert.match(r.files['index.html'],/<h1>Muzeu &amp; restoranti dhe shto një galeri<\/h1>/);
 assert.equal(r.files['nested/menu.html'],files['nested/menu.html']);
 assert.equal(r.files['gallery.html'],undefined);
 const h=await make()(input(files,'Ndrysho titullin kryesor në "Mirë se vini"'));
 assert.match(h.files['index.html'],/<h2[^>]+>Mirë se vini<\/h2>/);
});
test('targeted text and user-supplied informational page escapes markup',async()=>{
 const files=fixture();const r=await make()(input(files,'edit nested/menu.html: text: Pizza < 12 €; Shto faqen "Orari": E hënë 10:00 & 18:00'));
 assert.ok(r.files['nested/menu.html'].includes('Pizza &lt; 12 €'));
 assert.ok(r.files['orari.html'].includes('10:00 &amp; 18:00'));
 assert.equal(validateProject(r.files).valid,true);
});
test('unsupported or destructive instructions do not fall back to whole-site generation',async()=>{
 const files=fixture();for(const prompt of ['Fshiji të gjitha faqet','Ndrysho ngjyrat në blu dhe shto pagesat','Bëje më bukur','edit index.html: remove: all','Change colors to neon rainbow'])await assert.rejects(make()(input(files,prompt)),/Unsupported contextual edit/);
 assert.deepEqual(files,fixture());
});
test('duplicate gallery and unsupported source refuse entire compound edit',async()=>{
 const files=fixture();const gallery=await make()(input(files,'Shto një galeri'));
 await assert.rejects(make()(input(gallery.files,'Ndrysho ngjyrat në blu dhe shto një galeri')),/Page already exists/);
 await assert.rejects(make()(input({'index.html':'<p>Custom</p>'},'Shto një galeri')),/Invalid source/);
});
test('contrast and no changes guard',async()=>{
 const files=fixture();await assert.rejects(make()(input(files,'Change accent color to #30221d')),/Color contrast too low/);
 await assert.rejects(make()(input(files,'Change colors to terracotta')),/No changes/);
});
