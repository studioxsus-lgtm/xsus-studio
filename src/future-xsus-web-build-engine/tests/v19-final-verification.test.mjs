import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {visualProfile,validVisualProfile,compareVisualProfiles} from '../similarity-metric.mjs';
import {parseScopedMedia} from '../scoped-media.mjs';
import {parseScopedVisualEdit} from '../scoped-visual-edit.mjs';
import {stockImagePlan,stockImageFigure} from '../image-intelligence.mjs';
import {matrix,transport} from './fixtures/v19-final-verification-fixtures.mjs';
const seed={colorSeed:'fixed',typographySeed:'fixed',imageSeed:'fixed',componentSeed:'fixed',animationSeed:'fixed',depthSeed:'fixed',brandSeed:'fixed'};
const gen=(c,prompt=c.prompt)=>generateFromPrompt({...c,...seed,prompt},transport);
test('V19.10 acceptance: 30 new multilingual requests and 10 sectors preserve engineering, image exclusions and explicit visual direction',async()=>{
 assert.equal(matrix.length,30);assert.equal(new Set(matrix.map(c=>c.sector)).size,10);
 const groups=new Map();let pairs=0,identical=0,close=0;
 for(const c of matrix){
  const r=await gen(c);assert.equal(r.status,'draft',JSON.stringify({name:c.name,questions:r.questions}));assert.equal(r.publicationAuthorized,false);assert(r.result.project.validation.valid);
  const files=r.result.project.files,paths=Object.keys(files).filter(p=>p.endsWith('.html')),tool=paths.find(p=>p!=='index.html');
  assert.equal(paths.length,2);assert(files['index.html'].includes(c.head));assert(files['index.html'].includes('xs-motion-'+c.motion));assert(files[tool].includes('xs-motion-none'));assert(files[tool].includes('data-xs-program-input'));assert(!/<figure\b[^>]*xs-v193-scoped/.test(files[tool]));
  assert(r.visualIntelligence.creativeConcept.id.startsWith('signature-'));
  const media=r.visualIntelligence.scopedMedia.find(m=>m.path==='index.html');assert.equal(media.id,c.asset);
  if(c.asset){const plan=stockImagePlan(c.asset,c.language,media.variant??'original');assert(files['index.html'].includes(stockImageFigure(plan,{scoped:true})));assert.equal(media.composition,c.mode)}
  else assert(!/<figure\b[^>]*xs-v193-scoped/.test(files['index.html']));
  const profile=visualProfile(files);assert(validVisualProfile(profile));const peers=groups.get(c.sector)??[];
  for(const p of peers){const sim=compareVisualProfiles(p,profile);assert(sim);pairs++;identical+=Number(sim.structural===100);close+=Number(sim.similar)}
  peers.push(profile);groups.set(c.sector,peers);
 }
 assert.equal(pairs,30);assert(identical>=1&&identical<10);assert(close>=identical);
});
test('V19.10 French cinematic synonym is consistent for generation and editing without permitting detail crop',()=>{
 const pref=parseScopedMedia('Un centre culturel.\nImage sur la page "Accueil": atelier culturel\nComposition de l’image sur la page "Accueil": cinématographique','fr');
 assert.equal(pref.requests[0].layout,'cinematic');
 const edit=parseScopedVisualEdit('Composition de l’image sur la page "Accueil": cinématographique','fr');assert.equal(edit.operations[0].value,'cinematic');
 assert.equal(parseScopedMedia('Un musée.\nImage sur la page "Accueil": sculpture\nComposition de l’image sur la page "Accueil": cinématographique','fr').status,'clarification_required');
});
test('V19.10 rejects missing pages, duplicate scoped media, wrong sector and cinematic detail crop in EN/SQ/FR',async t=>{
 const {createPersistentRuntime}=await import('../persistent-runtime.mjs'),{mkdtemp,rm}=await import('node:fs/promises'),{tmpdir}=await import('node:os'),{join}=await import('node:path');
 const dir=await mkdtemp(join(tmpdir(),'xs-v1910-reject-')),rt=await createPersistentRuntime({directory:dir,verifyIdentity:async token=>({id:token}),generate:input=>generateFromPrompt({...input,...seed},transport)});
 t.after(async()=>{await rt.flushTraffic();await rm(dir,{recursive:true,force:true})});
 for(const c of matrix.filter(c=>c.sector==='museum')){
  const lang=c.language,labels={en:['Image on page','Media layout on page','cinematic','pizza'],sq:['Imazh në faqen','Kompozimi i imazhit në faqen','kinematografik','picë'],fr:['Image sur la page','Composition de l’image sur la page','cinématographique','pizza']}[lang];
  const duplicate=c.prompt+'\n'+labels[0]+' "'+c.home+'": '+c.subject;
  const missing=c.prompt.replace(labels[0]+' "'+c.home+'"',labels[0]+' "Not a saved page"');
  const incompatible=c.prompt.replace(labels[0]+' "'+c.home+'": '+c.subject,labels[0]+' "'+c.home+'": '+labels[3]);
  const crop=c.prompt.replace(new RegExp(labels[1]+' "[^"]+": [^\\n]+'),labels[1]+' "'+c.home+'": '+labels[2]);
  for(const [i,prompt] of [duplicate,missing,incompatible,crop].entries()){const r=await gen(c,prompt);assert.equal(r.status,'clarification_required',JSON.stringify({lang,prompt,status:r.status}));assert.equal(r.publicationAuthorized,false);await assert.rejects(rt.generate('owner',{name:'Invalid '+lang+' '+i,language:lang,prompt}),e=>e.message==='Clarification required'&&Array.isArray(e.questions)&&e.questions.length>0)}
 }
 assert.equal((await rt.list('owner')).filter(j=>j.status==='completed').length,0);
});
