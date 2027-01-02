import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {generateUnifiedProject} from '../pipeline.mjs';
import {editWebsiteContextually} from '../contextual-edit.mjs';
import {prepareSmartButtonEdit,parseSmartButtonEdit} from '../smart-button-edit.mjs';
import {createCoreRegeneration} from '../core-regeneration.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {createPersistentGateway} from '../persistent-gateway.mjs';
import {importArchive} from '../archive-import.mjs';
import {inspectPublicationSource} from '../publication.mjs';
const name='AURA BUTTON QA';
const transport={interpret:async()=>{throw Error('Must not regenerate')},plan:async()=>{throw Error('Must not regenerate')}};
const fixture=()=>generateUnifiedProject({name,language:'sq',pages:[{path:'index.html',title:'Ballina',sections:[{kind:'hero',title:'Bukuria fillon këtu',body:'Mirë se vini.'},{kind:'features',title:'Pse të na zgjidhni',body:'Kujdes i personalizuar.'}]},{path:'kontakt.html',title:'Kontakt',sections:[{kind:'hero',title:'Na kontaktoni',body:'Na shkruani.'}]}]}).files;
const add='Shto butonin "Rezervo tani" në faqen "Ballina", në seksionin "Pse të na zgjidhni", që hap faqen "Kontakt"';
const style='Bëje butonin "Rezervo tani" në faqen "Ballina" me kontur';
const move='Zhvendos butonin "Rezervo tani" në faqen "Ballina" në seksionin "Bukuria fillon këtu" poshtë titullit';
const remove='Hiq butonin "Rezervo tani" nga faqja "Ballina"';
test('add, style, move, remove and link an accessible CTA without changing other pages or functional content',()=>{
 const original=fixture(),before=structuredClone(original);
 const a=prepareSmartButtonEdit(original,add,'sq');assert.deepEqual(a.operations,[{kind:'add-button',path:'index.html'}]);assert.deepEqual(original,before);assert.equal(a.files['kontakt.html'],before['kontakt.html']);assert.match(a.files['index.html'],/class="xs-hero-link xs-smart-button" href="kontakt.html">Rezervo tani/);assert.match(a.files['design.css'],/min-height:44px/);assert(inspectPublicationSource(a.files,'index.html').ok);
 const b=prepareSmartButtonEdit(a.files,style,'sq');assert.match(b.files['index.html'],/xs-smart-outline/);assert.equal(b.files['design.css'],a.files['design.css']);
 const c=prepareSmartButtonEdit(b.files,move,'sq');assert.match(c.files['index.html'],/Bukuria fillon këtu<\/h2><div class="xs-smart-action">/);
 const d=editWebsiteContextually('Ndrysho tekstin e butonit "Rezervo tani" në faqen "Ballina" në "Na kontakto"',c.files,'sq');assert.match(d.files['index.html'],/>Na kontakto<\/a>/);
 const e=editWebsiteContextually('Lidhe butonin "Na kontakto" në faqen "Ballina" me faqen "Ballina" te seksioni "Pse të na zgjidhni"',d.files,'sq');assert.match(e.files['index.html'],/href="#[^"#]+">Na kontakto/);
 const f=prepareSmartButtonEdit(e.files,remove.replace('Rezervo tani','Na kontakto'),'sq');assert.equal(f.files['index.html'],original['index.html']);assert.equal(f.files['kontakt.html'],original['kontakt.html']);
});
test('three languages, direct section target, duplicates, unknown targets and protected actions',()=>{
 const o=fixture();
 for(const [lang,p] of [['en','Add button "Rezervo tani" on page "Ballina", in section "Pse të na zgjidhni", linking to page "Kontakt", at section "Na kontaktoni"'],['fr','Ajoutez un bouton «Rezervo tani» sur la page «Ballina», dans la section «Pse të na zgjidhni», vers la page «Kontakt», dans la section «Na kontaktoni»']]){
  const a=prepareSmartButtonEdit(o,p,lang);assert.match(a.files['index.html'],/href="kontakt.html#[^"#]+">Rezervo tani/);assert(inspectPublicationSource(a.files,'index.html').ok);
 }
 assert.throws(()=>prepareSmartButtonEdit(o,add.replace('Kontakt','Missing'),'sq'),/Clarification required/);
 const a=prepareSmartButtonEdit(o,add,'sq');assert.throws(()=>prepareSmartButtonEdit(a.files,add,'sq'),/Clarification required/);
 const forged={...a.files,'index.html':a.files['index.html'].replace('class="xs-hero-link xs-smart-button"','class="xs-hero-link xs-smart-button" data-xs-pledge="10"')};assert.throws(()=>prepareSmartButtonEdit(forged,style,'sq'),/Clarification required/);
 assert.equal(parseSmartButtonEdit(add+'; delete pages'),null);assert.throws(()=>prepareSmartButtonEdit(o,add.replace('Kontakt','https://evil.invalid'),'sq'),/Clarification required/);
});
test('persistent authenticated proposal, exact approval, private preview and live link under local release',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xsus-smart-button-')),original=fixture();let forged=false;
 const runtime=await createPersistentRuntime({directory,verifyIdentity:async token=>token==='owner'?{id:token}:null,generate:async()=>({status:'draft',publicationAuthorized:false,result:{project:{status:'draft',publicationAuthorized:false,files:original,manifest:Object.entries(original).map(([path,data])=>({path,bytes:Buffer.byteLength(data),sha256:createHash('sha256').update(data).digest('hex')}))}}}),regenerate:async input=>{const r=await createCoreRegeneration({transport,name,language:'sq'})({...input,revision:input.expectedRevision});if(forged)r.files['kontakt.html']=r.files['kontakt.html'].replace('</main>','<p>Unauthorized</p></main>');return r}});
 const {server}=createPersistentGateway({runtime});await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>{server.close(r);server.closeAllConnections()});await runtime.flushTraffic();await rm(directory,{force:true,recursive:true})});
 const id=(await runtime.generate('owner',{name,language:'sq',prompt:'Generate private QA'})).job.id;
 const files=importArchive((await runtime.download('owner',id)).archive).files;await runtime.saveVersion('owner',id,files,0);
 const input={name,language:'sq',files,expectedRevision:1,prompt:add,executionAllowed:false};
 forged=true;await assert.rejects(runtime.proposeVersion('owner',id,input),/Invalid smart button proposal/);forged=false;
 const proposal=await runtime.proposeVersion('owner',id,input);assert.equal(proposal.reviewRequired,true);assert.equal(proposal.publicationAuthorized,false);assert.equal(proposal.files['kontakt.html'],files['kontakt.html']);
 await runtime.saveVersion('owner',id,proposal.files,1,proposal.proposalId);
 const options={sourceRevision:2,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
 const check=await runtime.checkPublication('owner',id,options);assert(check.ready);
 const preview=await runtime.previewPublication('owner',id,{...options,path:'index.html'});assert.match(preview.html,/Rezervo tani/);
 const base='http://127.0.0.1:'+server.address().port+'/sites/'+id+'/';assert.equal((await fetch(base+'index.html')).status,404);
 const release=await runtime.mutatePublication('owner',id,{...options,action:'publish',approved:true});const page=await(await fetch(base+'index.html')).text();assert.match(page,/href="[^"<>]*kontakt(?:\.html)?"[^<>]*>Rezervo tani/);assert.equal((await fetch(base+'kontakt.html')).status,200);
 await runtime.mutatePublication('owner',id,{...options,expectedRelease:release.release,action:'unpublish'});assert.equal((await fetch(base+'index.html')).status,404);
});
