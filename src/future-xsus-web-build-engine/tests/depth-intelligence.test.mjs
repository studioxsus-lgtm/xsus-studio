import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseDepthPreference,resolveDepthPlan,applyDepthIntelligence,depthStyles,depthCopy} from '../depth-intelligence.mjs';
import {componentState,assertComponentsPreserved} from '../component-synthesis.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {createInteractiveBehaviorPlan} from '../filter-behavior.mjs';
import {componentTransport,componentVisualCases} from './fixtures/v7-component-intelligence-fixtures.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
const gen=(c,extra={})=>generateFromPrompt({name:c.name,prompt:c.prompt,language:c.language,...extra},componentTransport);
const cases=[['en','3D style: sculpture','sculpture'],['sq','Stili i 3D: arkitekturë','architecture'],['fr','Style 3D : vitrine','showcase']];
test('EN/SQ/FR styles, opt-out, contradictory and unknown declarations, quoted and structured content',()=>{
 for(const [lang,line,style] of cases){const p=parseDepthPreference('Create website.\n'+line+'\nFAQ component: Questions\nQuestion: Example | Keep this.',lang);assert.equal(p.style,style);assert(!p.prompt.includes(line));assert(p.prompt.includes('Keep this.'))}
 for(const [lang,p] of [['en','No 3D elements'],['sq','Pa 3D'],['fr','Sans 3D'],['fr','Style 3D : aucun']])assert.equal(parseDepthPreference(p,lang).style,'none');
 for(const p of ['3D style: url(evil)','3D style: sculpture\n3D style: layers','3D style: showcase\nNo 3D','3D style: architecture\nNo illustrations'])assert.equal(parseDepthPreference(p).status,'clarification_required',p);
 const literal='Create a museum.\nFAQ component: Questions\nQuestion: No 3D | 3D style: sculpture';assert.equal(parseDepthPreference(literal).style,null);
 assert.equal(parseDepthPreference('Website with headline "No 3D"').style,null);
});
test('meaningful business geometry, deterministic cameras and abstention',()=>{
 for(const [sector,style] of [['museum','sculpture'],['retail','showcase'],['hospitality','architecture'],['portfolio','layers']])assert.equal(resolveDepthPlan({status:'ready'},{seed:'stable',sector}).style,style);
 const cameras=new Set();for(let i=0;i<100;i++){const a=resolveDepthPlan({status:'ready'},{seed:String(i),sector:'retail'});assert(depthStyles.includes(a.style));assert.deepEqual(a,resolveDepthPlan({status:'ready'},{seed:String(i),sector:'retail'}));cameras.add(a.camera)}
 assert.equal(cameras.size,4);assert.equal(resolveDepthPlan({status:'ready',style:'none'},{seed:'x',sector:'portfolio'}).status,'retain');assert.equal(resolveDepthPlan({status:'ready'},{seed:'x',confidence:'ambiguous',sector:'museum'}).status,'retain');
});
test('three languages preserve every existing file outside homepage and stylesheet including previous V7 assets',async()=>{
 for(let i=0;i<cases.length;i++){
  const c=componentVisualCases[i],[lang,line,style]=cases[i],seed={colorSeed:'a',typographySeed:'a',imageSeed:'a',componentSeed:'a',animationSeed:'a'};
  const no=await gen(c,seed),yes=await gen({...c,prompt:c.base+'\n'+line+'\n'+c.styleLine+'\n'+c.data},seed);
  assert.equal(yes.status,'draft',JSON.stringify(yes.questions));assert(yes.visualIntelligence.depthIntelligence.applied);assert.equal(yes.visualIntelligence.depthIntelligence.style,style);
  const old=no.result.project.files,f=yes.result.project.files,home=f['index.html'];assert(home.includes(depthCopy[lang].angle));assert(home.includes(depthCopy[lang].label));assert(!home.includes('data-xs-component="3d"'));
  const added=home.length-old['index.html'].length;let idx=0;while(home[idx]===old['index.html'][idx]&&idx<old['index.html'].length)idx++;
  // Exactly one insertion, no old source changes; compare from the common prefix.
  assert.equal(home.slice(0,idx)+home.slice(idx+added),old['index.html']);assert.equal([...home.matchAll(/class="xs-depth-face xs-depth-/g)].length,(style==='sculpture'?12:18));
  for(const p of Object.keys(old)){
   if(p!=='index.html'&&p!=='design.css')assert.equal(f[p],old[p],p);
   if(p.endsWith('.html')){assert(componentState(f,p).ok);assert(inspectPublicationSource(f,p).ok);assert.deepEqual(createInteractiveBehaviorPlan(f,p).summary,createInteractiveBehaviorPlan(old,p).summary)}
  }
  assertComponentsPreserved(old,f,c.language);
  assert(f['design.css'].startsWith(old['design.css']));assert(f['design.css'].includes('transform-style:preserve-3d'));assert.equal(yes.publicationAuthorized,false);
  assert.equal(applyDepthIntelligence(yes.result.project,yes.visualIntelligence.depthIntelligence,lang).applied,false);
 }
});
test('explicit none and illustration opt-out preserve original generation',async()=>{
 const c=componentVisualCases[0];for(const instruction of ['3D style: none','No 3D','No illustrations']){
 const r=await gen({...c,prompt:c.base+'\n'+instruction+'\n'+c.data},{depthSeed:'a'});assert.equal(r.status,'draft');assert.equal(r.visualIntelligence.depthIntelligence.applied,false);assert(!r.result.project.files['index.html'].includes('xs-depth-scene'));}
});
test('saved 3D source survives restart, publication sanitizer and isolated backend checks',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v79-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const c=componentVisualCases[0],config={directory,verifyIdentity:async token=>({id:token}),generate:input=>generateFromPrompt(input,componentTransport)};
 const runtime=await createPersistentRuntime(config),g=await runtime.generate('owner',{...c,prompt:c.base+'\n3D style: layers\n'+c.data}),id=g.job.id,opts={sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
 const source=importArchive((await runtime.download('owner',id)).archive).files,qa=await runtime.checkPublication('owner',id,opts);assert(qa.ready);assert.equal(qa.backendVerification.status,'passed');
 const p=await runtime.previewPublication('owner',id,{...opts,paths:['index.html','visits.html']});assert.equal(p.publicAccess,false);assert(p.pages[0].html.includes('xs-depth-layers'));assert(p.pages[1].behavior.caseCount>20);
 const restarted=await createPersistentRuntime(config);assert.deepEqual(importArchive((await restarted.download('owner',id)).archive).files,source);assert.equal((await restarted.getPublication('owner',id)).published,false);
});
test('automatic 3D preserves combined V7 priority and source limits on repeated restaurant briefs',async()=>{
 const c=componentVisualCases[0];let applied=0;for(let i=0;i<16;i++){
  const seed=String(i),r=await gen({...c,prompt:'A family restaurant. Create a website with two pages: Home, Visits. No online payments.\n'+c.data},{depthSeed:seed,animationSeed:seed,componentSeed:seed,typographySeed:seed,imageSeed:seed,colorSeed:seed});
  if(r.visualIntelligence.depthIntelligence.applied)applied++;assert(r.visualIntelligence.componentIntelligence.applied);assert(r.visualIntelligence.imageIntelligence.applied);assert(r.visualIntelligence.typographyIntelligence.applied);assert(r.visualIntelligence.animationIntelligence.applied);
  assert(Buffer.byteLength(JSON.stringify({files:r.result.project.files,expectedRevision:0}))<=248000);
 }assert(applied>=8,applied);
});
