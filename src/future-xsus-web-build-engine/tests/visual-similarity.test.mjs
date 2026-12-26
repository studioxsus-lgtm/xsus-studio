import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {generateFromPrompt} from '../intelligence.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {visualProfile,validVisualProfile,compareVisualProfiles,similarityReport,axisSimilarity} from '../similarity-metric.mjs';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
import {openJobRegistry} from '../job-registry.mjs';
import {randomUUID} from 'node:crypto';
const template=(hero='poster',cards='tiles',nav='masthead',type='serif',color='#FFFFFF')=>({ 'index.html':`<html><body class="xs-creative-hero-${hero} xs-creative-cards-${cards} xs-creative-nav-${nav} xs-creative-type-${type}"><header><strong>PRIVATE TEXT</strong></header><main><section data-section-kind="hero"><h2>PRIVATE TEXT</h2></section><section><article>More private copy</article></section></main></body></html>`,'design.css':`:root{--bg:${color};--fg:#151515;--accent:#884411;--surface:#EEEEEE}.xs-creative-hero-${hero}{}.xs-creative-cards-${cards}{}.xs-creative-nav-${nav}{}.xs-creative-type-${type}{}`});
test('same composition renamed or translated is detected; recoloring barely changes score',()=>{
 const original=template(),profile=visualProfile(original),recolored=visualProfile(template('poster','tiles','masthead','serif','#0B0B0B'));
 const renamed=visualProfile({...original,'index.html':original['index.html'].replaceAll('PRIVATE TEXT','Other text').replace('More private copy','Përmbajtje tjetër')});
 assert(validVisualProfile(profile));assert.deepEqual(profile,renamed);assert(!JSON.stringify(profile).includes('PRIVATE'));assert.equal(compareVisualProfiles(profile,renamed).score,100);
 const color=compareVisualProfiles(profile,recolored);assert(color.score>=94&&color.similar);assert.equal(color.structural,100);
 const newDesign=visualProfile(template('rail','lines','compact','sans'));const contrast=compareVisualProfiles(profile,newDesign);assert(contrast.score<85&&!contrast.similar);assert.equal(compareVisualProfiles(profile,newDesign).score,compareVisualProfiles(newDesign,profile).score);
 assert(axisSimilarity(['poster','serif','tiles','masthead','grain'],['poster','serif','tiles','masthead','frames'])>=95);
 assert(axisSimilarity(['poster','serif','tiles','masthead','grain'],['rail','sans','lines','compact','frames'])<30)
});
test('whole-site source profiles include inner-page geometry, not paths or names',()=>{
 const a=template(),b=template('rail','lines','compact','sans');
 a['private-Menu.html']=a['index.html'];b['renamed-page.html']=b['index.html'];b['index.html']=a['index.html'];b['design.css']+=a['design.css'].split('}').slice(1).join('}')+'}';
 const p=visualProfile(a),q=visualProfile(b);assert(validVisualProfile(p)&&validVisualProfile(q));assert(!JSON.stringify(p).includes('private-Menu'));
 assert(compareVisualProfiles(p,q).score<100);assert.equal(compareVisualProfiles(p,p).score,100);
 assert.equal(visualProfile({'index.html':'<html></html>'}),null);assert.equal(compareVisualProfiles(p,{...q,palette:[100]}),null);
 assert.deepEqual(similarityReport(p,[],4),{version:1,method:'saved-source-visual-profile',scope:'own-projects',compared:0,unindexed:4,threshold:85,nearest:null,structural:null,similar:0,publicAccess:false});
});
test('registry stores only anonymous profiles, scopes comparisons to owner, persists and excludes trashed jobs',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'xs-sim-'));t.after(()=>rm(dir,{recursive:true,force:true}));let r=await openJobRegistry({directory:dir}),p=visualProfile(template());
 async function add(owner,profile){let j=await r.create(owner,{name:'Private name',language:'en'});j=await r.transition(owner,j.id,0,'running');return r.transition(owner,j.id,1,'completed',randomUUID(),null,profile)}
 const a=await add('a',p),b=await add('a',p),c=await add('b',p),legacy=await add('a',null);
 assert(!Object.hasOwn(a,'visualProfile'));assert(!JSON.stringify(await r.list('a')).includes('visualProfile'));
 assert.deepEqual(await r.legacyVisualProjects('a',a.id),[legacy.id]);assert.equal((await r.compareVisual('a',a.id,p)).compared,1);assert.equal((await r.compareVisual('a',a.id,p)).unindexed,1);
 await assert.rejects(r.compareVisual('b',a.id,p),/Not found/);assert.equal((await r.compareVisual('b',c.id,p)).compared,0);
 await r.rememberVisualProfiles('a',[{id:legacy.id,revision:1,profile:p},{id:c.id,revision:1,profile:p}]);
 assert.equal((await r.compareVisual('a',a.id,p)).similar,2);
 await r.manage('a',b.id,{action:'trash',expectedRevision:b.revision,approved:true});
 r=await openJobRegistry({directory:dir});assert.equal((await r.compareVisual('a',a.id,p)).compared,1);assert.equal((await r.compareVisual('a',a.id,p)).nearest,100)
});
test('runtime compares real saved versions, explicit duplicate and V6 preservation, private restart',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'xs-sim-runtime-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const config={directory:dir,verifyIdentity:async token=>({id:token}),generate:input=>generateFromPrompt(input,visualTransport)};
 let rt=await createPersistentRuntime(config);const base=visualCases[0],projects=[];
 for(let i=0;i<3;i++){const a=await rt.generate('owner',base),files=importArchive((await rt.download('owner',a.job.id)).archive).files;await rt.saveVersion('owner',a.job.id,files,0);projects.push({id:a.job.id,files});}
 const last=projects.at(-1),v=await rt.getVersion('owner',last.id,1);assert.equal(v.memory.analysis.visualSimilarity.compared,2);assert(v.memory.analysis.visualSimilarity.nearest<100);
 const copy=await rt.generate('other',base),copyFiles=importArchive((await rt.download('other',copy.job.id)).archive).files;await rt.saveVersion('other',copy.job.id,copyFiles,0);
 assert.equal((await rt.getVersion('other',copy.job.id,1)).memory.analysis.visualSimilarity.compared,0);
 const repaint={...projects[0].files,'design.css':projects[0].files['design.css'].replace(/--bg:#[0-9a-f]{6}/i,'--bg:#FFFEFE')};
 // Exact source shape comparison works on private saved projects; no edits to
 // historical files or live data. Existing V6 collection backend still passes.
 assert(compareVisualProfiles(visualProfile(projects[0].files),visualProfile(repaint)).score>=94);
 const verification=await rt.checkPublication('owner',last.id,{sourceRevision:1,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false});assert(verification.ready);assert.equal(verification.backendVerification.status,'passed');
 rt=await createPersistentRuntime(config);const reopened=await rt.getVersion('owner',last.id,1);assert.deepEqual(reopened.memory.analysis.visualSimilarity,v.memory.analysis.visualSimilarity);assert.deepEqual(reopened.files,last.files);assert.equal((await rt.getPublication('owner',last.id)).published,false)
});
test('reservation considers actual saved design axes in addition to original reservation',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'xs-sim-selection-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const {resolveCreativeDirection}=await import('../creative-direction.mjs'),{chooseDiverseAxes,diversityFamily}=await import('../design-diversity.mjs');
 const r=await openJobRegistry({directory:dir}),base=resolveCreativeDirection('A restaurant catering to families with children'),family=diversityFamily(base.id),axes=['split-right','round','tiles','masthead','arches'];
 let old=await r.create('owner');old=await r.transition('owner',old.id,0,'running');await r.transition('owner',old.id,1,'completed',randomUUID(),{family,axes},visualProfile(template('rail','lines','compact','sans')));
 let next=await r.create('owner');next=await r.transition('owner',next.id,0,'running');
 const actual=['rail','sans','lines','compact','arches'];
 const reserved=await r.selectVisual('owner',next.id,family,base);
 assert.deepEqual(reserved,chooseDiverseAxes(base,{seed:next.id,history:[axes,actual]}));
});
