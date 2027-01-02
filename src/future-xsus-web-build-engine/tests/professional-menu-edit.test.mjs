import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {generateUnifiedProject} from '../pipeline.mjs';
import {prepareProfessionalMenuEdit,parseProfessionalMenuEdit} from '../professional-menu-edit.mjs';
import {editWebsiteContextually} from '../contextual-edit.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {importArchive} from '../archive-import.mjs';
import {inspectPublicationSource} from '../publication.mjs';
const name='AURA MENU QA';
const transport={interpret:async()=>{throw Error('Must not regenerate')},plan:async()=>{throw Error('Must not regenerate')}};
const fixture=()=>generateUnifiedProject({name,language:'sq',pages:[{path:'index.html',title:'Ballina',sections:[{kind:'hero',title:'Bukuria fillon këtu',body:'Mirë se vini.'}]},{path:'rreth-nesh.html',title:'Rreth nesh',sections:[{kind:'hero',title:'Historia',body:'Nga ne'}]},{path:'sherbimet.html',title:'Shërbimet',sections:[{kind:'hero',title:'Shërbime',body:'Detaje'}]},{path:'kontakt.html',title:'Kontakt',sections:[{kind:'hero',title:'Na kontaktoni',body:'Na shkruani.'}]}]}).files;
const group='Krijo nënmenunë "Studio" me faqet "Rreth nesh", "Shërbimet"';
const header=html=>html.match(/<header\b[^>]*>[\s\S]*?<\/header>/i)[0];
const strip=html=>html.replace(header(html),'');
const anchors=html=>[...header(html).matchAll(/<a\b[^>]*>[^<]+<\/a>/g)].map(m=>m[0]).sort();
test('creates native submenu in every header while retaining exact anchors and every non-menu element',()=>{
 const o=fixture(),before=structuredClone(o),r=prepareProfessionalMenuEdit(o,group,'sq');assert.deepEqual(r.operations,[{kind:'menu-group'}]);assert.deepEqual(o,before);
 for(const path of Object.keys(o).filter(x=>x.endsWith('.html'))){assert.equal(strip(r.files[path]),strip(o[path]));assert.deepEqual(anchors(r.files[path]),anchors(o[path]));assert.match(header(r.files[path]),/<summary>Studio<\/summary>/);assert(inspectPublicationSource(r.files,path).ok);}
 assert.match(header(r.files['rreth-nesh.html']),/<details class="xs-menu-group" open>/);assert.doesNotMatch(header(r.files['index.html']),/<details class="xs-menu-group" open>/);
 const second=prepareProfessionalMenuEdit(r.files,'Riemërto nënmenunë "Studio" në "Shërbimet tona"','sq');assert.match(second.files['index.html'],/<summary>Shërbimet tona<\/summary>/);
 const compact=prepareProfessionalMenuEdit(second.files,'Përdor menunë kompakte','sq');assert.match(header(compact.files['index.html']),/<details class="xs-mobile-nav xs-professional-mobile">/);assert.match(compact.files['design.css'],/min-height:44px/);
 const expanded=prepareProfessionalMenuEdit(compact.files,'Përdor menunë e hapur','sq');assert.match(header(expanded.files['index.html']),/<details class="xs-mobile-nav xs-professional-mobile" open>/);
 const ungroup=prepareProfessionalMenuEdit(expanded.files,'Hiq nënmenunë "Shërbimet tona" pa fshirë faqet','sq');for(const path of Object.keys(o).filter(x=>x.endsWith('.html'))){assert.equal(strip(ungroup.files[path]),strip(o[path]));assert.deepEqual(anchors(ungroup.files[path]),anchors(o[path]));assert.doesNotMatch(ungroup.files[path],/xs-menu-group/)}
});
test('works in all three languages and preserves ordinary page editing after grouping',()=>{
 const o=fixture();for(const [lang,p] of [['en','Create submenu "Studio" with pages "Rreth nesh" and "Shërbimet"'],['fr','Créez un sous-menu «Studio» avec les pages «Rreth nesh», «Shërbimet»']])assert.match(prepareProfessionalMenuEdit(o,p,lang).files['index.html'],/<summary>Studio<\/summary>/);
 const g=prepareProfessionalMenuEdit(o,group,'sq').files;
 const renamed=editWebsiteContextually('Riemërto faqen "Rreth nesh" në "Historia jonë"',g,'sq').files;assert.match(header(renamed['index.html']),/Historia jonë<\/a>/);assert.match(header(renamed['rreth-nesh.html']),/<details class="xs-menu-group" open>/);
 const moved=editWebsiteContextually('Zhvendos faqen "Shërbimet" para faqes "Historia jonë"',renamed,'sq').files;assert.match(header(moved['index.html']),/xs-menu-items"><a[^>]*>Shërbimet<\/a><a[^>]*>Historia jonë/);
 const page=editWebsiteContextually('Shto faqen "Galeria": "Fotografitë tona."',moved,'sq').files;assert.match(header(page['galeria.html']),/xs-menu-group/);assert.match(header(page['galeria.html']),/href="galeria.html" aria-current="page"/);assert(inspectPublicationSource(page,'galeria.html').ok);
 assert.throws(()=>editWebsiteContextually('Zhvendos faqen "Kontakt" para faqes "Shërbimet"',g,'sq'),/Invalid contextual target/);
});
test('rejects home grouping, conflicting groups, unknown pages, mismatched header and unsupported extra commands',()=>{
 const o=fixture();for(const p of [group.replace('Rreth nesh','Ballina'),group.replace('Shërbimet','Missing'),group.replace('Shërbimet','Rreth nesh'),group.replace('Studio','Kontakt')])assert.throws(()=>prepareProfessionalMenuEdit(o,p,'sq'),/Clarification required/);
 const g=prepareProfessionalMenuEdit(o,group,'sq').files;assert.throws(()=>prepareProfessionalMenuEdit(g,group,'sq'),/Clarification required/);assert.throws(()=>prepareProfessionalMenuEdit(g,'Hiq nënmenunë "Missing"','sq'),/Clarification required/);
 const broken={...o,'kontakt.html':o['kontakt.html'].replace('<a href="rreth-nesh.html">Rreth nesh</a>','')};assert.throws(()=>prepareProfessionalMenuEdit(broken,group,'sq'),/Clarification required/);assert.equal(parseProfessionalMenuEdit(group+'; delete pages'),null);
});
test('owner approval preserves private project, rejects forged edits, and renders grouped navigation in actual local publication',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-menu-')),original=fixture();let forged=false;
 const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:async()=>({status:'draft',publicationAuthorized:false,result:{project:{status:'draft',publicationAuthorized:false,files:original,manifest:Object.entries(original).map(([path,data])=>({path,bytes:Buffer.byteLength(data),sha256:createHash('sha256').update(data).digest('hex')}))}}}),regenerate:async input=>{const r=await createCoreRegeneration({transport,name,language:'sq'})({...input,revision:input.expectedRevision});if(forged)r.files['kontakt.html']=r.files['kontakt.html'].replace('</main>','<p>Unauthorized</p></main>');return r}});
 const {server}=createPersistentGateway({runtime});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const id=(await runtime.generate('owner',{name,language:'sq',prompt:'Generate private QA'})).job.id;
 const files=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,files,0);
 const input={name,language:'sq',files,expectedRevision:1,prompt:group,executionAllowed:false};
 forged=true;await assert.rejects(runtime.proposeVersion('owner',id,input),/Invalid professional menu proposal/);forged=false;
 const proposal=await runtime.proposeVersion('owner',id,input);assert.equal(proposal.reviewRequired,true);assert.equal(proposal.publicationAuthorized,false);assert.deepEqual(proposal.operations,[{kind:'menu-group'}]);
 await runtime.saveVersion('owner',id,proposal.files,1,proposal.proposalId);
 const options={sourceRevision:2,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};assert((await runtime.checkPublication('owner',id,options)).ready);
 const preview=await runtime.previewPublication('owner',id,{...options,path:'index.html'});assert.match(preview.html,/<summary>Studio<\/summary>/);
 const base='http://127.0.0.1:'+server.address().port+'/sites/'+id+'/';assert.equal((await fetch(base+'index.html')).status,404);
 const release=await runtime.mutatePublication('owner',id,{...options,action:'publish',approved:true});const page=await(await fetch(base+'index.html')).text();assert.match(page,/<summary>Studio<\/summary>/);assert.equal((await fetch(base+'sherbimet.html')).status,200);
 await runtime.mutatePublication('owner',id,{...options,expectedRelease:release.release,action:'unpublish'});assert.equal((await fetch(base+'index.html')).status,404);
});
