import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';import {createHash} from 'node:crypto';
import {generateFromPrompt} from '../intelligence.mjs';
import {programAnalysis} from '../program-source.mjs';
import {prepareProgramEdit} from '../program-edits.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {collectionSourceState} from '../collection-source.mjs';
const frozen=await readFile(new URL('./fixtures/v5-independent-evaluation.json',import.meta.url));
assert.equal(createHash('sha256').update(frozen).digest('hex'),'b97582fa91fb5e1c4fcbf052a8a24dcf86f869e5f3e37127fac947d8d0faf3f7');
const fixtures=JSON.parse(frozen),transport={interpret:async()=>({contractVersion:'1.0.0',status:'ready'}),plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})};
for(const [language,f] of Object.entries(fixtures))test('V5 new frozen business case compiles, edits and preserves exact unrelated pages '+language,async()=>{
 const r=await generateFromPrompt({name:f.name,prompt:f.prompt,language},transport);assert.equal(r.status,'draft');assert.equal(r.publicationAuthorized,false);
 const files=r.result.project.files;assert.deepEqual(Object.keys(files).filter(p=>p.endsWith('.html')).sort(),[...f.pages].sort());assert(programAnalysis(files).complete);
 for(const p of f.pages)assert(inspectPublicationSource(files,p).ok);
 const changed=prepareProgramEdit(files,f.edit,language);assert.notEqual(changed.files['xs-program.js'],files['xs-program.js']);
 for(const p of f.pages.filter(p=>p!==(f.target??f.path)))assert.equal(changed.files[p],files[p]);
 assert.deepEqual(collectionSourceState(changed.files),collectionSourceState(files));
});
test('V5 adverse requests ask for clarification, never silently replace the project',async()=>{
 for(const [language,prompt] of [
  ['sq',fixtures.sq.prompt.replace('Çdo orë kushton 40 euro. ','')],
  ['en',fixtures.en.prompt.replace('Quote = Estimate','Missing = Estimate')],
  ['fr',fixtures.fr.prompt.replace('Référence(Clients|Email)','Référence(Inconnus|Email)')],
  ['en',fixtures.en.prompt.replace('Base = Days times Daily rate','Base = fetch(Days)')],
  ['sq',fixtures.sq.prompt.replace('3 faqe: Kreu, Oferta, Kontakti','4 faqe: Kreu, Oferta, Kontakti')]
 ]){const r=await generateFromPrompt({name:'QA negative',prompt,language},transport);assert.equal(r.status,'clarification_required',prompt);assert.equal(r.publicationAuthorized,false)}
 const r=await generateFromPrompt({name:fixtures.fr.name,prompt:fixtures.fr.prompt,language:'fr'},transport);
 assert.throws(()=>prepareProgramEdit(r.result.project.files,'Modifiez le programme "Estimation du prix": Diminuez le résultat Total estimé (EUR) de 120%.','fr'),/Clarification required/);
});
