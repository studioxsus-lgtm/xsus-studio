import {test} from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {naturalPageList} from '../requirements-intent.mjs';
import {auditGeneratedWebsite} from '../quality-audit.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {editWebsiteContextually} from '../contextual-edit.mjs';
import {calculationAnalysis} from '../calculation-edits.mjs';

// Reproduce the acceptance prompts used in the authenticated Studio.
// These are local integration tests with an intentionally generic reviewed plan,
// not live core transport or browser tests. The exact requested routes and
// labels must survive even if the upstream plan does not contain them.
const transport={
 interpret:async request=>({contractVersion:'1.0.0',status:'ready',prompt:request.prompt}),
 plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:'QA',sections:[{kind:'hero',title:'QA'}]}]}})
};
const cases=[
 {language:'sq',prompt:'Krijo website për një muze me tri faqe: Kreu, Ekspozitat, Kontakt. Përdor dizajn editorial elegant me ngjyrat #0B0B0F, #FFFFFF, #D4AF37. Mos shpik data, adresa apo çmime. Pa pagesa online.',names:['Kreu','Ekspozitat','Kontakt'],pages:['contact.html','exhibitions.html','index.html']},
 {language:'en',prompt:'Create a modern repair service website with three pages: Home, Services, Contact. No online payments. Do not invent business opening hours or prices.\nCalculator: Repair estimate\nFields: hours=Hours; rate=Rate; parts=Parts\nFormula: hours * rate + parts\nResult: Estimate',names:['Home','Services','Contact'],pages:['contact.html','index.html','services.html']},
 {language:'fr',prompt:'Créez un site professionnel pour un atelier de photographie avec quatre pages: Accueil, Portfolio, Galerie, Contact. Style minimaliste et éditorial. Ne pas inventer de photos, de tarifs ni de coordonnées. Sans paiements en ligne.',names:['Accueil','Portfolio','Galerie','Contact'],pages:['contact.html','galerie.html','index.html','portfolio.html']},
];
const pages=f=>Object.keys(f).filter(p=>p.endsWith('.html')).sort();
for(const c of cases){
 test('multilingual acceptance: exact declared page names and no trailing prose '+c.language,async()=>{
  assert.deepEqual(naturalPageList(c.prompt).names,c.names);
  const out=await generateFromPrompt({name:'QA '+c.language,prompt:c.prompt,language:c.language},transport);
  assert.equal(out.status,'draft');assert.equal(out.publicationAuthorized,false);
  const f=out.result.project.files;
  assert.deepEqual(pages(f),c.pages);
  assert(out.result.project.validation.valid);
  assert(auditGeneratedWebsite(f).valid);
  for(const p of c.pages)assert.match(f[p],new RegExp('<html lang="'+c.language+'"'));
  for(const name of c.names) assert(f['index.html'].includes('>'+name+'</'),name);
  assert.equal(websiteFeatures(f).contact,true);
  assert.equal(websiteFeatures(f).catalog,false);
  assert.equal(websiteFeatures(f).booking,false);
  assert(!Object.values(f).some(s=>/contact-style-minimaliste-et-editorial|stripe\.com|paypal\.com/i.test(s)));
  if(c.language==='sq')assert.match(f['design.css'],/--bg:#0B0B0F;--fg:#FFFFFF;--accent:#D4AF37;/);
  if(c.language==='en'){
   const edit=editWebsiteContextually('Change the formula of calculator "Repair estimate" to "hours * rate + parts + 5"',f,'en',{});
   assert.equal(calculationAnalysis(edit.files).calculators[0].formula,'(((hours * rate) + parts) + 5)');
   assert.equal(edit.files['contact.html'],f['contact.html']);
   assert.equal(edit.files['services.html'],f['services.html']);
   assert(auditGeneratedWebsite(edit.files).valid);
  }
 });
}
for(const [language,prompt] of [
 ['sq','Me katër faqe: Kreu, Galeria, Kontakt. Përdor ngjyra të errëta.'],
 ['en','Build a site with four pages: Home, Gallery, Contact. Use gold.'],
 ['fr','Créez un site avec quatre pages: Accueil, Galerie, Contact. Style minimaliste.']
])test('written count mismatch requires clarification before adapter call '+language,async()=>{
 const out=await generateFromPrompt({name:'QA',prompt,language},{interpret:async()=>{assert.fail('unresolved request called interpretation')},plan:async()=>{assert.fail('unresolved request called planning')}});
 assert.equal(out.status,'clarification_required');assert(out.questions.length);assert.equal(out.result,undefined);
});
test('written count respects quoted punctuation and conjunctions',()=>{
 assert.deepEqual(naturalPageList('Create a site with three pages: Home, "Dr. Arts and Crafts", Contact. Style editorial.').names,['Home','Dr. Arts and Crafts','Contact']);
 assert.deepEqual(naturalPageList('Créez un site avec quatre pages: Accueil, Portfolio, Galerie et Contact. Style minimaliste.').names,['Accueil','Portfolio','Galerie','Contact']);
 assert.deepEqual(naturalPageList('Krijo web me tri faqe: Kreu, "Arti dhe kultura", Kontakt.').names,['Kreu','Arti dhe kultura','Kontakt']);
});

test('inline exact palette is honored in the flexible and reviewed-page pathways',async()=>{
 for(const language of ['en','sq','fr']){
  const prompt={en:'Build a site with two pages: Home, Contact. Use colors #0B0B0F, #FFFFFF, #D4AF37.',sq:'Krijo web me dy faqe: Kreu, Kontakt. Përdor ngjyrat #0B0B0F, #FFFFFF, #D4AF37.',fr:'Créez un site avec deux pages: Accueil, Contact. Utilisez les couleurs #0B0B0F, #FFFFFF, #D4AF37.'}[language];
  const name={en:'Home',sq:'Kreu',fr:'Accueil'}[language],contact=language==='sq'?'Kontakt':'Contact';
  const reviewed={...transport,plan:async()=>({contractVersion:'1.0.0',reviewRequired:true,executable:false,specification:{pages:[{path:'index.html',title:name,sections:[{kind:'hero',title:name}]},{path:'contact.html',title:contact,sections:[{kind:'hero',title:contact}]}]}})};
  for(const adapter of [transport,reviewed]){
   const r=await generateFromPrompt({name:'QA',prompt,language},adapter);
   assert.match(r.result.project.files['design.css'],/--bg:#0B0B0F;--fg:#FFFFFF;--accent:#D4AF37;/);
  }
 }
});
test('unreadable explicit palette asks for clarification without generating',async()=>{
 const r=await generateFromPrompt({name:'QA',language:'en',prompt:'Build a website with two pages: Home, Contact. Use colors #FFFFFF, #FFFFFF, #EEEEEE.'},{interpret:async()=>assert.fail('should clarify'),plan:async()=>assert.fail('should clarify')});
 assert.equal(r.status,'clarification_required');assert.match(r.questions[0],/contrast/);
});
