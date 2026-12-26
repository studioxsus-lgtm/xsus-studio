import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseAnimationPreference,resolveAnimationPlan,applyAnimationIntelligence,motionStyles} from '../animation-intelligence.mjs';
import {applyAssistantEdit} from '../assistant-edits.mjs';
import {componentState,assertComponentsPreserved} from '../component-synthesis.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {createInteractiveBehaviorPlan} from '../filter-behavior.mjs';
import {componentTransport,componentVisualCases} from './fixtures/v7-component-intelligence-fixtures.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
const cases=[['en','Animation style: cinematic','cinematic'],['sq','Stili i animacioneve: dinamik','lively'],['fr','Style des animations : doux','subtle']];
const gen=(c,extra={})=>generateFromPrompt({name:c.name,prompt:c.prompt,language:c.language,...extra},componentTransport);
const strip=h=>h.replace(/<body\b[^>]*>/i,t=>t.replace(/ xs-motion-(?:minimal|subtle|cinematic|lively|none)(?=[ "])/,'').replace(/ class="xs-motion-(?:minimal|subtle|cinematic|lively|none)"/,''));
test('animation styles in EN/SQ/FR, explicit opt-out, contradictory declarations and literal data',()=>{
 for(const [lang,line,style] of cases){const p=parseAnimationPreference('Create website.\n'+line+'\nFAQ component: Questions\nQuestion: Example | Keep this.',lang);assert.equal(p.style,style);assert(!p.prompt.includes(line));assert(p.prompt.includes('Keep this.'))}
 for(const [lang,p] of [['en','No animations'],['sq','Pa animacione'],['fr','Sans animations'],['fr',"Pas d’animations"]])assert.equal(parseAnimationPreference(p,lang).style,'none');
 for(const p of ['Animation style: javascript','Animation style: lively\nAnimation style: minimal','Animation style: cinematic\nNo animations'])assert.equal(parseAnimationPreference(p).status,'clarification_required',p);
 const literal='Create a museum.\nFAQ component: Questions\nQuestion: No animations | Animation style: cinematic';
 assert.equal(parseAnimationPreference(literal).style,null);
 assert.equal(parseAnimationPreference('Website with headline "No animations"').style,null);
});
test('business-specific motion profiles with deterministic bounded variation',()=>{
 for(const [sector,style] of [['museum','minimal'],['portfolio','cinematic'],['retail','lively'],['appointments','subtle']])assert.equal(resolveAnimationPlan({status:'ready'},{seed:'stable',sector}).style,style);
 for(let i=0;i<100;i++){const a=resolveAnimationPlan({status:'ready'},{seed:String(i)});assert(motionStyles.includes(a.style));assert.deepEqual(a,resolveAnimationPlan({status:'ready'},{seed:String(i)}))}
 assert.equal(resolveAnimationPlan({status:'ready',style:'none'},{seed:'x',sector:'portfolio'}).style,'none');
});
test('three languages preserve exact functional source and preceding visual engines',async()=>{
 for(let i=0;i<cases.length;i++){
  const c=componentVisualCases[i],[,line,style]=cases[i],seed={colorSeed:'a',typographySeed:'a',imageSeed:'a',componentSeed:'a'};
  const no=await gen(c,seed),yes=await gen({...c,prompt:c.base+'\n'+line+'\n'+c.styleLine+'\n'+c.data},seed);
  assert.equal(yes.status,'draft',JSON.stringify(yes.questions));assert(yes.visualIntelligence.animationIntelligence.applied);assert.equal(yes.visualIntelligence.animationIntelligence.style,style);
  const old=no.result.project.files,f=yes.result.project.files;
  for(const p of Object.keys(old)){
   if(p.endsWith('.html')){assert.equal(strip(f[p]),old[p]);assert(componentState(f,p).ok);assert(inspectPublicationSource(f,p).ok);assert.deepEqual(createInteractiveBehaviorPlan(f,p).summary,createInteractiveBehaviorPlan(old,p).summary)}
   else if(p!=='design.css')assert.equal(f[p],old[p],p);
  }
  assertComponentsPreserved(old,f,c.language);
  assert(f['design.css'].includes('@media(prefers-reduced-motion:reduce)'));assert(f['design.css'].includes('@media(hover:hover) and (pointer:fine)'));assert.equal(yes.publicationAuthorized,false);
 }
});
test('explicit opt-out and later AI motion edits change only presentation',async()=>{
 const c=componentVisualCases[0],r=await gen({...c,prompt:c.base+'\nAnimation style: none\n'+c.data},{animationSeed:'a'}),f=r.result.project.files;
 assert(r.visualIntelligence.animationIntelligence.applied);assert.equal(r.visualIntelligence.animationIntelligence.style,'none');
 for(const p of Object.keys(f).filter(x=>x.endsWith('.html')))assert(f[p].includes('xs-motion-none'));
 const edit=structuredClone(f);applyAssistantEdit(edit,{kind:'style',style:'motion-on'});for(const p of Object.keys(f).filter(x=>x.endsWith('.html')))assert(edit[p].includes('xs-motion-subtle'));
 applyAssistantEdit(edit,{kind:'style',style:'motion-off'});assert.deepEqual(edit,f);assertComponentsPreserved(f,edit,'en');
 const duplicate=applyAnimationIntelligence(r.result.project,{status:'selected',style:'minimal'});assert(duplicate.applied);assert.equal(duplicate.project.files['design.css'],f['design.css']);
});
test('persistent runtime preserves settings, private previews and isolated backend checks',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v78-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const c=componentVisualCases[0],config={directory,verifyIdentity:async token=>({id:token}),generate:input=>generateFromPrompt(input,componentTransport)};
 const runtime=await createPersistentRuntime(config),g=await runtime.generate('owner',{...c,prompt:c.base+'\nAnimation style: cinematic\n'+c.data}),id=g.job.id,opts={sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
 const source=importArchive((await runtime.download('owner',id)).archive).files,qa=await runtime.checkPublication('owner',id,opts);assert(qa.ready);assert.equal(qa.backendVerification.status,'passed');
 const p=await runtime.previewPublication('owner',id,{...opts,paths:['index.html','visits.html']});assert.equal(p.publicAccess,false);assert(p.pages[0].html.includes('xs-motion-cinematic'));assert(p.pages[1].behavior.caseCount>20);
 const restarted=await createPersistentRuntime(config);assert.deepEqual(importArchive((await restarted.download('owner',id)).archive).files,source);assert.equal((await restarted.getPublication('owner',id)).published,false);
});
test('same-sector combined V7 designs stay inside source transport cap',async()=>{
 const c=componentVisualCases[0];for(let i=0;i<12;i++){
  const seed=String(i),r=await gen({...c,prompt:'A family restaurant. Create a website with two pages: Home, Visits. No online payments.\n'+c.data},{animationSeed:seed,componentSeed:seed,typographySeed:seed,imageSeed:seed,colorSeed:seed});
  assert(r.visualIntelligence.animationIntelligence.applied);assert(r.visualIntelligence.componentIntelligence.applied);assert(r.visualIntelligence.imageIntelligence.applied);assert(r.visualIntelligence.typographyIntelligence.applied);
  assert(Buffer.byteLength(JSON.stringify({files:r.result.project.files,expectedRevision:0}))<=248000);
 }
});
