import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID} from 'node:crypto';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseFlexibleBrief,compileFlexibleBrief} from '../flexible-brief.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {websiteFeatures} from '../website-operations.mjs';
export const restaurant=`Krijo një website për restorant në shqip.
EMRI I PROJEKTIT:
XSUS QA Bregu Bistro
NGJYRAT:
- #102018
- #FFFFFF
- #D7B97C
SEKSIONET:
1. Kreu
- Titulli: Shije pranë detit
- Teksti: Njihu me menunë dhe planifiko vizitën tënde.
- Buton: Shiko menunë | Menuja
- Buton: Rezervo | Rezervimet
2. Menuja
- Artikull: Sallatë mesdhetare | Perime të freskëta dhe vaj ulliri.
3. Kuzhina jonë
- Teksti: Frymëzim nga kuzhina mesdhetare.
- Layout: dy kolona
4. Rezervimet
5. Pyetjet e shpeshta
- Pyetje: A kërkohet konfirmim? | Po, çdo rezervim duhet konfirmuar.
6. Kontakt
7. Footer
IMPORTANT:
Pa pagesa online.`;
export const artisan=`Créez un site professionnel pour un atelier artisanal.
NOM DU PROJET:
XSUS QA Atelier Lumière
PAGES DU SITE:
1. Accueil
- Titre: L’art de la matière
- Texte: Découvrez notre approche créative.
- Bouton: Voir les créations | Créations
2. Créations
- Section: Bois et lumière | Une sélection de travaux présentés par l’atelier.
- Section: Carnet de fabrication | Des étapes du processus créatif.
- Carte: Croquis | Études de formes et de proportions.
3. Atelier & matériaux
- Section: Méthode | L’atelier travaille avec des matériaux choisis.
- Section: Entretien | Demandez les conseils adaptés à votre pièce.
4. Contact
IMPORTANT:
Sans réservation ni paiement en ligne.`;
export const repair=`Create a website for a repair service named "XSUS QA Repair".
PROJECT NAME:
XSUS QA Repair
WEBSITE PAGES:
1. Home
- Heading: Practical repairs
- Text: Describe your repair needs.
- Button: Explore services | Services
2. Services
- Item: Inspection | Ask for an assessment before any work.
3. Safety & process
- Section: What to bring | Bring the item details and describe the problem.
- Section: Before work starts | Review the proposed work with the repairer.
4. FAQ
- Question: Is a quote required? | Yes, the scope must be agreed before work starts.
5. Contact
IMPORTANT:
No bookings or online payments.`;
const spec={pages:[{path:'index.html',title:'Home',sections:[{kind:'hero',title:'Generic',body:'Generic'}]},{path:'about.html',title:'About',sections:[{kind:'hero',title:'Generic'}]},{path:'services.html',title:'Services',sections:[{kind:'hero',title:'Generic'}]}],design:{palette:'studio'}};
const adapters={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:spec})};
const generate=input=>generateFromPrompt(input,adapters);
const htmlPaths=f=>Object.keys(f).filter(p=>p.endsWith('.html')).sort();
test('a restaurant brief preserves six explicit ordered sections and actual booking/catalog features on one page',async()=>{
 const out=await generate({prompt:restaurant,name:'New website',language:'sq'});assert.equal(out.status,'draft');const files=out.result.project.files;
 assert.deepEqual(htmlPaths(files),['index.html']);assert(out.result.project.validation.valid);
 const html=files['index.html'];assert.match(html,/Shije pranë detit/);const order=[...html.matchAll(/<section id="([^"]+)"/g)].map(m=>m[1]);assert.deepEqual(order,['kreu','menuja','kuzhina-jone','rezervimet','pyetjet-e-shpeshta','kontakt']);
 assert.match(html,/href="#menuja">Shiko menunë/);assert.match(html,/href="#rezervimet">Rezervo/);
 assert.match(html,/Sallatë mesdhetare/);assert.match(html,/Frymëzim nga kuzhina mesdhetare/);assert.match(html,/xs-flex-split/);assert.match(html,/A kërkohet konfirmim\?/);
 assert.deepEqual(websiteFeatures(files),{contact:true,booking:true,catalog:true});assert.match(files['design.css'],/--bg:#102018;--fg:#FFFFFF;--accent:#D7B97C/);
 assert.equal(out.result.runtimeConnected,false);assert.equal(out.publicationAuthorized,false);
});
test('French multipage artisan brief uses exact routes and nested custom sections, not generic reviewed extras',async()=>{
 const out=await generate({prompt:artisan,name:'Generic',language:'fr'});const files=out.result.project.files;
 assert.deepEqual(htmlPaths(files),['atelier-materiaux.html','contact.html','creations.html','index.html']);
 assert.match(files['index.html'],/L’art de la matière/);assert.match(files['index.html'],/href="creations.html">Voir les créations/);
 assert.match(files['creations.html'],/Bois et lumière/);assert.match(files['creations.html'],/Carnet de fabrication/);assert.match(files['creations.html'],/Croquis/);
 assert.match(files['atelier-materiaux.html'],/Méthode/);assert.match(files['atelier-materiaux.html'],/Entretien/);assert.doesNotMatch(files['atelier-materiaux.html'],/Bois et lumière/);
 assert.deepEqual(websiteFeatures(files),{contact:true,booking:false,catalog:false});assert(out.result.project.validation.valid);
});
test('English custom repair pages, inline page lists and exclusions preserve exact scope',async()=>{
 const out=await generate({prompt:repair,name:'Generic',language:'en'});const files=out.result.project.files;assert.deepEqual(htmlPaths(files),['contact.html','faq.html','index.html','safety-process.html','services.html']);
 assert.match(files['safety-process.html'],/What to bring/);assert.match(files['safety-process.html'],/Before work starts/);assert.match(files['faq.html'],/<details><summary>Is a quote required\?/);assert.deepEqual(websiteFeatures(files),{contact:true,booking:false,catalog:false});
 const explicit=await generate({prompt:'Create a website with pages: Home, Materials, Reservations, Contact. No booking or contact forms.',name:'Explicit',language:'en'});
 assert.deepEqual(htmlPaths(explicit.result.project.files),['contact.html','index.html','materials.html','reservations.html']);assert.deepEqual(websiteFeatures(explicit.result.project.files),{contact:false,booking:false,catalog:false});
 const model=compileFlexibleBrief(parseFlexibleBrief('WEBSITE PAGES:\n1. Accueil\n2. À-propos\n3. A propos\n4. Contact','fr'),'Collision');assert.equal(new Set(model.pages.map(p=>p.path)).size,4);
 assert.equal(parseFlexibleBrief('Build a beautiful restaurant with menu','en'),null);
});
test('the real publication API renders all three enabled features in their exact sections and writes visitor records only after explicit publish',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-flex-'));const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate});const {server}=createPersistentGateway({runtime});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const created=await runtime.generate('owner',{prompt:restaurant,name:'New website',language:'sq'}),id=created.job.id;assert.equal(created.job.name,'XSUS QA Bregu Bistro');
 const base='http://127.0.0.1:'+server.address().port,site=base+'/sites/'+id+'/index.html';
 const mutate=(action,payload,expectedRevision)=>runtime.mutateOperations('owner',id,{action,payload,expectedRevision,sourceRevision:0,requestId:randomUUID()});
 await mutate('booking.configure',{capacity:4,timeZone:'Europe/Tirane',schedule:{days:[0,1,2,3,4,5,6],startHour:10,endHour:22}},0);
 await mutate('catalog.create',{name:'QA Sallatë',description:'QA',priceMinor:800,currency:'EUR',stock:4},1);
 const input={sourceRevision:0,operationsRevision:2,expectedRelease:null,includeCatalog:true,includeOrders:true,indexable:false};
 const check=await runtime.checkPublication('owner',id,input);assert.equal(check.ready,true,JSON.stringify(check));assert.deepEqual(check.features,{contact:true,booking:true,catalog:true,orders:true});
 const preview=await runtime.previewPublication('owner',id,{...input,path:'index.html'});
 assert.match(preview.html,/id="menuja"[\s\S]*QA Sallatë[\s\S]*id="kuzhina-jone"/);assert.match(preview.html,/id="rezervimet"[\s\S]*Data dhe ora \(Europe\/Tirane\)[\s\S]*id="pyetjet-e-shpeshta"/);
 assert.match(preview.html,/id="kontakt"[\s\S]*Dërgo mesazhin/);assert.equal((preview.html.match(/button type="submit" disabled/g)||[]).length,3);assert.equal((await fetch(site)).status,404);
 const release=await runtime.mutatePublication('owner',id,{...input,action:'publish',approved:true});const date=new Date(Date.now()+3*86400000).toISOString().slice(0,10);
 const booking=await fetch(base+'/sites/'+id+'/booking',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({release:release.release,requestId:randomUUID(),name:'QA booking',email:'qa@example.invalid',slot:date+'T19:00',quantity:'2'})});assert.equal(booking.status,200);assert.equal((await runtime.getOperations('owner',id)).reservations.length,1);
});
test('extended cultural brief keeps the earlier heading, mission and support options while preserving a new custom section',async()=>{
 const original=(await import('node:fs/promises')).readFile(new URL('./structured-brief.test.mjs',import.meta.url),'utf8');
 const text=await original,old=text.split('export const prompt=`')[1].split('`;')[0];
 const extended=old.replace('8. FOOTER','8. LANGUAGE WORKSHOPS\n- Text: A space to share language and culture.\n9. FOOTER');
 const r=await generate({prompt:extended,name:'Generic',language:'en'}),files=r.result.project.files;
 assert.match(files['index.html'],/Our Culture\. Our Identity\. Our Future\./);assert.match(files['index.html'],/Preserve Culture/);assert.match(files['index.html'],/data-xs-pledge="25"/);assert.match(files['index.html'],/LANGUAGE WORKSHOPS/);assert.match(files['index.html'],/A space to share language and culture/);assert.deepEqual(htmlPaths(files),['index.html']);
});
