import test from 'node:test';
import assert from 'node:assert/strict';
import {generateFromPrompt} from '../intelligence.mjs';
import {resolveImageIntelligence,applyImageIntelligence,stockImageIds,stockImageInfo} from '../image-intelligence.mjs';
import {visualCases,visualTransport} from './fixtures/v7-visual-intelligence-fixtures.mjs';
import {layoutCases,layoutTransport} from './fixtures/v7-dynamic-layout-fixtures.mjs';
import {inspectPublicationSource} from '../publication.mjs';
import {createPersistentRuntime} from '../persistent-runtime.mjs';
import {importArchive} from '../archive-import.mjs';
import {coverImageDimensions} from '../embedded-image.mjs';
import {collectionSourceState} from '../collection-source.mjs';
import {websiteFeatures} from '../website-operations.mjs';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const selected=(prompt,language='en')=>resolveImageIntelligence(prompt,{seed:'test',language});
const contract=f=>({routes:Object.keys(f).filter(p=>p.endsWith('.html')).sort(),features:websiteFeatures(f),collections:collectionSourceState(f).records.map(({index,...r})=>r)});
test('pinned real raster images: 4 restaurant segments and 4 other sectors, 12 multilingual positioning briefs',()=>{
 assert.equal(stockImageIds.length,25);assert.equal(new Set(stockImageIds.map(id=>stockImageInfo(id).sha256)).size,25);
 for(const id of stockImageIds){const a=stockImageInfo(id);assert(a.bytes<=42000);assert.equal(a.width,720);assert.equal(a.height,480)}
 for(const c of visualCases){const r=selected(c.prompt,c.language);assert.equal(r.id,c.positioning,c.name);assert(r.alt.length>12&&r.caption.includes(c.language==='fr'?'IA':'AI'))}
 for(const [prompt,id] of [['Create a website for a museum','museum'],['Create a website for a hotel','hotel'],['Create a website for a boutique hotel','hotel'],['Create a bakery website','bakery'],['Create a website for a shop','shop'],['Krijo një website për një furrë buke','bakery'],['Créez un site pour une boulangerie','bakery'],['Créez un site pour un hôtel','hotel']])assert.equal(selected(prompt).id,id,prompt);
});
test('honor owner controls, abstain on ambiguous and mismatched imagery',()=>{
 for(const p of ['Create a website for a restaurant without photos','Create a restaurant website. No AI images','Krijo website për restorant. Pa imazhe','Créez un site pour un restaurant sans photos','Create a website for a museum using real photos','Create a restaurant website with our photos','Create a hotel website. Photos of the actual hotel','Create a sushi restaurant website','Create a science museum website','Create a restaurant and museum website','Create a website for a dentist','Create a website for a photographer portfolio','Create an online shop; Images: none'])assert.equal(selected(p).status,'retain',p);
 assert.equal(selected('Create an electronics shop website').id,'electronics-showroom');
 assert.equal(selected('Create a museum website.\nWEBSITE PAGES:\n1. Home\n- Text: A restaurant without photos').id,'museum');
});
test('compiled source embeds only relevant JPEG on home, localized disclosure and unchanged V6 contracts',async()=>{
 for(const c of visualCases){
  const prior=await generateFromPrompt({...c,colorSeed:'same',typographySeed:'same'},visualTransport),r=await generateFromPrompt({...c,colorSeed:'same',typographySeed:'same',imageSeed:'test'},visualTransport);
  assert.equal(r.status,'draft');assert(r.visualIntelligence.imageIntelligence.applied,c.name);const f=r.result.project.files,before=prior.result.project.files;
  assert.deepEqual(contract(f),contract(before));assert.equal(r.publicationAuthorized,false);
  for(const path of Object.keys(before))if(path!=='index.html'&&path!=='design.css')assert.equal(f[path],before[path],path);
  const html=f['index.html'];assert.equal([...html.matchAll(/<img\b/g)].length,1);const data=/<img src="([^"]+)"/.exec(html)[1];assert.deepEqual(coverImageDimensions(data),{width:720,height:480});
  const figure=/<figure class="xs-owner-cover xs-ai-stock">[\s\S]*?<\/figure>/.exec(html)[0];assert(figure.includes(r.visualIntelligence.imageIntelligence.caption));assert(inspectPublicationSource(f,'index.html').ok,c.name);
  const stripped=html.replace(figure,'').replace(/(<div class="(?:xs-hero-art xs-art-[a-z]+|xs-brief-art)")><span>/,'$1 aria-hidden="true"><span>');
  assert.equal(stripped,before['index.html'],c.name);
  assert.equal(applyImageIntelligence(r.result.project,r.visualIntelligence.imageIntelligence).project,r.result.project);
 }
});
test('real persistent preview captures image, disclosure, private authorization and backend, reopens saved source',async t=>{
 const directory=await mkdtemp(join(tmpdir(),'xs-image-'));t.after(()=>rm(directory,{recursive:true,force:true}));
 const req=layoutCases[0],config={directory,verifyIdentity:async token=>({id:token}),generate:input=>generateFromPrompt(input,layoutTransport)};
 const runtime=await createPersistentRuntime(config),created=await runtime.generate('owner',req);const id=created.job.id,opts={sourceRevision:0,operationsRevision:0,expectedRelease:null,includeCatalog:false,includeOrders:false,indexable:false};
 const files=importArchive((await runtime.download('owner',id)).archive).files;assert(files['index.html'].includes('xs-ai-stock'));assert(!files['about.html'].includes('xs-ai-stock'));
 const report=await runtime.checkPublication('owner',id,opts);assert(report.ready);assert.equal(report.backendVerification.status,'passed');
 const preview=await runtime.previewPublication('owner',id,{...opts,path:'index.html'});assert(preview.html.includes('data:image/jpeg;base64,'));assert(preview.html.includes('AI-generated illustration'));assert.equal(preview.publicAccess,false);assert.equal(preview.submissionsEnabled,false);
 const restarted=await createPersistentRuntime(config),after=importArchive((await restarted.download('owner',id)).archive).files;assert.deepEqual(after,files);
 await assert.rejects(restarted.download('other',id));assert.equal((await restarted.getPublication('owner',id)).published,false);
});
