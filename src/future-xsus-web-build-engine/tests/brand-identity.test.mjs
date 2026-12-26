import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {parseBrandPreference,resolveBrandIdentity,compileBrandIdentityCss,applyBrandIdentity,brandIdentityMarker,brandStyles} from '../brand-identity.mjs';
import {componentTransport,componentVisualCases} from './fixtures/v7-component-intelligence-fixtures.mjs';
import {createInteractiveBehaviorPlan} from '../filter-behavior.mjs';
import {componentState} from '../component-synthesis.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {mkdtemp,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
const localized=[['en','Brand identity: seal','seal'],['sq','Identiteti i markës: gjeometrik','geometric'],['fr','Identité de marque : organique','organic']];
test('EN/SQ/FR explicit brand style and opt-out; unknown, conflicting or quoted data never silently becomes a logo request',()=>{
 for(const [lang,line,style] of localized){const r=parseBrandPreference('Website.\n'+line+'\nFAQ component: Questions\nQuestion: Brand identity: none | Keep it.',lang);assert.equal(r.style,style);assert(!r.prompt.includes(line));assert(r.prompt.includes('Keep it.'))}
 for(const [lang,line] of [['en','No logo'],['sq','Pa logo'],['fr','Sans logo']])assert.equal(parseBrandPreference(line,lang).style,'none');
 for(const p of ['Brand identity: unknown','Brand identity: seal\nBrand identity: organic','Brand identity: seal\nNo logo'])assert.equal(parseBrandPreference(p).status,'clarification_required');
 assert.equal(parseBrandPreference('Website with headline "No logo"').style,null);
 assert.equal(parseBrandPreference('Website.\nFAQ component: Logo\nQuestion: Brand identity: none | It is a question.').style,null);
});
test('same canonical brand is stable across jobs; 100 restaurant names yield unique actual geometry CSS, not just unique IDs',()=>{
 const pref={status:'ready',style:null},signatures=new Set(),geometry=new Set();
 for(let i=0;i<100;i++){const name='Family Table '+i,p=resolveBrandIdentity(pref,{name,positioning:'family-dining',seed:'job-a'});assert.deepEqual(p,resolveBrandIdentity(pref,{name:' '+name.toUpperCase()+' ',positioning:'family-dining',seed:'job-b'}));signatures.add(p.signature);geometry.add(compileBrandIdentityCss(p).replace(/\/\* signature [^*]+\*\//,''))}
 assert.equal(signatures.size,100);assert.equal(geometry.size,100);
 for(const style of brandStyles){const p=resolveBrandIdentity({status:'ready',style},{name:'Alba'});assert.equal(p.style,style);assert(compileBrandIdentityCss(p).includes(brandIdentityMarker))}
 assert.equal(resolveBrandIdentity(pref,{name:'Alba'}).status,'retain');
});
test('generated EN/SQ/FR brand identity alters only CSS and preserves V6 and existing prior V7 components exactly',async()=>{
 for(let i=0;i<localized.length;i++){
  const c=componentVisualCases[i],[language,line,style]=localized[i],seeds={colorSeed:'stable',typographySeed:'stable',imageSeed:'stable',componentSeed:'stable',animationSeed:'stable',depthSeed:'stable'};
  const a=await generateFromPrompt({...c,...seeds},componentTransport),b=await generateFromPrompt({...c,prompt:c.base+'\n'+line+'\n'+c.styleLine+'\n'+c.data,...seeds},componentTransport);
  assert.equal(b.status,'draft',JSON.stringify(b.questions));assert(b.visualIntelligence.brandIdentity.applied,c.name);assert.equal(b.visualIntelligence.brandIdentity.style,style);
  const old=a.result.project.files,next=b.result.project.files;assert(next['design.css'].startsWith(old['design.css']));
  for(const path of Object.keys(old)){if(path!=='design.css')assert.equal(next[path],old[path],path);if(path.endsWith('.html')){assert.deepEqual(componentState(next,path),componentState(old,path));assert.deepEqual(createInteractiveBehaviorPlan(next,path),createInteractiveBehaviorPlan(old,path));assert(inspectPublicationSource(next,path).ok)}}
  assert.equal(applyBrandIdentity(b.result.project,b.visualIntelligence.brandIdentity).applied,false);
 }
});
test('owner logo and heterogeneous header identities take precedence; source cap fails closed',async()=>{
 const c=componentVisualCases[0],r=await generateFromPrompt(c,componentTransport),p=r.result.project,plan=resolveBrandIdentity({status:'ready',style:'seal'},{name:c.name});
 const logo={...p,files:{...p.files,'index.html':p.files['index.html'].replace('</strong>','</strong><img class="xs-site-logo">')}};
 assert.equal(applyBrandIdentity(logo,plan).project,logo);
 const mismatched={...p,files:{...p.files,'visits.html':p.files['visits.html'].replace(/<strong>[^<]+<\/strong>/,'<strong>Other name</strong>')}};
 assert.equal(applyBrandIdentity(mismatched,plan).applied,false);
 const oversized={...p,files:{...p.files,'design.css':'a'.repeat(249999)}};assert.equal(applyBrandIdentity(oversized,plan).project,oversized);
 const css=compileBrandIdentityCss(plan);assert(css.includes('not(:has(.xs-site-logo))'));assert(!css.includes('url('));
 const off=await generateFromPrompt({...c,prompt:c.base+'\nNo logo\n'+c.data,brandSeed:'b'},componentTransport);assert.equal(off.status,'draft');assert(!off.visualIntelligence.brandIdentity.applied);assert(!off.result.project.files['design.css'].includes(brandIdentityMarker));
});
test('private saved site retains coherent mark on every page after restart, backend and authorized preview',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-v711-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const req=componentVisualCases[0],config={directory,verifyIdentity:async token=>({id:token}),generate:input=>generateFromPrompt(input,componentTransport)};
 const runtime=await createPersistentRuntime(config),g=await runtime.generate('owner',req),id=g.job.id;
 const files=importArchive((await runtime.download('owner',id)).archive).files;assert(files['design.css'].includes(brandIdentityMarker));
 const opts={sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
 const proof=await runtime.checkPublication('owner',id,opts);assert(proof.ready);assert.equal(proof.backendVerification.status,'passed');
 for(const path of Object.keys(files).filter(p=>p.endsWith('.html'))){const preview=await runtime.previewPublication('owner',id,{...opts,path});assert(preview.html.includes('not(:has(.xs-site-logo))'));assert.equal(preview.publicAccess,false);assert.equal(preview.submissionsEnabled,false)}
 const reopened=await createPersistentRuntime(config);assert.deepEqual(importArchive((await reopened.download('owner',id)).archive).files,files);assert.equal((await reopened.getPublication('owner',id)).published,false);
});
